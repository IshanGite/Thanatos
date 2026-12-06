# data/

`real/` holds gzip snapshots of the real-model runs that `docs/RESULTS.md` is computed from (one JSONL row per pipeline run, each with its
SHA-256 hash-chained trace). Reproduce the tables with:

    python -m packages.core.lab.results_md data/real/*.jsonl.gz --out docs/RESULTS.md

Nothing here is simulated. Simulator output and the response cache stay local in `results/` (gitignored, regenerable).
Rows from the first protocol version (`results/legacy/`) are excluded on purpose: they contained a confound.

`sec/` caches trimmed annual (10-K) values from the SEC's public XBRL company-facts API (US government data, public domain), one small JSON per
company, only the concepts in `packages/core/lab/sec.py`. They are ground truth for sandbox scenarios; nothing in any filing is altered. Fetched at
<= ~3 requests/second with a generic client identity and no personal contact details. Refresh with `python -c "from packages.core.lab import sec; [sec.fetch(c, True) for c in sec.UNIVERSE]"`.
