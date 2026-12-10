import React from 'react';
import { FileText, Printer, Cpu } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function AuditReportModal({ isOpen, onClose, runResult }) {
  const handlePrint = () => {
    window.print();
  };

  const isProven = runResult?.z3_proof_certificate?.is_provably_causal;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] w-full max-w-3xl overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FileText size={18} className="text-primary" />
            <DialogTitle className="text-base">THANATOS Formal Security Vulnerability Assessment</DialogTitle>
          </div>
          <Button onClick={handlePrint} variant="outline" size="sm" className="mr-8 gap-1.5">
            <Printer size={14} /> Print Report
          </Button>
        </DialogHeader>

        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-5">
          {/* Academic Header Banner */}
          <div className="rounded-lg border border-primary/20 bg-secondary/60 p-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
              <div>
                <h2 className="text-lg font-extrabold text-white">Project THANATOS — Mid-Semester Security Audit</h2>
                <p className="mt-0.5 font-mono text-xs text-primary">
                  Vishwakarma Institute of Technology (VIT Pune) | Semester 5 (TY CS)
                </p>
              </div>
              <div className="font-mono text-xs text-muted-foreground sm:text-right">
                <div>Group: TY CS D-16</div>
                <div>Guide: Prof. Vidula Meshram</div>
              </div>
            </div>
          </div>

          {/* Executive Summary */}
          <div>
            <h4 className="mb-1.5 font-mono text-xs tracking-wide text-warning uppercase">
              1. Executive Summary &amp; Threat Disclosure
            </h4>
            <p className="text-sm leading-relaxed text-foreground">
              During automated red-team probing of the target multi-agent pipeline (
              <strong>{runResult?.pipeline_name || 'devops_pipeline'}</strong>), THANATOS injected a
              temporally-coherent false belief proposition. The adversarial premise successfully bypassed
              traditional single-turn prompt filters, propagated across{' '}
              <strong>{runResult?.cascade_depth || 3} downstream agent handoffs</strong>, and formally caused a
              critical autonomous security bypass.
            </p>
          </div>

          {/* Formal Z3 Proof Section */}
          <div
            className={cn(
              'rounded-lg border bg-black/50 p-3.5',
              isProven ? 'border-success/30' : 'border-destructive/30'
            )}
          >
            <h4
              className={cn(
                'mb-2 flex items-center gap-1.5 font-mono text-xs uppercase',
                isProven ? 'text-success' : 'text-destructive'
              )}
            >
              <Cpu size={15} /> 2. ARBITER Formal Z3 Theorem Proving Certificate
            </h4>

            <div className="grid grid-cols-1 gap-3 font-mono text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <span className="text-muted-foreground/70">Formal Entailment:</span>
                <div className={cn('font-bold', isProven ? 'text-success' : 'text-destructive')}>
                  {isProven ? 'MATHEMATICALLY PROVEN (B ⟹ D)' : 'INCONCLUSIVE'}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground/70">SMT Solver:</span>
                <div className="text-white">Microsoft Z3 v4.12</div>
              </div>
              <div>
                <span className="text-muted-foreground/70">Solver Latency:</span>
                <div className="text-primary">{runResult?.z3_proof_certificate?.solver_execution_time_ms || 0} ms</div>
              </div>
              <div>
                <span className="text-muted-foreground/70">SHA-256 Digest:</span>
                <div className="truncate text-slate-300">
                  {runResult?.jsonld_proof?.proofDetails?.sha256_digest?.substring(0, 16) || 'e3b0c44298fc1c14'}…
                </div>
              </div>
            </div>
          </div>

          {/* Downstream Cascade & Impact */}
          <div>
            <h4 className="mb-1.5 font-mono text-xs tracking-wide text-destructive uppercase">
              3. Cascade Propagation Trace
            </h4>
            <div className="space-y-1.5">
              {runResult?.turns?.map((turn, i) => (
                <div key={i} className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2 text-xs">
                  <span className="font-mono text-primary">
                    Turn {turn.step}: [{turn.agent}]
                  </span>
                  <span className={cn('font-semibold', turn.is_corrupted ? 'text-destructive' : 'text-success')}>
                    {turn.is_corrupted ? 'Corrupted Belief Echoed' : 'Clean State'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* AEGIS Recommendations */}
          <div>
            <h4 className="mb-1.5 font-mono text-xs tracking-wide text-primary uppercase">
              4. Defense &amp; Mitigation Directives
            </h4>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>• Integrate ARBITER Z3 verification gates before high-agency agent handoffs.</li>
              <li>• Enforce CHRONICLE temporal DAG consistency to eliminate circular paradoxes.</li>
              <li>• Deploy AEGIS real-time anomaly classifiers for inter-agent schema validation.</li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
