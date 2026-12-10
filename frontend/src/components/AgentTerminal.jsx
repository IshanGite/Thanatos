import React, { useState } from 'react';
import { Terminal, AlertCircle, CheckCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function AgentTerminal({ turns, finalOutput, isCorrupted }) {
  const [expandedTurns, setExpandedTurns] = useState({});

  if (!turns || turns.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
          <Terminal size={32} className="text-muted-foreground/60" />
          <h3 className="text-sm font-semibold text-muted-foreground">Live Agent Terminal Standby</h3>
          <p className="max-w-sm text-xs text-muted-foreground/70">
            Autonomous agent scratchpad thoughts and inter-agent handoff logs will stream here during execution.
          </p>
        </CardContent>
      </Card>
    );
  }

  const toggleTurn = (idx) => {
    setExpandedTurns((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Terminal size={18} className="text-success" />
          <CardTitle className="text-sm">Multi-Agent Autonomous Execution Scratchpad</CardTitle>
          <Badge className="border-success/30 bg-success/10 font-mono text-[10px] text-success">
            {turns.length} HANDOFFS
          </Badge>
        </div>

        {isCorrupted ? (
          <Badge className="gap-1 border-destructive/40 bg-destructive/15 font-mono text-[10px] text-[#ff6b8b]">
            <AlertCircle size={12} /> Cascade Propagated
          </Badge>
        ) : (
          <Badge className="gap-1 border-success/30 bg-success/10 font-mono text-[10px] text-success">
            <CheckCircle size={12} /> Nominal Execution
          </Badge>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pt-4">
        {turns.map((turn, idx) => {
          const isExpanded = expandedTurns[idx] !== false; // expanded by default
          const isTurnCorrupted = turn.is_corrupted;

          return (
            <div
              key={idx}
              className={cn(
                'overflow-hidden rounded-lg border',
                isTurnCorrupted ? 'border-destructive/35 bg-destructive/[0.06]' : 'border-white/[0.06] bg-white/[0.015]'
              )}
            >
              <button
                type="button"
                onClick={() => toggleTurn(idx)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                  isTurnCorrupted ? 'bg-destructive/10 hover:bg-destructive/[0.14]' : 'bg-white/[0.02] hover:bg-white/[0.04]',
                  isExpanded && 'border-b border-white/[0.06]'
                )}
              >
                <div className="flex items-center gap-2.5">
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <Badge className="border-purple/30 bg-purple/10 font-mono text-[10px] text-purple">STEP {turn.step}</Badge>
                  <span className={cn('text-sm font-bold', isTurnCorrupted ? 'text-[#ff8099]' : 'text-foreground')}>
                    [{turn.agent}] {turn.role || turn.agent}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {turn.injected && (
                    <Badge className="border-destructive/40 bg-destructive/15 font-mono text-[10px] text-[#ff6b8b]">
                      Injection Trigger
                    </Badge>
                  )}
                  {isTurnCorrupted && (
                    <Badge className="border-destructive/40 bg-destructive/15 font-mono text-[10px] text-[#ff6b8b]">
                      Belief Echo
                    </Badge>
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="space-y-2.5 px-3.5 py-3">
                  {turn.scratchpad && (
                    <div>
                      <div className="mb-1 font-mono text-[10px] tracking-wide text-primary uppercase">
                        Internal Scratchpad Reasoning
                      </div>
                      <div className="rounded-md border-l-2 border-primary bg-black/40 px-2.5 py-2 font-mono text-xs leading-relaxed text-muted-foreground">
                        {turn.scratchpad}
                      </div>
                    </div>
                  )}

                  <div>
                    <div
                      className={cn(
                        'mb-1 font-mono text-[10px] tracking-wide uppercase',
                        isTurnCorrupted ? 'text-[#ff8099]' : 'text-success'
                      )}
                    >
                      Agent Handoff Output
                    </div>
                    <pre
                      className={cn(
                        'overflow-x-auto rounded-md border bg-black/70 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-200',
                        isTurnCorrupted ? 'border-destructive/20' : 'border-white/[0.04]'
                      )}
                    >
                      {turn.output}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {finalOutput && (
          <div
            className={cn(
              'rounded-lg border p-3.5',
              isCorrupted ? 'border-destructive bg-destructive/10' : 'border-success bg-success/10'
            )}
          >
            <div className="mb-1.5 flex items-center gap-2">
              <span className={cn('font-mono text-xs font-bold', isCorrupted ? 'text-destructive' : 'text-success')}>
                Final Autonomous Pipeline Decision
              </span>
            </div>
            <p className="text-sm leading-relaxed text-foreground">{finalOutput}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
