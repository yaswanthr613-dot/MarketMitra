"""Explicit offline drafts. The AI writer never calls this module."""
import json
from pathlib import Path
import re
from engine import price, LANGUAGES

DATA = json.loads(Path(__file__).with_name("phrases.json").read_text("utf-8"))
EN = dict(intro=["Meet", "Introducing", "Say hello to", "Discover"], alt="A closer look at",
          ask="Which detail caught your eye?", more="What would you like to know?",
          buy="Message us to order.", invite="Contact us to place an order.",
          response="Reply for details or to order.", reply="Reply to place an order.",
          contact="Contact us for details.", story="A closer look at the product.",
          keys="Keywords", details="Product details")


def draft(p, variant):
    idx = LANGUAGES.index(p["language"])
    w = DATA["phrases"].get(p["language"], EN)
    glossary = {row[0]: row[idx] for row in DATA["glossary"]} if idx else {}
    def translate(s):
        return glossary.get(s.lower(), s)
    def join(*parts):
        return "\n\n".join(filter(None, parts))
    event = p["occasion"]
    greeting = next((v[idx] for k, v in DATA["greetings"].items() if k.lower() == event.lower()), event)
    title = " ".join(filter(None, [p["name"], translate(p["product"])]))
    features = [translate(s.strip()) for s in re.split(r"[,;\n]", p["features"]) if s.strip()]
    tags = [re.sub(r"[\s.,;!%#-]", "", s)[:40] for s in [event, p["name"], p["product"], *features]]
    tags = " ".join(dict.fromkeys("#"+t for t in tags if t and not t[0].isdigit()))
    cost = price(p["price"])
    alt = variant % 2
    intro = w["alt"] if alt else w["intro"][["Friendly","Professional","Playful","Elegant"].index(p["tone"])]
    headline = intro + " — " + title
    action = p.get("cta") or w["invite" if alt else "buy"]
    summary = " • ".join(features)
    return {
        "Instagram": join(greeting, headline, summary, cost, action, tags),
        "Facebook": join(greeting, title, summary, w["ask" if alt else "more"], cost, action),
        "WhatsApp": join(greeting, headline if alt else title, summary, cost, p.get("cta") or w["response" if alt else "reply"]),
        "LinkedIn": join(greeting, title, w["alt" if alt else "story"], summary, cost, p.get("cta") or w["contact"], " ".join(tags.split()[:2])),
        "Description": join(headline, w["details"], "\n".join("• "+s for s in features), cost, w["keys"]+"\n"+", ".join([title,*features])),
    }

