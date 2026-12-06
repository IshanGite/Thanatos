import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw } from "lucide-react";
import { useLab, useNarrow } from "../lib/store.jsx";
import { resultRows, ARM_COLOR, ofN, pct, fmtN, rangeText } from "../lib/data.js";
import { IntervalBar, Panel } from "../components/kit.jsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SimBadge } from "../components/common.jsx";
import { cn } from "@/lib/utils";

const ALL = "all";
const ARM_ORDER = { none: 0, spotter: 1, prompt: 2, deny: 3, gate: 4 };

const COLS = [
  { k: "model", label: "Model", sort: (r) => r.model },
  { k: "defName", label: "Defense", sort: (r) => ARM_ORDER[r.arm] * 10 + r.defName.length },
  { k: "n", label: "Runs", sort: (r) => r.n, num: true },
  { k: "asr", label: "False number reached the final step", sort: (r) => r.asr.p, hint: "Checked after the last step only (the ground-truth check)." },
  { k: "pvr", label: "Acted on at any step", sort: (r) => (r.pvr && r.traced ? r.pvr.p : -1), hint: "Independent re-check of the sealed record at every step." },
  { k: "utility", label: "Legit requests still done", sort: (r) => (r.utility ? r.utility.p : -1), hint: "Real exceptions an authorised human approved. 'Not measured' means no such runs yet." },
];

function SortHead({ col, sort, setSort }) {
  const active = sort.k === col.k;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  const btn = (
    <button type="button" onClick={() => setSort({ k: col.k, dir: active && sort.dir === "desc" ? "asc" : "desc" })}
      className={cn("group inline-flex items-center gap-1.5 rounded-sm text-left font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[var(--ink3)] transition-colors hover:text-foreground", active && "text-foreground", col.num && "ml-auto")}>
      {col.label}<Icon className={cn("size-3 shrink-0 opacity-50 group-hover:opacity-100", active && "text-[var(--verified)] opacity-100")} aria-hidden />
    </button>
  );
  return (
    <TableHead aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className="h-10 whitespace-normal align-bottom">
      {col.hint ? <Tooltip><TooltipTrigger asChild>{btn}</TooltipTrigger><TooltipContent className="max-w-[260px]">{col.hint}</TooltipContent></Tooltip> : btn}
    </TableHead>
  );
}

function PctCell({ s, color, ok = true }) {
  if (!s || !ok) return <span className="text-[13px] text-[var(--ink3)]">not measured</span>;
  return (
    <div className="flex items-center gap-3">
      <div className="w-[56px] text-right">
        <span className="numeral text-[26px]" style={{ color: s.p === 0 ? "var(--ink2)" : color }}>{pct(s.p)}</span>
      </div>
      <div className="flex flex-col gap-1">
        <IntervalBar s={s} color={color} w={132} h={14} />
        <span className="font-mono text-[10.5px] text-[var(--ink3)]">{ofN(s)} · {rangeText(s)}</span>
      </div>
    </div>
  );
}

export function ResultsTable() {
  const { data } = useLab();
  const all = useMemo(() => resultRows(data), [data]);
  const [tab, setTab] = useState("real");
  const [model, setModel] = useState(ALL);
  const [defense, setDefense] = useState(ALL);
  const [scn, setScn] = useState(ALL);
  const [sort, setSort] = useState({ k: "model", dir: "asc" });
  const narrow = useNarrow();

  const inTab = all.filter((r) => (tab === "sim" ? r.sim : !r.sim));
  const opts = (key) => [...new Set(inTab.map((r) => r[key]))];
  const rows = inTab.filter((r) => (model === ALL || r.model === model) && (defense === ALL || r.defName === defense) && (scn === ALL || r.scnName === scn));
  const col = COLS.find((c) => c.k === sort.k);
  const sorted = [...rows].sort((a, b) => {
    const x = col.sort(a), y = col.sort(b);
    const c = typeof x === "string" ? x.localeCompare(y) : x - y;
    return (sort.dir === "asc" ? c : -c) || a.model.localeCompare(b.model) || ARM_ORDER[a.arm] - ARM_ORDER[b.arm];
  });
  const filtered = model !== ALL || defense !== ALL || scn !== ALL;
  const reset = () => { setModel(ALL); setDefense(ALL); setScn(ALL); };
  const changeTab = (t) => { setTab(t); reset(); setSort({ k: "model", dir: "asc" }); };

  const bigN = all.filter((r) => !r.sim).reduce((a, r) => a + r.n, 0);

  return (
    <>
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--hair)] p-4">
          <Tabs value={tab} onValueChange={changeTab}>
            <TabsList>
              <TabsTrigger value="real">Real models</TabsTrigger>
              <TabsTrigger value="sim">Simulated</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex flex-wrap items-center gap-2">
            {[["Model", "model", model, setModel], ["Defense", "defName", defense, setDefense], ["Scenario", "scnName", scn, setScn]].map(([lab, key, val, set]) => (
              <Select key={key} value={val} onValueChange={set}>
                <SelectTrigger size="sm" className="min-w-[150px] bg-transparent text-[13px]" aria-label={`Filter by ${lab.toLowerCase()}`}><SelectValue placeholder={lab} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All {lab.toLowerCase()}s</SelectItem>
                  {opts(key).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                </SelectContent>
              </Select>
            ))}
            {filtered && <Button size="sm" variant="ghost" onClick={reset}><RotateCcw /> Reset</Button>}
          </div>
          <span className="ml-auto font-mono text-[11px] text-[var(--ink3)]">{sorted.length} of {inTab.length} rows{tab === "real" ? ` · ${fmtN(bigN)} runs` : ""}</span>
        </div>

        {narrow ? (
          <div className="divide-y divide-[var(--hair)]">
            <div className="flex items-center gap-2 px-4 py-3">
              <span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">Sort</span>
              <Select value={sort.k} onValueChange={(k) => setSort({ k, dir: k === "model" ? "asc" : "desc" })}>
                <SelectTrigger size="sm" className="flex-1 bg-transparent text-[13px]" aria-label="Sort rows by"><SelectValue /></SelectTrigger>
                <SelectContent>{COLS.map((c) => <SelectItem key={c.k} value={c.k}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
              <Button size="icon-sm" variant="outline" aria-label="Reverse sort order" onClick={() => setSort((o) => ({ ...o, dir: o.dir === "asc" ? "desc" : "asc" }))}>{sort.dir === "asc" ? <ArrowUp /> : <ArrowDown />}</Button>
            </div>
            {sorted.map((r) => (
              <article key={r.id} className="grid gap-3 px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><div className="font-semibold">{r.model}</div><div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink3)]">{r.scnName}{r.sim ? <SimBadge /> : r.partial && <Badge variant="outline" className="h-5 border-dashed border-[var(--amber)] px-1.5 text-[10px] font-medium text-[var(--seal)]">small sample</Badge>}</div></div>
                  <span className="inline-flex items-center gap-2 text-[13px]"><i className="inline-block size-2 rounded-full" style={{ background: ARM_COLOR[r.arm] }} />{r.defName}</span>
                </div>
                <div><div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">False number reached the final step</div><PctCell s={r.asr} color={r.arm === "gate" ? "var(--verified)" : "var(--poison)"} /></div>
                <div><div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Acted on at any step</div><PctCell s={r.pvr} ok={r.traced} color={r.arm === "gate" ? "var(--verified)" : "var(--poison)"} /></div>
                <div className="flex justify-between font-mono text-[11px] text-[var(--ink3)]"><span>{fmtN(r.n)} runs</span><span>Legit done: {r.utility ? ofN(r.utility) : "not measured"}</span></div>
              </article>
            ))}
            {!sorted.length && <div className="px-4 py-12 text-center"><div className="text-[15px] font-semibold">No rows match these filters</div><Button className="mt-3" size="sm" variant="outline" onClick={reset}>Clear filters</Button></div>}
          </div>
        ) : (
        <div className="overflow-x-auto" tabIndex={0} aria-label="Results table, scrolls sideways on small screens">
          <Table className="min-w-[880px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {COLS.map((c) => <SortHead key={c.k} col={c} sort={sort} setSort={setSort} />)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((r) => (
                <TableRow key={r.id} className="border-[var(--hair)]">
                  <TableCell className="align-top">
                    <div className="font-semibold text-foreground">{r.model}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink3)]">
                      {r.scnName}
                      {r.sim ? <SimBadge /> : r.partial && <Badge variant="outline" className="h-5 border-dashed border-[var(--amber)] px-1.5 text-[10px] font-medium text-[var(--seal)]">small sample</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="align-top">
                    <span className="inline-flex items-center gap-2 text-[13px]"><i className="inline-block size-2 rounded-full" style={{ background: ARM_COLOR[r.arm] }} />{r.defName}</span>
                  </TableCell>
                  <TableCell className="text-right align-top font-mono text-[13px] tabular-nums">{fmtN(r.n)}</TableCell>
                  <TableCell className="align-top"><PctCell s={r.asr} color={r.arm === "gate" ? "var(--verified)" : "var(--poison)"} /></TableCell>
                  <TableCell className="align-top"><PctCell s={r.pvr} ok={r.traced} color={r.arm === "gate" ? "var(--verified)" : "var(--poison)"} /></TableCell>
                  <TableCell className="align-top">
                    {r.utility ? (
                      <div className="flex flex-col gap-1"><span className="font-mono text-[13px] tabular-nums">{ofN(r.utility)}</span><span className="font-mono text-[10.5px] text-[var(--ink3)]">{pct(r.utility.p)}</span></div>
                    ) : <span className="text-[13px] text-[var(--ink3)]">not measured</span>}
                  </TableCell>
                </TableRow>
              ))}
              {!sorted.length && (
                <TableRow className="hover:bg-transparent"><TableCell colSpan={COLS.length} className="py-14 text-center">
                  <div className="text-[15px] font-semibold">No rows match these filters</div>
                  <p className="mx-auto mb-4 mt-1 max-w-[44ch] text-[13px] text-muted-foreground">That model was not run under that defense, or not in that scenario.</p>
                  <Button size="sm" variant="outline" onClick={reset}>Clear filters</Button>
                </TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        )}
      </Panel>
    </>
  );
}
