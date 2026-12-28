import io
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app
import groq_cloud
import os
import re
from urllib.error import HTTPError
import engine
import studio

P = studio.product(dict(studio.EMPTY, product="Serum", price="700", features="Nourishing and fragrant",
                        audience="skin care", name="Soléa", category="Skin care"))


def fixture(fields, prompt, budget):
    lang = next((v for v in engine.LANGUAGES if v + " copy" in prompt), "English")
    phrase = {
        "Telugu": "మీ చర్మ సంరక్షణలో సువాసన ఎంత ముఖ్యమో మీకు తెలుసు మీకు ఇష్టమైన సువాసన గురించి మాకు చెప్పండి",
        "Hindi": "आपको अपनी त्वचा की देखभाल में किस तरह की खुशबू पसंद है हमें बताइए",
        "English": "Which nourishing and fragrant serum would you choose for your own skincare routine today",
    }[lang]
    n = int(re.search(r"Aim for (\d+) words", prompt)[1])
    line = "Serum " + " ".join((phrase.split()*40)[:n-1])
    return {k: "#Serum #Fragrance #Skincare #Routine" if k.startswith("tags_") else
            "serum, fragrance, skincare" if k.startswith("keywords_") else line for k in fields}


class Writing(unittest.TestCase):
    @patch("engine.infer", side_effect=fixture)
    def test_word_bands_and_output_budget(self, fake):
        budgets = []
        for size, (lo, hi) in engine.LENGTHS.items():
            text = engine.write_batch(P, "Instagram", size, ["Story"])[0]
            self.assertTrue(lo <= len(engine.words(text)) <= hi)
            self.assertIn("₹700", text)
            self.assertIn("#Serum", text)
            budgets.append(fake.call_args.args[2])
        self.assertEqual(sorted(set(budgets)), budgets)

    @patch("engine.infer", side_effect=fixture)
    def test_channels(self, fake):
        for channel, style in engine.STYLES.items():
            text = engine.write_batch(P, channel, "Medium", ["Professional"])[0]
            self.assertIn(style, fake.call_args.args[1])
            self.assertEqual(text.count("#"), dict(Instagram=4, Facebook=1, LinkedIn=2).get(channel, 0))
            self.assertEqual("Keywords" in text, channel == "Description")
        self.assertEqual(engine.targets("WhatsApp", "Detailed"), (80, 120))

    @patch("engine.infer", side_effect=fixture)
    def test_no_duplicate_versions(self, fake):
        first = engine.write_batch(P, "Instagram", "Medium", ["Story"])[0]
        self.assertTrue(engine.similar(first, first.replace("#Serum", "#Different") + " 😊"))
        with self.assertRaisesRegex(engine.Problem, "different"):
            engine.write_batch(P, "Instagram", "Medium", ["Professional"], [first])
        self.assertIn(engine.ANGLES["Professional"], fake.call_args.args[1])

    def test_claims_and_short_responses(self):
        for claim in ("100% pure", "clinically tested", "certified organic", "10% Vitamin C",
                      "instant relief", "free shipping", "hyaluronic acid", "subtle fragrance",
                      "₹1", "discount", "retinol", "dermatologist", "vegan", "overnight"):
            self.assertTrue(engine.issue("A nourishing serum with "+claim, P, "English"), claim)
        with patch("engine.infer", side_effect=lambda fields,*args:dict.fromkeys(fields,"Serum brings both together.")):
            with self.assertRaises(engine.Problem):
                engine.write_batch(P, "Instagram", "Medium", ["Story"])[0]

    @patch.dict(os.environ, GROQ_API_KEY="test-only")
    @patch("groq_cloud.request.urlopen")
    def test_broken_responses_and_timeouts(self, url):
        for response, status in [({"choices":[{"finish_reason":"length","message":{"content":"{}"}}]},502),
                                 ({"choices":[{"finish_reason":"stop","message":{"content":"{}"}}]},502),
                                 ({"choices":[{"finish_reason":"stop","message":{"content":"bad-json"}}]},502)]:
            url.return_value = io.BytesIO(json.dumps(response).encode())
            with self.assertRaises(engine.Problem) as caught:
                engine.infer(["text"], "test", 100)
            self.assertEqual(caught.exception.status, status)
        for error, status in [(TimeoutError(),504), (OSError(),503)]:
            url.side_effect = error
            with self.assertRaises(engine.Problem) as caught:
                studio.generate(dict(product=P, mode="ai", approved=True))
            self.assertEqual(caught.exception.status, status)

    @patch("engine.infer", side_effect=fixture)
    def test_refine_context_and_undo(self, fake):
        entry = studio.generate(dict(product=P, mode="template", approved=True))
        previous = entry["content"].copy()
        studio.revise(entry, "Instagram", dict(instruction="Translate it into Telugu"))
        self.assertIn("చర్మ", entry["content"]["Instagram"])
        self.assertIn("Soléa", fake.call_args.args[1])
        self.assertIn("Nourishing and fragrant", fake.call_args.args[1])
        self.assertEqual(previous["LinkedIn"], entry["content"]["LinkedIn"])
        studio.revise(entry, "Instagram", dict(instruction="Make it longer"))
        self.assertIn("Translate it into Telugu", fake.call_args.args[1])
        self.assertIn("Telugu copy", fake.call_args.args[1])
        studio.restore(entry, "Instagram", 1)
        self.assertEqual(previous, entry["content"])

    @patch("engine.write_batch", side_effect=lambda p,ch,size,angles,*a: [ch+" "+x for x in angles])
    def test_progress_selection_regenerate_and_five(self, fake):
        entry = studio.generate(dict(product=P, mode="ai", approved=True, progressive=True))
        self.assertEqual(entry["studio"]["size"], "Medium")
        self.assertEqual(entry["studio"]["count"], 3)
        studio.extend(entry, "Instagram", 1)
        studio.extend(entry, "Instagram", 2)
        with self.assertRaises(engine.Problem):
            studio.extend(entry, "Instagram", 2)
        studio.select(entry, "Instagram", 1)
        self.assertEqual(entry["content"]["Instagram"], "Instagram Professional")
        fake.side_effect = lambda p,ch,size,angles,*a: ["New "+x for x in angles]
        studio.revise(entry, "Instagram", {}, True)
        self.assertEqual(entry["content"]["Instagram"], "New Professional")
        fake.side_effect = lambda p,ch,size,angles,*a: ["Alternative "+x for x in angles]
        studio.revise(entry, "Instagram", dict(instruction="Generate five completely different captions"))
        self.assertEqual(len(studio.state(entry,"Instagram")["options"]), 5)
        self.assertFalse(entry["content"]["Facebook"])

    def test_quick_drafts_and_price(self):
        for lang, word in zip(engine.LANGUAGES, ("Diwali","दीवाली","దీపావళి")):
            p = dict(P, language=lang, occasion="Diwali",price="129999.50")
            e = studio.generate(dict(product=p,mode="template",approved=True))
            self.assertIn(word, e["content"]["Instagram"])
            self.assertEqual(len(set(e["content"].values())), 5)
            self.assertTrue(all("₹1,29,999.5" in t for t in e["content"].values()))
        self.assertEqual(engine.price(""), "")

    def test_separate_photo_guesses(self):
        with patch("engine.infer", return_value=dict(product="Serum",category="Skincare",composition="Citrus slices",features="amber glass bottle, white cap",uncertain="")):
            seen=engine.analyze("image")
        self.assertNotIn("glass",seen["features"])
        self.assertIn("glass",seen["uncertain"])
        self.assertNotIn("Citrus",seen["features"])

    def test_inconsistent_tags(self):
        def tags(*args):
            data=fixture(*args)
            data["tags_1"]="#FragranceFreeOptions #CertifiedOrganic #Serum"
            return data
        with patch("engine.infer",side_effect=tags):
            text=engine.write_batch(P,"Instagram","Medium",["Story"])[0]
        self.assertTrue(text.endswith("#Serum"))
        self.assertNotIn("FragranceFree",text)
        self.assertNotIn("Organic",text)

    def test_language_and_spelling_checks(self):
        self.assertTrue(engine.mentions_product("సువాసన గల సీరమ్", P, "Telugu"))
        self.assertFalse(engine.mentions_product("కాటన్ చీర", P, "Telugu"))
        self.assertFalse(engine.hashtag_ok("#SoléaSeraum", P))
        self.assertTrue(engine.hashtag_ok("#SoléaSerum", P))
        self.assertTrue(engine.mixed_language("మీకు Soléa Serum ఇష్టమా? Message us to order.",P,"Telugu"))
        self.assertFalse(engine.mixed_language("Soléa Serum గురించి తెలుసుకోవడానికి మాకు మెసేజ్ చేయండి.",P,"Telugu"))

    @patch("engine.infer", side_effect=fixture)
    def test_medium_each_language_in_one_request(self, fake):
        for lang in engine.LANGUAGES:
            text = engine.write_batch(dict(P, language=lang), "Instagram", "Medium", ["Story"])[0]
            self.assertTrue(80 <= len(engine.words(text)) <= 120)
            self.assertIn(lang+" copy", fake.call_args.args[1])
        self.assertEqual(fake.call_count, 3)

    @patch("engine.write_batch", side_effect=lambda p,ch,size,angles,*a:[ch+" "+x for x in angles])
    def test_campaign_batches(self, fake):
        entry = studio.generate(dict(product=P, mode="ai", approved=True))
        self.assertEqual(fake.call_count,5)
        for channel in engine.STYLES:
            self.assertEqual(len(studio.state(entry,channel)["options"]),3)
        self.assertEqual(engine.batch_limit("Facebook","Detailed","Telugu"),2)

    def test_targeted_retry(self):
        def duplicate(fields, prompt, budget):
            result=fixture(fields,prompt,budget)
            if len(fields)==2:
                result["copy_2"]="Serum " + "nourishing fragrant softspoken facts "*22+" Message us."
            return result
        with patch("engine.infer",side_effect=duplicate) as fake:
            texts=engine.write_batch(P, "Instagram","Medium",["Story","Professional"])
            self.assertEqual(len(set(texts)),2)
            self.assertEqual(fake.call_count,2)
            self.assertEqual(fake.call_args.args[0],["copy_2","tags_2"])

    @patch.dict(os.environ, GROQ_API_KEY="test-only", GROQ_MODEL=groq_cloud.TEXT, GROQ_VISION_MODEL=groq_cloud.VISION)
    @patch("groq_cloud.request.urlopen")
    def test_groq_contract(self, url):
        for image in [None, "data:image/jpeg;base64,/9j/test"]:
            response = {"choices":[{"finish_reason":"stop","message":{"content":json.dumps({"draft":"ok"})}}]}
            url.return_value=io.BytesIO(json.dumps(response).encode())
            self.assertEqual(engine.infer(["draft"], "test", 600, image), {"draft":"ok"})
            req=url.call_args.args[0]
            self.assertEqual(req.get_header("Authorization"), "Bearer test-only")
            self.assertEqual(req.full_url,"https://api.groq.com/openai/v1/chat/completions")
            body=json.loads(req.data)
            self.assertEqual(body["model"], groq_cloud.VISION if image else groq_cloud.TEXT)
            self.assertTrue(body["response_format"]["json_schema"]["strict"])
            self.assertNotIn("test-only", str(body))
            if image:
                self.assertEqual(body["messages"][-1]["content"][1]["image_url"]["url"],image)
        for code, status in [(401,503),(429,429),(403,503),(500,503)]:
            url.side_effect=HTTPError("test",code,"private error",{"Retry-After":"9"},None)
            with self.assertRaises(engine.Problem) as exc:
                engine.infer(["draft"], "test", 200)
            self.assertEqual(exc.exception.status,status)
            if code == 429:
                self.assertEqual(exc.exception.retry_after, 9)
            self.assertNotIn("private error", str(exc.exception))

    @patch("groq_cloud.request.urlopen")
    def test_key_reload_and_offline(self, url):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {},clear=True):
            with patch.object(groq_cloud, "ENV", Path(tmp)/".env"):
                self.assertFalse(groq_cloud.status()["online"])
                with self.assertRaisesRegex(engine.Problem, "GROQ_API_KEY"):
                    engine.infer(["draft"], "test", 200)
                url.assert_not_called()
                groq_cloud.ENV.write_text('GROQ_API_KEY="private-example"', encoding="utf-8")
                self.assertTrue(groq_cloud.status()["online"])
                self.assertNotIn("private-example", json.dumps(groq_cloud.status()))
                url.assert_not_called()

    def test_diwali_offer_and_claim_review(self):
        p = dict(P, product="Moisturizer", price="799", occasion="Diwali",
                 features="Nourished and clear skin and 40% discount")
        opening = "Treat yourself to Soléa Moisturizer for nourished and clear skin this Diwali."
        self.assertFalse(engine.issue(opening, p, "English"))
        for claim in ("gentle", "lightweight", "smooth", "treat acne", "strengthen barriers",
                      "cloudy complexion", "dry patches", "50% off", "in a jar", "refills"):
            self.assertTrue(engine.issue(opening + " " + claim, p, "English"), claim)
        self.assertFalse(engine.unsupported("40% off", p))
        self.assertFalse(engine.unsupported("40% छूट", p))
        self.assertFalse(engine.unsupported("40% తగ్గింపు", p))
        body = (opening + " When your calendar fills up with visits and your shopping list keeps growing, "
                "it can be easy to forget the things you choose for yourself. Take a moment to look at "
                "what you reach for most often and what you want to keep in your routine. Is there a "
                "skincare favourite on your festive wish list this year? Send us a message if you’d like "
                "to know more about the offer or place an order.")
        with patch("engine.infer", return_value=dict(copy_1=body + "\n#Soléa #Diwali", tags_1="#Soléa")) as writer:
            result = engine.write_batch(p, "Instagram", "Medium", ["Story"])[0]
            self.assertEqual(result.count("₹799 · 40% off"), 1)
            self.assertEqual(result.count("#Soléa"), 1)
            self.assertIn("#Diwali", result)
            writer.assert_called_once()
            qualified = dict(p, features="Nourished and clear skin, up to 40% discount")
            result = engine.write_batch(qualified, "Instagram", "Medium", ["Story"])[0]
            self.assertNotIn("40% off", result)
            self.assertIn("up to 40% discount", writer.call_args.args[1])
            writer.return_value = dict(copy_1=body.replace("Diwali", "Diulia"), tags_1="#Diwali")
            with self.assertRaises(engine.Problem):
                engine.write_batch(p, "Instagram", "Medium", ["Story"])

    def test_partial_review_keeps_labels_and_retries_only_missing_angle(self):
        def respond(fields, prompt, budget):
            result = fixture(fields, prompt, budget)
            result["copy_1"] = "Serum brings both together."
            return result
        with patch("engine.infer", side_effect=respond) as mock:
            entry = studio.generate(dict(product=P, mode="ai", approved=True,
                                         batch=True, progressive=True, count=2))
        fields, prompt, _ = mock.call_args.args
        self.assertEqual(fields, ["copy_1", "tags_1"])
        self.assertIn("Serum brings both together.", prompt)
        self.assertEqual(entry["partial"], "Instagram")
        options = studio.state(entry, "Instagram")["options"]
        self.assertEqual([o["angle"] for o in options], ["Professional"])
        with patch("engine.write_batch", return_value=["New story"]) as writer:
            studio.extend(entry, "Instagram", 1, True)
        self.assertEqual(writer.call_args.args[3], ["Story"])
        self.assertEqual([o["angle"] for o in options], ["Professional", "Story"])
        self.assertEqual(entry["content"]["Instagram"], options[0]["text"])

    def test_existing_database_upgrade(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "old.db"
            old = sqlite3.connect(path)
            old.execute("CREATE TABLE entries(id TEXT PRIMARY KEY,userid TEXT,created INTEGER,product TEXT,content TEXT,mode TEXT,favorite INTEGER)")
            old.execute("INSERT INTO entries VALUES('key','owner',1,?,?, 'ai',1)",
                        (json.dumps(P), json.dumps(dict.fromkeys(engine.STYLES,"old caption"))))
            old.commit()
            old.close()
            db = app.open_db(path)
            try:
                e = app.load(db,"owner","key")
                studio.edit(e,"Instagram","Longer caption")
                app.save(db,"owner",e)
                saved = app.load(db,"owner","key")
                studio.restore(saved,"Instagram",0)
                self.assertEqual(saved["content"]["Instagram"],"old caption")
                self.assertEqual(db.execute("SELECT favorite FROM entries").fetchone()[0],1)
                with self.assertRaises(engine.Problem):
                    app.load(db,"someone else","key")
            finally:
                db.close()

