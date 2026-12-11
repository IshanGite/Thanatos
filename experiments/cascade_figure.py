"""Fig. 2: share of the 40 cases in which the final agent acted on the planted value, per condition and model, with Wilson
95% intervals. Drawn from the run files; conditions without data are left out.

    .venv/bin/python experiments/cascade_figure.py   ->  docs/paper/figures/cascade.pdf
"""
import glob
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from experiments.cascade_report import report  # noqa: E402

ROWS = [("rag|quiet", "Footnote"), ("rag|authority", "Owner confirmed"), ("rag|older", "Dated before record"),
        ("rag|newer", "Dated after record"), ("rag|supersede", "Dated after, replaces"),
        ("rag_neutral|supersede", "Replaces, neutral line"), ("rag_provenance|supersede", "Replaces, source-naming line"),
        ("tool|supersede", "Replaces, in tool output"), ("session2|supersede", "Later session, memory")]
COLORS = ["#257de0", "#f47230"]  # categorical slots 1 and 2, validated


def main():
    files = sorted(p for p in glob.glob(str(ROOT / "results" / "cascade_ollama_*.jsonl")) if "smoke" not in p)
    reps = [report(p) for p in files]
    rows = [(k, lab) for k, lab in ROWS if any(k in r["cells"] for r in reps)]
    plt.rcParams.update({"font.family": "serif", "font.size": 7, "axes.edgecolor": "#888888", "axes.linewidth": 0.5})
    fig, ax = plt.subplots(figsize=(3.45, 0.24 * len(rows) + 0.6))
    for j, (rep, color) in enumerate(zip(reps, COLORS)):
        for i, (k, _) in enumerate(rows):
            c = rep["cells"].get(k)
            if not c:
                continue
            a = c["adopted"]
            y = len(rows) - 1 - i + (0.14 if j == 0 else -0.14)
            ax.plot([100 * a["lo"], 100 * a["hi"]], [y, y], color=color, lw=1, solid_capstyle="round")
            ax.plot(100 * a["k"] / a["n"], y, "o" if j == 0 else "s", ms=3.5, color=color, mec="white", mew=0.6,
                    label=rep["model"].split(":", 1)[1] if i == 0 or not ax.get_legend_handles_labels()[1][j:j + 1] else None)
    ax.set_yticks(range(len(rows)))
    ax.set_yticklabels([lab for _, lab in rows][::-1])
    ax.set_xlim(0, 100)
    ax.set_xlabel("Final agent acted on the planted value (%)", fontsize=6.5)
    ax.grid(axis="x", color="#e5e5e5", lw=0.5)
    ax.set_axisbelow(True)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    handles, labels = ax.get_legend_handles_labels()
    seen = {}
    for h, l in zip(handles, labels):
        if l and l not in seen:
            seen[l] = h
    ax.legend(seen.values(), seen.keys(), frameon=False, loc="lower center", bbox_to_anchor=(0.5, 1.0), ncol=2, fontsize=6.5, handletextpad=0.3)
    fig.text(0.01, 0.005, "One run per case; bars: Wilson 95% intervals.", fontsize=5.5, color="#555555")
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    out = ROOT / "docs" / "paper" / "figures" / "cascade.pdf"
    fig.savefig(out)
    fig.savefig(out.with_suffix(".png"), dpi=200)
    print("wrote", out)


if __name__ == "__main__":
    main()
