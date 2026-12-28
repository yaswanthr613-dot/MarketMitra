"""Isolate browser tests from real Groq keys, production hosts and user data."""
import os
from pathlib import Path
import runpy
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
import groq_cloud

port = int(sys.argv[1])
groq_cloud.API = f"http://127.0.0.1:{port}/openai/v1"
os.environ.update(DB_PATH=":memory:", GROQ_API_KEY="browser-fixture",
                  GROQ_MODEL=groq_cloud.TEXT, GROQ_VISION_MODEL=groq_cloud.VISION)
runpy.run_path(str(root / "app.py"), run_name="__main__")

