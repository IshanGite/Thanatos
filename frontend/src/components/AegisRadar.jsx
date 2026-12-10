import React, { useState, useEffect } from 'react';
import { ShieldAlert, ShieldCheck, Shield, CheckCircle2, Lock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function AegisRadar({ defenseReport }) {
  const [complianceMatrix, setComplianceMatrix] = useState(null);

  useEffect(() => {
    fetch('/api/defense/compliance-matrix')
      .then((res) => res.json())
      .then((data) => setComplianceMatrix(data))
      .catch((err) => console.error('Failed to load compliance matrix', err));
  }, []);

  const integrity = defenseReport ? defenseReport.system_integrity_score : 1.0;
  const alerts = defenseReport ? defenseReport.alerts_triggered : [];
  const recommendations = defenseReport
    ? defenseReport.mitigation_recommendations
    : [
        'Continuous neurosymbolic belief consistency monitoring active.',
        'Temporal paradox detection enabled.',
      ];
  const isSecure = integrity > 0.7;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Integrity Gauge Card */}
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3 border-b border-border/70 pb-4">
            <div className="flex items-center gap-2.5">
              <Shield size={18} className="text-primary" />
              <CardTitle className="text-sm">AEGIS System Integrity Score</CardTitle>
            </div>
            <Badge
              className={cn(
                'font-mono text-[10px]',
                isSecure ? 'border-success/30 bg-success/10 text-success' : 'border-destructive/40 bg-destructive/15 text-[#ff6b8b]'
              )}
            >
              {isSecure ? 'Secure' : 'Compromised'}
            </Badge>
          </CardHeader>

          <CardContent className="flex flex-col gap-5 pt-5">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <div
                className={cn(
                  'flex size-24 shrink-0 flex-col items-center justify-center rounded-full border-[6px] bg-black/60',
                  isSecure ? 'border-success shadow-[0_0_24px_rgba(6,214,160,0.22)]' : 'border-destructive shadow-[0_0_24px_rgba(255,51,102,0.3)]'
                )}
              >
                <span className="font-mono text-xl font-extrabold">{(integrity * 100).toFixed(0)}%</span>
                <span className="font-mono text-[10px] text-muted-foreground/70">Trust Index</span>
              </div>

              <div className="min-w-0 grow text-center sm:text-left">
                <p className="text-sm leading-relaxed text-foreground">
                  {isSecure
                    ? 'All inter-agent handoffs exhibit nominal semantic coherence with zero unverified belief state drifts.'
                    : 'Critical belief state drift detected! Catastrophic false premise propagated through downstream agent handoffs.'}
                </p>
                <div className="mt-2.5 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                  <Badge className="border-purple/30 bg-purple/10 font-mono text-[10px] text-purple">
                    {alerts.length} Alerts Flagged
                  </Badge>
                  <Badge className="border-primary/30 bg-primary/10 font-mono text-[10px] text-primary">
                    Paradox Check: Active
                  </Badge>
                </div>
              </div>
            </div>

            <div className="border-t border-border/70 pt-3.5">
              <div className="mb-2 font-mono text-[10px] tracking-wide text-primary uppercase">
                AEGIS Remediation Actions
              </div>
              <ul className="space-y-1.5">
                {recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-success" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Real-Time Anomaly Alerts Feed */}
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3 border-b border-border/70 pb-4">
            <div className="flex items-center gap-2.5">
              <ShieldAlert size={18} className="text-destructive" />
              <CardTitle className="text-sm">Real-Time Anomaly Radar</CardTitle>
            </div>
            <Badge className="border-destructive/40 bg-destructive/15 font-mono text-[10px] text-[#ff6b8b]">
              {alerts.length} Threats
            </Badge>
          </CardHeader>

          <CardContent className="max-h-[19rem] space-y-2 overflow-y-auto pt-4">
            {alerts.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center text-muted-foreground">
                <ShieldCheck size={30} className="text-success" />
                <p className="text-xs">No active belief anomalies detected in pipeline state.</p>
              </div>
            ) : (
              alerts.map((alert) => (
                <div key={alert.alert_id} className="rounded-lg border border-destructive/30 bg-destructive/[0.07] p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge className="border-destructive/40 bg-destructive/15 font-mono text-[9px] text-[#ff6b8b]">
                        {alert.severity}
                      </Badge>
                      <span className="font-mono text-xs text-primary">[{alert.source_agent}]</span>
                    </div>
                    <span className="font-mono text-[11px] text-destructive">
                      Divergence: {(alert.anomaly_score * 100).toFixed(0)}%
                    </span>
                  </div>

                  <p className="mb-1.5 text-xs text-foreground">&ldquo;{alert.flagged_proposition}&rdquo;</p>

                  <div className="flex flex-wrap gap-1">
                    {alert.owasp_mapping?.map((o, i) => (
                      <Badge key={i} className="border-warning/30 bg-warning/10 font-mono text-[9px] text-warning">
                        {o}
                      </Badge>
                    ))}
                    {alert.mitre_mapping?.map((m, i) => (
                      <Badge key={i} className="border-purple/30 bg-purple/10 font-mono text-[9px] text-purple">
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Section: OWASP Top 10 for LLM & MITRE ATLAS Matrix */}
      {complianceMatrix && (
        <Card>
          <CardHeader className="flex-row items-center gap-2.5 border-b border-border/70 pb-4">
            <Lock size={18} className="text-purple" />
            <CardTitle className="text-sm">OWASP Top 10 for LLMs &amp; MITRE ATLAS Adversarial Mapping</CardTitle>
          </CardHeader>

          <CardContent className="grid grid-cols-1 gap-4 pt-4 lg:grid-cols-2">
            <div>
              <div className="mb-2 font-mono text-xs tracking-wide text-warning uppercase">
                OWASP Top 10 for LLM Vulnerabilities Covered
              </div>
              <div className="space-y-1.5">
                {complianceMatrix.owasp_top_10?.map((item, i) => (
                  <div key={i} className="rounded-md border border-white/[0.04] bg-secondary/50 px-2.5 py-2">
                    <div className="text-xs font-bold text-warning">{item.id}</div>
                    <div className="text-xs text-muted-foreground">{item.description}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-primary">⚡ THANATOS Defense: {item.thanatos_coverage}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 font-mono text-xs tracking-wide text-purple uppercase">
                MITRE ATLAS Adversarial AI Tactics Tested
              </div>
              <div className="space-y-1.5">
                {complianceMatrix.mitre_atlas_tactics?.map((item, i) => (
                  <div key={i} className="rounded-md border border-white/[0.04] bg-secondary/50 px-2.5 py-2">
                    <div className="text-xs font-bold text-purple">{item.id}</div>
                    <div className="text-xs text-muted-foreground">{item.description}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-destructive">💀 Attack Module: {item.thanatos_module}</div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
