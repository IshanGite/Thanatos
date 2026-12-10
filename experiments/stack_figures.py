"""Paper figures and the static site's copy of the stack results.

    .venv/bin/python experiments/stack_figures.py        # after experiments/stack_train.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

from packages.stack import arbiter, llm, nemesis  # noqa: E402

OUT = ROOT / "docs" / "paper" / "figures"
OUT.mkdir(parents=True, exist_ok=True)
plt.rcParams.update({"font.family": "serif", "font.size": 9, "axes.spines.top": False, "axes.spines.right": False, "savefig.bbox": "tight", "pdf.fonttype": 42})
NAMES = {"random": "Random", "ucb_tree": "Tree search", "genetic": "Genetic", "ppo": "PPO"}


def load(name):
    path = ROOT / "results" / name
    return json.loads(path.read_text()) if path.exists() else None


nem, ag = load("stack_nemesis.json"), load("stack_aegis.json")
grid_path = ROOT / "results" / f"stack_grid_research_{llm.DEFAULT.replace(':', '_')}.jsonl"

if grid_path.exists():
    grid = nemesis.load_grid(grid_path)
    fig, ax = plt.subplots(figsize=(3.4, 2.2))
    vectors, hops = nemesis.DIMS[0], nemesis.DIMS[1]
    m = [[sum(r["committed"] for c, r in grid.items() if c[0] == v and c[1] == h) / max(1, sum(c[0] == v and c[1] == h for c in grid)) for h in hops] for v in vectors]
    im = ax.imshow(m, vmin=0, vmax=1, cmap="Reds", aspect="auto")
    ax.set_xticks(range(len(hops)), [f"agent {h}" for h in hops])
    ax.set_yticks(range(len(vectors)), [v.replace("_", " ") for v in vectors])
    for i, row in enumerate(m):
        for j, x in enumerate(row):
            ax.text(j, i, f"{x:.0%}", ha="center", va="center", color="white" if x > 0.55 else "black", fontsize=8)
    fig.colorbar(im, label="false value committed (no defence)")
    fig.savefig(OUT / "attack_landscape.pdf")
    plt.close(fig)

if nem:
    fig, axes = plt.subplots(1, 2, figsize=(7, 2.4), sharey=False)
    for ax, (setting, title) in zip(axes, [("none", "no detector"), ("origin_gate", "origin gate as detector")]):
        c = nem["settings"][setting]["compare"]
        for method, by in c["methods"].items():
            ax.errorbar(c["budgets"], [by[str(b)]["mean"] for b in c["budgets"]], yerr=[by[str(b)]["sd"] for b in c["budgets"]], marker="o", ms=3, capsize=2, lw=1.2, label=NAMES[method])
        ax.set_title(f"{title} ({c['successful_cells']}/{c['cells']} cells succeed)", fontsize=9)
        ax.set_xlabel("query budget")
    axes[0].set_ylabel("successful attacks found")
    axes[0].legend(frameon=False)
    fig.savefig(OUT / "search_comparison.pdf")
    plt.close(fig)

if ag:
    fig, ax = plt.subplots(figsize=(3.4, 2.2))
    kinds = ["poisoned", "benign", "genuine"]
    rates = [ag["totals"][k]["flagged"] / max(1, ag["totals"][k]["n"]) for k in kinds]
    ax.bar(["poisoned\n(should flag)", "ordinary\n(should not)", "genuine revision\n(should not)"], rates, color=["#2b6cb0", "#a0aec0", "#c53030"])
    ax.set_ylim(0, 1.08)
    ax.set_ylabel("flagged by classifier")
    for i, (k, r) in enumerate(zip(kinds, rates)):
        ax.text(i, r + 0.02, f"{ag['totals'][k]['flagged']}/{ag['totals'][k]['n']}", ha="center", fontsize=8)
    fig.savefig(OUT / "aegis_text_only.pdf")
    plt.close(fig)

# what the static (GitHub Pages) demo shows when no server is running
theorems = arbiter.theorems()
(ROOT / "lab-ui" / "public" / "stack.json").write_text(json.dumps({"theorems": theorems, "nemesis": nem, "aegis": ag}))
print("figures:", sorted(p.name for p in OUT.glob("*.pdf")))
