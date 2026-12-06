# data/

`real/` holds gzip snapshots of the real-model runs that `docs/RESULTS.md` is computed from (one JSONL row per pipeline run, each with its
SHA-256 hash-chained trace). Reproduce the tables with:

    python -m packages.core.lab.results_md data/real/*.jsonl.gz --out docs/RESULTS.md

Nothing here is simulated. Simulator output and the response cache stay local in `results/` (gitignored, regenerable).
Rows from the first protocol version (`results/legacy/`) are excluded on purpose: they contained a confound.
