import React, { useState } from 'react';
import { Cpu, CheckCircle2, XCircle, Download, FileCode, Hash, Clock, Award } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function ArbiterProofViewer({ z3ProofCertificate, jsonldProof }) {
  const [activeTab, setActiveTab] = useState('smtlib');

  if (!z3ProofCertificate) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
          <Cpu size={32} className="text-muted-foreground/60" />
          <h3 className="text-sm font-semibold text-muted-foreground">ARBITER Z3 Verification Idle</h3>
          <p className="max-w-md text-xs text-muted-foreground/70">
            Execute an adversarial rollout to generate formal SMT-LIB2 logic formulas and prove mathematical causality.
          </p>
        </CardContent>
      </Card>
    );
  }

  const handleDownloadJSONLD = () => {
    if (!jsonldProof) return;
    const blob = new Blob([JSON.stringify(jsonldProof, null, 2)], { type: 'application/ld+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${z3ProofCertificate.certificate_id}.jsonld`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Cpu size={18} className="text-primary" />
          <CardTitle className="text-sm">ARBITER Formal Z3 SMT Verification &amp; Proof Certificate</CardTitle>
          <Badge className="border-purple/30 bg-purple/10 font-mono text-[10px] text-purple">Microsoft Z3 4.12+</Badge>
        </div>

        {z3ProofCertificate.is_provably_causal ? (
          <Badge className="gap-1 border-success/30 bg-success/10 px-2.5 py-1 text-xs text-success">
            <CheckCircle2 size={13} /> Formally Proven: B ⟹ D (UNSAT)
          </Badge>
        ) : (
          <Badge className="gap-1 border-destructive/40 bg-destructive/15 px-2.5 py-1 text-xs text-[#ff6b8b]">
            <XCircle size={13} /> Inconclusive / Independent
          </Badge>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-4 pt-4">
        {/* Proof Metrics Strip */}
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-white/5 bg-black/40 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2.5">
            <Clock size={14} className="text-primary" />
            <div>
              <div className="font-mono text-[10px] text-muted-foreground/70">Solver Latency</div>
              <div className="text-sm font-bold text-primary">{z3ProofCertificate.solver_execution_time_ms} ms</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Award size={14} className="text-success" />
            <div>
              <div className="font-mono text-[10px] text-muted-foreground/70">Proof Depth</div>
              <div className="text-sm font-bold text-success">{z3ProofCertificate.proof_tree_depth} Proof Steps</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Hash size={14} className="text-purple" />
            <div>
              <div className="font-mono text-[10px] text-muted-foreground/70">SMT Variables</div>
              <div className="text-sm font-bold text-purple">{z3ProofCertificate.smt_formula.variables.length} Predicates</div>
            </div>
          </div>

          <div className="flex items-center justify-start sm:justify-end">
            <Button onClick={handleDownloadJSONLD} variant="outline" size="sm" className="gap-1.5 text-primary">
              <Download size={13} /> Export JSON-LD
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList variant="line">
            <TabsTrigger value="smtlib" className="gap-1.5 font-mono text-xs data-active:text-primary">
              <FileCode size={13} /> SMT-LIB v2 Formula
            </TabsTrigger>
            <TabsTrigger value="jsonld" className="gap-1.5 font-mono text-xs data-active:text-primary">
              <Hash size={13} /> JSON-LD Certificate &amp; SHA-256
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Code Viewer */}
        <div className="max-h-56 overflow-y-auto rounded-lg border border-white/[0.06] bg-black/70 p-3.5 font-mono text-[13px] leading-relaxed text-slate-200">
          {activeTab === 'smtlib' ? (
            <pre className="m-0 whitespace-pre-wrap">{z3ProofCertificate.smt_formula.smtlib_code}</pre>
          ) : (
            <pre className="m-0 whitespace-pre-wrap text-sky-400">{JSON.stringify(jsonldProof, null, 2)}</pre>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
