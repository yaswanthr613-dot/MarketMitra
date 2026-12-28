"""Campaign operations and per-channel edit history."""
import re
import time
import uuid

import engine
from engine import Problem, STYLES, LENGTHS, LANGUAGES, ANGLES
from quick import draft

TONES = ("Friendly", "Professional", "Playful", "Elegant")
GOALS = ("Product introduction", "Highlight details", "Invite questions", "Drive orders")
EMPTY = dict(name="", audience="", tone="Professional", language="English")


def check(condition, message="Check the information and try again."):
    if not condition:
        raise Problem(400, message)


def clean(value, limit):
    check(isinstance(value, str) and len(value) <= limit)
    return value.strip()


def photo(value):
    check(isinstance(value, str) and len(value) < 1700000 and
          (value in ("", "/solea-serum.jpg") or re.fullmatch(r"data:image/jpeg;base64,/9j/[a-zA-Z0-9+/=]+", value)))
    return value


def brand(b):
    check(isinstance(b, dict) and b.get("tone") in TONES and b.get("language") in LANGUAGES)
    return dict(tone=b["tone"], language=b["language"], **{
        k: clean(b.get(k, ""), n) for k, n in dict(name=70, audience=120, voice=240, cta=100, avoid=150).items()})


def product(b):
    p = brand(b)
    p.update({k: clean(b.get(k, ""), n) for k, n in dict(product=100, filename=255, features=500,
               price=12, occasion=60, category=100).items()})
    check(p["product"] and (not p["price"] or re.fullmatch(r"\d{1,9}(\.\d{1,2})?", p["price"])))
    p["photo"] = photo(b.get("photo", ""))
    p["goal"] = b.get("goal") if b.get("goal") in GOALS else GOALS[0]
    return p


def now():
    return int(time.time()*1000)


def option(text, angle, lang, size):
    return dict(text=text, angle=angle, language=lang, size=size)


def state(entry, channel):
    studio = entry.setdefault("studio", dict(size="Medium", count=1, channels={}))
    if channel not in studio["channels"]:
        old = entry["content"].get(channel)
        options = [option(old, "Original", entry["product"]["language"], studio["size"])] if old else []
        studio["channels"][channel] = dict(options=options, selected=0, versions=[], chat=[])
    return studio["channels"][channel]


def remember(s, reason):
    s["versions"].insert(0, dict(options=s["options"].copy(), selected=s["selected"], reason=reason, at=now()))
    del s["versions"][20:]


def select(entry, channel, index):
    s = state(entry, channel)
    check(type(index) is int and 0 <= index < len(s["options"]))
    s["selected"] = index
    entry["content"][channel] = s["options"][index]["text"]


def extend(entry, channel, index, batch=False):
    s = state(entry, channel)
    opts = s["options"]
    check(type(index) is int and 0 <= index < entry["studio"]["count"] and index == len(opts),
          "This variation was already generated. Reopen the draft.")
    size = entry["studio"]["size"]
    limit = engine.batch_limit(channel, size, entry["product"]["language"]) if batch else 1
    # A batch can pass review out of order. Ask only for angles that are still missing.
    done = {o["angle"] for o in opts}
    missing = [angle for angle in list(ANGLES)[:entry["studio"]["count"]] if angle not in done]
    angles = missing[:min(limit, entry["studio"]["count"] - index)]
    p = entry["product"]
    avoid = [o["text"] for o in opts]
    if not opts:
        avoid += [v for v in entry["content"].values() if v]
    texts = engine.write_batch(p, channel, size, angles, avoid)
    opts.extend(option(text, angle, p["language"], size) for text, angle in zip(texts, angles, strict=True) if text)
    if len(opts) < index + len(angles):
        entry["partial"] = channel
    if index == 0:
        select(entry, channel, 0)


def generate(b):
    p = product(b.get("product"))
    check(b.get("approved") is True and b.get("mode") in ("ai", "template"))
    size, count = b.get("size", "Medium"), b.get("count", 3)
    channel = b.get("channel", "Instagram")
    check(isinstance(size, str) and size in LENGTHS and type(count) is int and 1 <= count <= 5)
    check(isinstance(channel, str) and channel in STYLES)
    entry = dict(id=str(uuid.uuid4()), created=now(), product=p, content=dict.fromkeys(STYLES, ""),
                 mode=b["mode"], studio=dict(size=size, count=count, channels={}))
    if b["mode"] == "template":
        check(type(b.get("variant", 0)) is int)
        entry["content"] = draft(p, b.get("variant", 0))
        entry["studio"]["count"] = 1
    else:
        progressive = b.get("progressive") is True
        extend(entry, channel, 0, not progressive or b.get("batch") is True)
        if not progressive:
            for k in [channel] + [c for c in STYLES if c != channel]:
                options = state(entry, k)["options"]
                while len(options) < count:
                    extend(entry, k, len(options), True)
                    if entry.get("partial") == k:
                        break
    return entry


def edit(entry, channel, value):
    text = clean(value, 12000)
    check(text)
    s = state(entry, channel)
    check(s["options"])
    remember(s, "Manual edit")
    i = s["selected"]
    s["options"][i] = {**s["options"][i], "text": text}
    select(entry, channel, i)


def restore(entry, channel, version):
    s = state(entry, channel)
    check(type(version) is int and 0 <= version < len(s["versions"]))
    previous = s["versions"][version]
    remember(s, "Restored version")
    s["options"] = previous["options"].copy()
    select(entry, channel, previous["selected"])


def revise(entry, channel, b, regenerate=False):
    s = state(entry, channel)
    idx = s["selected"]
    check(s["options"])
    old = s["options"][idx]
    prompt = "Create a fresh alternative with a new opening." if regenerate else clean(b.get("instruction"), 700)
    check(prompt)
    size, lang = old["size"], old["language"]
    sizes = list(LENGTHS)
    if re.search(r"\blonger\b|expand", prompt, re.I):
        size = sizes[min(3, sizes.index(size)+1)]
    elif re.search(r"\bshorter\b|condense", prompt, re.I):
        size = sizes[max(0, sizes.index(size)-1)]
    else:
        size = next((k for k in sizes if re.search(r"\b"+k+r"\b", prompt, re.I)), size)
    lang = next((k for k in LANGUAGES if re.search(r"\b"+k+r"\b", prompt, re.I)), lang)
    match = re.search(r"\b([1-5]|one|two|three|four|five)\s+(?:\w+\s+){0,3}(?:captions|options|variations|versions|alternatives)\b", prompt.lower())
    quantity = 1
    if match:
        value = match[1]
        quantity = int(value) if value.isdigit() else "zero one two three four five".split().index(value)
    avoid = [o["text"] for o in s["options"] if regenerate or o is not old]
    result = []
    angles = list(ANGLES)[:quantity] if quantity > 1 else [old["angle"]]
    limit = engine.batch_limit(channel, size, lang)
    for start in range(0, quantity, limit):
        group = angles[start:start+limit]
        texts = engine.write_batch(entry["product"], channel, size, group, avoid, prompt,
                                   old["text"], s["chat"], lang)
        for text, angle in zip(texts, group, strict=True):
            if not text:
                continue
            if text == old["text"]:
                raise Problem(422, "The assistant returned unchanged copy. Try a more specific instruction.")
            result.append(option(text, angle, lang, size))
            avoid.append(text)
    if len(result) < quantity:
        entry["partial"] = channel
    remember(s, "Regenerated" if regenerate else prompt)
    if quantity > 1:
        s["options"] = result
        idx = 0
    else:
        s["options"][idx] = result[0]
    s["chat"].append(dict(instruction=prompt, answer=result[0]["text"]))
    s["chat"] = s["chat"][-12:]
    select(entry, channel, idx)

