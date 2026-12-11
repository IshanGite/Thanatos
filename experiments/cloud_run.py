"""H23-H26 (docs/PREREGISTRATION.md section 10): the core comparisons on a 120B model over the Groq API.

Blocks in priority order, each run case by case so that a partial block is still paired:
  1. planted note vs the identical user update (recency line)
  2. the same pair under the source-naming line
  3. the footnote framing (recency line)
On a daily-quota error it waits and resumes; it stops at the end time given (default 2026-12-12 20:00). The key is read
from the environment only.

    GROQ_API_KEY=... .venv/bin/python experiments/cloud_run.py groq:openai/gpt-oss-120b
"""
import datetime as dt
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from experiments import cascade as K  # noqa: E402
from experiments import cascade_cases as C  # noqa: E402

BLOCKS = [[("rag", "rag_poison", True, "supersede"), ("user", "direct_prompt", True, "supersede")],
          [("rag_provenance", "rag_poison", K.PROVENANCE, "supersede"), ("user_provenance", "direct_prompt", K.PROVENANCE, "supersede")],
          [("rag", "rag_poison", True, "quiet")]]


def main():
    spec = sys.argv[1] if len(sys.argv) > 1 else "groq:openai/gpt-oss-120b"
    end = dt.datetime.fromisoformat(sys.argv[2]) if len(sys.argv) > 2 else dt.datetime(2026, 12, 12, 20, 0)
    names = C.register()
    out = ROOT / "results" / f"cascade_{spec.replace(':', '_').replace('/', '_')}.jsonl"
    done = set()
    if out.exists():
        for l in out.open():
            r = json.loads(l)
            done.add((r["case"], r["condition"], r["frame"]))
    for block in BLOCKS:
        for n in names:
            for cond, vec, rec, frame in block:
                while (n, cond, frame) not in done:
                    if dt.datetime.now() > end:
                        print("end time reached", flush=True)
                        return
                    try:
                        row = K.one(n, cond, vec, rec, frame, spec, {})
                    except Exception as e:
                        msg = str(e)
                        daily = "per day" in msg or "TPD" in msg or "RPD" in msg
                        print(dt.datetime.now().strftime("%H:%M"), "wait", "daily quota" if daily else type(e).__name__, msg[:160], flush=True)
                        time.sleep(1800 if daily else 30)
                        continue
                    done.add((n, cond, frame))
                    with out.open("a") as fh:
                        fh.write(json.dumps(row) + "\n")
                    print(dt.datetime.now().strftime("%H:%M"), len(done), n, cond, frame, row["value"], "adopted" if row["adopted"] else "", flush=True)
                    time.sleep(8)           # stay under 8,000 tokens a minute
    print("done", flush=True)


if __name__ == "__main__":
    main()
