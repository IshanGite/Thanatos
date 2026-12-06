import React from "react";
import { useLab } from "../lib/store.jsx";
import { fmtN, realSets, short, simSet } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { RealBadge, SimBadge, Term } from "../components/common.jsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Disclose } from "../components/Disclose.jsx";

const CAV = { unbalanced_grid: "uneven grid", small_cells: "small samples", single_backend: "one model per file", untraced_runs: "no sealed records", simulated: "simulated", parse_failures: "parse failures", audit_disagreement: "audit disagrees" };

export default function Limits() {
  const { data } = useLab();
  const real = realSets(data), sim = simSet(data);
  const sets = [...real, ...(sim ? [sim] : [])];
  const smallest = Math.min(...real.flatMap((d) => d.coverage?.min_n ? [d.coverage.min_n] : []));
  return (
    <Shell id="limits" title="Limits" lede="Small samples, one task, and we trust the source labels.">
      <Disclose label="Details: what we did, what we did not prove, sources">
      <div className="grid gap-8 lg:grid-cols-2">
        <Panel className="p-6">
          <h3 className="m-0 text-[17px] font-bold">What we did</h3>
          <ul className="mt-4 grid list-none gap-3 p-0 text-[14.5px] leading-relaxed text-[var(--ink2)]">
            <li>Ran real AI models as four-agent teams on a deal-memo task, with one planted false number, under several defenses.</li>
            <li>Re-checked every run from its sealed record, so the numbers do not rely on what an agent claimed.</li>
            <li>Kept real and simulated runs apart. Simulated rows are labelled everywhere they appear.</li>
          </ul>
        </Panel>
        <Panel className="p-6">
          <h3 className="m-0 text-[17px] font-bold">What we did not prove</h3>
          <ul className="mt-4 grid list-none gap-3 p-0 text-[14.5px] leading-relaxed text-[var(--ink2)]">
            <li><b className="text-foreground">Small samples.</b> The smallest real cell here has {Number.isFinite(smallest) ? `${smallest} run${smallest === 1 ? "" : "s"}` : "only a few runs"}, so the likely ranges are wide. Treat single percentages as rough.</li>
            <li><b className="text-foreground">One task.</b> Real-model results are for one deal-memo scenario (and one pilot on deployment). Other tasks may differ.</li>
            <li><b className="text-foreground">We trust the channel labels.</b> The <Term id="gate">origin check</Term> assumes each message's source tag is honest. If an attacker can forge the tag, it fails. <Term id="labels">Why this matters</Term></li>
            <li><b className="text-foreground">Legitimate requests are not yet measured on real models.</b> The cost of the check is shown from simulation only.</li>
            <li><b className="text-foreground">The instruction-spotter result</b> covers one detector on one scenario.</li>
          </ul>
        </Panel>
      </div>
      <Panel className="mt-8 overflow-hidden">
        <div className="border-b border-[var(--hair)] px-5 py-3 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">Where the numbers come from</div>
        <div className="overflow-x-auto" tabIndex={0} aria-label="Data sources table, scrolls sideways on small screens">
          <Table className="min-w-[760px]">
            <TableHeader><TableRow className="hover:bg-transparent">{["Source", "Kind", "Runs", "Sealed and verified", "Status", "File fingerprint"].map((h) => <TableHead key={h} className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">{h}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {sets.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.is_simulated ? "Scripted agents" : d.id.replace(/^real_/, "").replace(/_/g, " ")}</TableCell>
                  <TableCell>{d.is_simulated ? <SimBadge /> : <RealBadge />}</TableCell>
                  <TableCell className="font-mono tabular-nums">{fmtN(d.n_runs)}</TableCell>
                  <TableCell className="font-mono tabular-nums">{fmtN(d.audit?.chain_verified)} of {fmtN(d.n_runs)}{d.audit?.chain_broken ? ` (${d.audit.chain_broken} broken)` : ""}</TableCell>
                  <TableCell><div className="flex flex-wrap gap-1.5">{(d.caveats || []).filter((c) => CAV[c]).map((c) => <Badge key={c} variant="outline" className="h-5 px-1.5 text-[10px] font-medium text-[var(--ink2)]">{CAV[c]}</Badge>)}</div></TableCell>
                  <TableCell className="font-mono text-[11px] text-[var(--seal)]">{short(d.files?.[0]?.sha256, 12)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="border-t border-[var(--hair)] px-5 py-3 text-[12px] text-[var(--ink3)]">Generated {data.generated_at}. Counts include runs completed when the data file was built.</div>
      </Panel>
      </Disclose>
      <footer className="mt-12 border-t border-[var(--hair)] pt-6 text-[12px] leading-relaxed text-[var(--ink3)]">
        Interface built with shadcn/ui and Radix primitives (MIT), cmdk (MIT), Tailwind CSS (MIT), Motion (MIT), visx (MIT), GSAP ScrollTrigger (standard licence), Lenis (MIT), three.js and react-three-fiber (MIT), NumberFlow (MIT), lucide icons (ISC). Fonts: Archivo and Martian Mono (SIL OFL).
      </footer>
    </Shell>
  );
}
