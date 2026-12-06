import React, { useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Stage } from "../inside/ui.jsx";
import { Term } from "../components/common.jsx";
import { FORGERIES, attestMessage, attestParts, bytesToHex, ed25519Check, ed25519Supported, forge } from "./beyondmath.js";
import { cn } from "@/lib/utils";

const STEPS = [
  ["The boundary signs", "Before any text reaches an agent, the boundary stamps a label on it: what kind of text it is, where it came from, how many hops away, and a fingerprint of the exact words. It signs that label with a secret key."],
  ["The guard verifies", "The guard holds only the public key. Before it trusts a label, it checks the signature. A label that was edited, upgraded, copied from another run or signed by someone else fails, and is treated as untrusted."],
];
const Mono = ({ label, children, bad }) => (
  <div className="min-w-0"><div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">{label}</div>
    <div className={cn("break-all rounded-md border bg-[var(--panel)] px-3 py-2 font-mono text-[11px] leading-relaxed", bad ? "border-[var(--poison)]/60 text-[var(--poison-t)]" : "border-[var(--hair)] text-[var(--ink2)]")}>{children}</div></div>
);

export default function Attest({ att, onNarr }) {
  useEffect(() => { onNarr?.("attest"); }, [onNarr]);
  const [on, setOn] = useState({});
  const [sup, setSup] = useState(null);       // null = unknown, true / false after detection
  const [res, setRes] = useState(null);       // {ok} | {err}
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; ed25519Supported(att.public_key).then((v) => live && setSup(v)); return () => { live = false; }; }, [att.public_key]);
  const f = useMemo(() => forge(att, on), [att, on]);
  const any = Object.values(on).some(Boolean);
  const msg = useMemo(() => attestMessage(f.label, f.runId), [f]);
  const parts = attestParts(f.label);
  useEffect(() => { setRes(null); }, [on]);
  const verify = async () => {
    setBusy(true);
    try { setRes({ ok: await ed25519Check(att, f) }); } catch (e) { setRes({ err: String(e.message || e) }); }
    setBusy(false);
  };
  const recorded = att.cases.find((c) => c.name === (!any ? "genuine" : (() => { const k = Object.keys(on).filter((x) => on[x]); return k.length === 1 ? FORGERIES.find((x) => x.key === k[0]).case : null; })()));
  const diff = (k) => (k === "text" ? on.text : k === "source" ? on.origin : k === "run" ? on.run : false);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        {STEPS.map(([h, b], i) => <div key={h} className="rounded-lg border border-[var(--hair)] p-4"><div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">{i + 1}</div><div className="mt-1 text-[15px] font-bold">{h}</div><p className="m-0 mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink2)]">{b}</p></div>)}
      </div>

      <Stage className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">The label</div>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[13px]">
              {[["kind", f.label.kind, false], ["source", f.label.source, on.origin], ["hop", f.label.hop, false], ["derived", String(f.label.derived), false], ["run id", f.runId, on.run]].map(([k, v, bad]) => (
                <React.Fragment key={k}><dt className="text-[var(--ink3)]">{k}</dt><dd className={cn("m-0 font-mono", bad && "text-[var(--poison-t)]")}>{v}</dd></React.Fragment>))}
            </dl>
          </div>
          <div className="min-w-0"><div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">The text it labels</div>
            <p className={cn("m-0 mt-1 text-[14px] leading-snug", on.text && "text-[var(--poison-t)]")}>{f.label.text}</p></div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          <Mono label={`Signed message${any ? " (rebuilt from what you changed)" : ""}`} bad={any && !on.key}>
            {parts.slice(0, 5).join("|")}|<span className={on.text ? "text-[var(--poison-t)]" : ""}>{parts[5]}</span>|<span className={on.run ? "text-[var(--poison-t)]" : ""}>{bytesToHex(msg.slice(msg.length - 8))}</span> <span className="text-[var(--ink3)]">(run id, 8 bytes)</span>
          </Mono>
          <div className="grid gap-3 md:grid-cols-2">
            <Mono label="Signature, 64 bytes (never changes)">{att.signature}</Mono>
            <Mono label="Public key, 32 bytes">{att.public_key}</Mono>
          </div>
        </div>
      </Stage>

      <div className="grid gap-3">
        <div className="text-[13.5px] font-semibold">Try to forge it</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {FORGERIES.map((x) => (
            <label key={x.key} className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-[13.5px]", on[x.key] ? "border-[var(--poison)]/70 bg-[rgba(255,74,61,.06)]" : "border-[var(--hair2)]")}>
              <span>{x.name}</span><Switch checked={!!on[x.key]} onCheckedChange={(v) => setOn({ ...on, [x.key]: v })} aria-label={x.name} />
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-3 rounded-lg border border-[var(--hair)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={verify} disabled={sup !== true || busy} className="bg-[var(--verified)] text-[#00110b] hover:bg-[#6bf0cb] disabled:opacity-50">Verify in your browser</Button>
          <span className="text-[12.5px] text-[var(--ink3)]">{sup === null ? "Checking whether this browser can verify Ed25519..." : sup ? "Uses your browser's own WebCrypto, not this page's code." : ""}</span>
        </div>
        {sup === false && <p role="status" className="m-0 rounded-md border border-[var(--hair2)] px-3 py-2 text-[13px] text-[var(--ink2)]">This browser has no Ed25519 in WebCrypto, so it cannot verify live. The recorded results below were computed in Python and are checked in Node by the test suite.</p>}
        <div aria-live="polite" className="min-h-[44px]">
          {res && !res.err && <div className={cn("flex items-center gap-2.5 rounded-lg border-2 px-4 py-3 text-[15px] font-bold", res.ok ? "border-[var(--verified)] text-[var(--verified)]" : "border-[var(--poison)] text-[var(--poison-t)]")}>
            {res.ok ? <Check className="size-5" aria-hidden /> : <X className="size-5" aria-hidden />}{res.ok ? "Signature valid: the guard would trust this label" : "Signature INVALID: the guard would treat this as untrusted"}</div>}
          {res?.err && <p role="alert" className="m-0 text-[13px] text-[var(--poison-t)]">Verification could not run: {res.err}</p>}
          {on.key && <p className="m-0 mt-2 text-[12.5px] text-[var(--ink3)]">"Another key signed it": your browser generates a fresh key, signs this message with it, and the guard checks it against the trusted public key.</p>}
        </div>
        <div className="border-t border-[var(--hair)] pt-3">
          <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Recorded results, computed by the lab's own pure-Python signer</div>
          <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-2">
            {att.cases.map((c) => (
              <li key={c.name} className={cn("flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px]", recorded?.name === c.name && "bg-[var(--raised)]")}>
                {c.ok ? <Check className="size-3.5 shrink-0 text-[var(--verified)]" aria-hidden /> : <X className="size-3.5 shrink-0 text-[var(--poison-t)]" aria-hidden />}
                <span className="text-[var(--ink2)]">{c.name}</span><span className={cn("ml-auto font-mono text-[10.5px] uppercase", c.ok ? "text-[var(--verified)]" : "text-[var(--poison-t)]")}>{c.ok ? "valid" : "invalid"}</span></li>
            ))}
          </ul>
          <p className="m-0 mt-3 text-[12.5px] leading-relaxed text-[var(--ink3)]">The Python signer and your browser share no code. When they agree, that is an independent cross-check, not one program grading itself.</p>
        </div>
      </div>
      <p className="m-0 max-w-[66ch] text-[13.5px] leading-relaxed text-[var(--ink2)]"><b className="text-[var(--ink)]">What this does not solve:</b> who the boundary should trust. A signature proves a label was not altered after the boundary issued it. It does not prove the boundary labelled the text correctly. <Term id="labels" /></p>
    </div>
  );
}
