"""MarketMitra loopback API and static server. Run with Python 3.11+."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import threading
import traceback
import uuid
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "frontend" / "dist"
if (ROOT / ".env").exists():
    for line in (ROOT / ".env").read_text("utf-8").splitlines():
        key, _, value = line.partition("=")
        if key.strip() in ("PORT", "DB_PATH"):
            os.environ.setdefault(key.strip(), value.strip().strip("'\""))

import engine
import groq_cloud
import studio
from studio import check, clean, now, Problem

LIFE = 30 * 86400
PORT = int(os.getenv("PORT", "4173"))
AI = threading.Lock()
AUTH = threading.Lock()
attempts = []


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"))


def open_db(path):
    db = sqlite3.connect(path, isolation_level=None, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,password BLOB,brand TEXT);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,userid TEXT,expires INTEGER);
        CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY,userid TEXT,created INTEGER,product TEXT,content TEXT,mode TEXT);
        CREATE INDEX IF NOT EXISTS recent ON entries(userid,created DESC);
    """)
    columns = {r["name"] for r in db.execute("PRAGMA table_info(entries)")}
    for name, kind in [("favorite", "INTEGER NOT NULL DEFAULT 0"), ("studio", "TEXT"),
                       ("revision", "INTEGER NOT NULL DEFAULT 0")]:
        if name not in columns:
            db.execute(f"ALTER TABLE entries ADD COLUMN {name} {kind}")
    db.execute("DELETE FROM sessions WHERE expires<=?", (now(),))
    db.execute("DELETE FROM entries WHERE userid IN (SELECT id FROM users WHERE email IS NULL AND id NOT IN (SELECT userid FROM sessions))")
    db.execute("DELETE FROM users WHERE email IS NULL AND id NOT IN (SELECT userid FROM sessions)")
    return db


def load(db, uid, key):
    row = db.execute("SELECT * FROM entries WHERE userid=? AND id=?", (uid, clean(key, 40))).fetchone()
    if not row:
        raise Problem(404, "Draft not found.")
    entry = {k: row[k] for k in ("id", "created", "mode", "revision")}
    entry.update(product=json.loads(row["product"]), content=json.loads(row["content"]))
    if row["studio"]:
        entry["studio"] = json.loads(row["studio"])
    return entry


def save(db, uid, entry):
    updated = db.execute("UPDATE entries SET content=?,studio=?,revision=revision+1 WHERE id=? AND userid=? AND revision=?",
        (encode(entry["content"]), encode(entry.get("studio")), entry["id"], uid, entry["revision"]))
    if not updated.rowcount:
        raise Problem(409, "The draft changed. Reopen it from History before editing.")
    entry["revision"] += 1


def run_ai(func, *args):
    if not AI.acquire(blocking=False):
        raise Problem(429, "A Groq request is already running. Try again after it finishes.")
    try:
        return func(*args)
    finally:
        AI.release()


def profile(user):
    return dict(email=user["email"], brand=json.loads(user["brand"]))


def password_hash(password, uid):
    # Compatible with the original Node scrypt defaults and existing account rows.
    return hashlib.scrypt(password.encode(), salt=uid.encode(), n=16384, r=8, p=1, dklen=64)


class Handler(BaseHTTPRequestHandler):
    def session(self, uid):
        token = secrets.token_hex(32)
        self.server.db.execute("INSERT INTO sessions VALUES(?,?,?)", (token, uid, now()+LIFE*1000))
        self.cookie = f"mm={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age={LIFE}"

    def guest(self):
        uid = str(uuid.uuid4())
        self.server.db.execute("INSERT INTO users VALUES(?,NULL,NULL,?)", (uid, encode(studio.EMPTY)))
        self.session(uid)
        return dict(email=None, brand=studio.EMPTY)

    def account(self, route, user, token, b):
        db = self.server.db
        uid = user["id"]
        with AUTH:
            attempts[:] = [t for t in attempts if now() - t < 60000]
            if len(attempts) >= 12:
                raise Problem(429, "Please wait a minute before trying again.")
            attempts.append(now())
            email = clean(b.get("email"), 254).lower()
            check(re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) and isinstance(b.get("password"), str)
                  and 8 <= len(b["password"]) <= 128)
            existing = db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
            if route == "register":
                if user["email"] or existing:
                    raise Problem(409, "This account already exists. Sign in instead.")
                changed = db.execute("UPDATE OR IGNORE users SET email=?,password=? WHERE id=? AND email IS NULL",
                                     (email, password_hash(b["password"], uid), uid))
                if not changed.rowcount:
                    raise Problem(409, "This account already exists.")
                account = {**user, "email": email}
            else:
                derived = password_hash(b["password"], existing["id"] if existing else uid)
                if not existing or not hmac.compare_digest(derived, existing["password"]):
                    raise Problem(401, "Email or password is incorrect.")
                account = existing
                if not user["email"]:
                    db.execute("UPDATE entries SET userid=? WHERE userid=?", (account["id"], uid))
            db.execute("DELETE FROM sessions WHERE token=?", (token,))
            self.session(account["id"])
            return profile(account)

    def api(self, route):
        db = self.server.db
        match = re.search(r"(?:^|; *)mm=([a-f0-9]{64})(?:;|$)", self.headers.get("Cookie", ""))
        token = match[1] if match else ""
        user = db.execute("SELECT users.* FROM sessions JOIN users ON users.id=sessions.userid WHERE token=? AND expires>?",
                          (token, now())).fetchone()
        if self.command == "GET" and route == "me":
            return profile(user) if user else self.guest()
        if not user:
            raise Problem(401, "Session expired. Reload to continue.")
        uid = user["id"]
        if self.command == "GET":
            if route == "status":
                return groq_cloud.status()
            if route == "history":
                return [dict(r) for r in db.execute("""SELECT id,created,favorite,json_extract(product,'$.product') AS title,
                    json_extract(product,'$.language') AS language,json_extract(product,'$.occasion') AS occasion,
                    mode FROM entries WHERE userid=? ORDER BY created DESC""", (uid,))]
            if route.startswith("history/"):
                return load(db, uid, route[8:])
            raise Problem(404, "Unknown request.")
         host = self.headers.get("Host", "")
         if self.headers.get("Origin") not in (f"http://{host}", f"https://{host}"):
            raise Problem(403, "Invalid request.")
        length = self.headers.get("Content-Length", "")
        check(length.isdigit() and len(length) < 10)
        if int(length) > 1900000:
            raise Problem(413, "File too large.")
        try:
            b = json.loads(self.rfile.read(int(length)))
        except (ValueError, RecursionError) as exc:
            raise Problem(400, "Invalid JSON.") from exc
        check(isinstance(b, dict))
        if route in ("register", "login"):
            return self.account(route, user, token, b)
        if route == "logout":
            db.execute("DELETE FROM sessions WHERE token=?", (token,))
            return self.guest()
        if route == "brand":
            brand = studio.brand(b)
            db.execute("UPDATE users SET brand=? WHERE id=?", (encode(brand), uid))
            return brand
        if route == "check-groq":
            return groq_cloud.status(verify=True)
        if route == "analyze":
            image = studio.photo(b.get("photo"))
            check(image.startswith("data:"))
            return run_ai(engine.analyze, image)
        if route == "generate":
            e = run_ai(studio.generate, b) if b.get("mode") == "ai" else studio.generate(b)
            db.execute("INSERT INTO entries(id,userid,created,product,content,mode,studio) VALUES(?,?,?,?,?,?,?)",
                (e["id"], uid, e["created"], encode(e["product"]), encode(e["content"]), e["mode"], encode(e["studio"])))
            return dict(**e, revision=0)
        if route == "delete":
            db.execute("DELETE FROM entries WHERE id=? AND userid=?", (clean(b.get("id"), 40), uid))
            return {}
        if route == "favorite":
            check(type(b.get("favorite")) is bool)
            if not db.execute("UPDATE entries SET favorite=? WHERE id=? AND userid=?",
                              (b["favorite"], clean(b.get("id"), 40), uid)).rowcount:
                raise Problem(404, "Draft not found.")
            return {}
        if route not in ("edit", "extend", "regenerate", "refine", "restore", "select"):
            raise Problem(404, "Unknown request.")
        e = load(db, uid, b.get("id"))
        if route not in ("select","extend") and b.get("revision", e["revision"]) != e["revision"]:
            raise Problem(409, "Draft changed. Reopen it from History.")
        channel = b.get("channel")
        if route == "edit" and channel is None:
            check(isinstance(b.get("content"), dict))
            for k, value in e["content"].items():
                if value != b["content"].get(k):
                    studio.edit(e, k, b["content"].get(k))
            save(db, uid, e)
            return e["content"]
        check(isinstance(channel, str) and channel in engine.STYLES)
        if route == "edit":
            studio.edit(e, channel, b.get("text"))
        elif route == "select":
            studio.select(e, channel, b.get("index"))
        elif route == "restore":
            studio.restore(e, channel, b.get("index"))
        elif route == "extend":
            check(e["mode"] == "ai")
            run_ai(studio.extend, e, channel, b.get("index"), b.get("batch") is True)
            # A reader may select a completed option during the model call.
            latest = load(db, uid, e["id"])
            if latest["revision"] != e["revision"]:
                options = studio.state(latest, channel)["options"]
                if len(options) != b["index"]:
                    raise Problem(409, "Draft changed. Reopen it from History.")
                options.extend(studio.state(e, channel)["options"][b["index"]:])
                if b["index"] == 0:
                    studio.select(latest, channel, 0)
                if "partial" in e:
                    latest["partial"] = channel
                e = latest
        else:
            run_ai(studio.revise, e, channel, b, route == "regenerate")
        save(db, uid, e)
        return e

    def send(self, status, data, mime="application/json"):
        if mime == "application/json":
            data = encode(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        if getattr(self, "cookie", None):
            self.send_header("Set-Cookie", self.cookie)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def dispatch(self):
        try:
            allowed_hosts = {
                "marketmitra-fa1x.onrender.com",
                "127.0.0.1",
                os.getenv("RENDER_EXTERNAL_HOSTNAME", ""),
            }
            request_host = self.headers.get("Host", "").split(":")[0]
            if request_host not in allowed_hosts:
                raise Problem(403, "Invalid host.")
            path = urlsplit(self.path).path
            if path.startswith("/api/"):
                return self.send(200, self.api(path[5:]))
            if path in ("/", "/studio", "/sign-up", "/sign-in"):
                path = "/index.html"
            file = (DIST / path.lstrip("/")).resolve()
            if self.command not in ("GET", "HEAD") or DIST not in file.parents or not file.is_file():
                raise Problem(404, "Page not found.")
            mime = {".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}.get(file.suffix)
            self.send(200, file.read_bytes(), mime or mimetypes.guess_type(file.name)[0] or "application/octet-stream")
        except Problem as exc:
            self.send(exc.status, dict(error=str(exc), retryAfter=exc.retry_after))
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except Exception:
            traceback.print_exc()
            self.send(500, dict(error="Could not complete this request."))

    do_GET = do_POST = do_HEAD = dispatch


if __name__ == "__main__":
    (ROOT / ".local").mkdir(exist_ok=True)
    with ThreadingHTTPServer(("0.0.0.0", PORT), Handler) as server:
        server.db = open_db(ROOT / os.getenv("DB_PATH", ".local/marketmitra.sqlite") if os.getenv("DB_PATH") != ":memory:" else ":memory:")
        print(f"MarketMitra ready at http://127.0.0.1:{PORT}", flush=True)
        server.serve_forever()


