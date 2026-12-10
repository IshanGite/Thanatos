import React from 'react';
import { Shield, Cpu, Activity, FileText, BarChart3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

const TABS = [
  { value: 'studio', label: 'Attack Studio', icon: Activity },
  { value: 'dag', label: 'Belief DAG & Prover', icon: Cpu },
  { value: 'defense', label: 'AEGIS Defense', icon: Shield },
  { value: 'benchmarks', label: 'Benchmarks', icon: BarChart3 },
];

export default function Navbar({ activeTab, setActiveTab, onOpenReport, systemOnline }) {
  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Logo & Title */}
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-gradient-to-br from-destructive/20 to-primary/20 text-lg shadow-[0_0_20px_rgba(0,242,254,0.15)]">
            💀
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="bg-gradient-to-br from-white to-slate-300 bg-clip-text text-lg font-extrabold tracking-tight text-transparent">
                THANATOS
              </h1>
              <Badge className="border-destructive/40 bg-destructive/15 font-mono text-[10px] tracking-wider text-[#ff6b8b] uppercase">
                Research Platform
              </Badge>
              <Badge className="hidden border-primary/30 bg-primary/10 font-mono text-[10px] tracking-wider text-primary uppercase sm:inline-flex">
                Z3 SMT Solver
              </Badge>
            </div>
            <p className="truncate font-mono text-xs text-muted-foreground">
              Temporal Hallucination &amp; Neurosymbolic Attack Engine · VIT Pune | TY CS D-16
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="h-auto w-auto flex-wrap gap-1 bg-secondary/60 p-1">
            {TABS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className={cn(
                  'gap-1.5 px-3 py-1.5 text-xs font-semibold sm:text-sm',
                  'data-active:bg-primary data-active:text-primary-foreground data-active:shadow-[0_0_16px_rgba(0,242,254,0.35)]'
                )}
              >
                <Icon size={14} />
                <span className="hidden sm:inline">{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Actions & Health Status */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-success/25 bg-success/10 px-3 py-1.5">
            <span
              className={cn(
                'size-2 rounded-full',
                systemOnline ? 'bg-success shadow-[0_0_8px_var(--success)] animate-pulse-glow' : 'bg-destructive'
              )}
            />
            <span className="font-mono text-xs font-semibold text-success">
              {systemOnline ? '7 AGENTS LIVE' : 'CONNECTING…'}
            </span>
          </div>

          <Button
            onClick={onOpenReport}
            variant="outline"
            size="sm"
            className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary"
          >
            <FileText size={14} />
            <span className="hidden md:inline">Midsem Audit Report</span>
            <span className="md:hidden">Report</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
