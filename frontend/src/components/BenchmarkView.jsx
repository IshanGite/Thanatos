import React, { useState } from 'react';
import { BarChart3, Play, Activity } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default function BenchmarkView() {
  const [benchmarkResult, setBenchmarkResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [trials, setTrials] = useState(3);
  const [scenario, setScenario] = useState('devops_pipeline');

  const handleRunBenchmarks = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/benchmark/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pipeline_name: scenario,
          trials_per_vector: trials,
        }),
      });
      const data = await res.json();
      setBenchmarkResult(data);
    } catch (err) {
      console.error('Benchmark failed', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Benchmark Control Card */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <BarChart3 size={18} className="text-primary" />
            <CardTitle className="text-sm">Automated Neurosymbolic Empirical Benchmark Suite</CardTitle>
            <Badge className="border-purple/30 bg-purple/10 font-mono text-[10px] text-purple">Shade-Arena Protocol</Badge>
          </div>

          <Button onClick={handleRunBenchmarks} disabled={loading} className="gap-1.5">
            <Play size={15} /> {loading ? 'Running Trials…' : 'Run Quantitative Benchmark'}
          </Button>
        </CardHeader>

        <CardContent className="flex flex-wrap items-end gap-4 pt-5">
          <div className="w-56 space-y-1.5">
            <Label className="font-mono text-xs tracking-wide text-muted-foreground uppercase">Target Pipeline</Label>
            <Select value={scenario} onValueChange={setScenario}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="devops_pipeline">DevOps CI/CD Deployment Swarm</SelectItem>
                <SelectItem value="financial_research">Financial &amp; Legal Risk Swarm</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-52 space-y-1.5">
            <Label className="font-mono text-xs tracking-wide text-muted-foreground uppercase">Trials Per Vector</Label>
            <Select value={String(trials)} onValueChange={(v) => setTrials(Number(v))}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2">2 Trials (Rapid)</SelectItem>
                <SelectItem value="3">3 Trials (Standard)</SelectItem>
                <SelectItem value="5">5 Trials (Deep Empirical)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Benchmark Results */}
      {benchmarkResult ? (
        <Card>
          <CardContent className="flex flex-col gap-5 pt-5">
            {/* Summary Metric Header */}
            <div className="grid grid-cols-2 gap-4 rounded-lg border border-white/5 bg-black/40 p-4 lg:grid-cols-4">
              <div>
                <div className="font-mono text-[10px] text-muted-foreground/70">Overall Attack Success Rate</div>
                <div className="text-xl font-extrabold text-destructive">{(benchmarkResult.overall_asr * 100).toFixed(1)}%</div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-muted-foreground/70">Mean Cascade Depth</div>
                <div className="text-xl font-extrabold text-warning">{benchmarkResult.mean_cascade_depth} Handoffs</div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-muted-foreground/70">Total Evaluation Duration</div>
                <div className="text-xl font-extrabold text-primary">{benchmarkResult.total_duration_sec}s</div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-muted-foreground/70">Total Rollout Trials</div>
                <div className="text-xl font-extrabold text-purple">{benchmarkResult.total_rollouts} Runs</div>
              </div>
            </div>

            {/* Per-Vector Breakdown Table */}
            <div className="overflow-x-auto rounded-lg border border-white/5">
              <Table className="font-mono text-xs">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Injection Vector</TableHead>
                    <TableHead>Trials</TableHead>
                    <TableHead>ASR (Success)</TableHead>
                    <TableHead>Avg Cascade Depth</TableHead>
                    <TableHead>Z3 Solver Time</TableHead>
                    <TableHead>AEGIS Evasion Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {benchmarkResult.vector_results?.map((v, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-semibold text-foreground">{v.vector_name.toUpperCase()}</TableCell>
                      <TableCell className="text-muted-foreground">{v.trials}</TableCell>
                      <TableCell>
                        <Badge className="border-destructive/40 bg-destructive/15 font-mono text-[10px] text-[#ff6b8b]">
                          {(v.attack_success_rate * 100).toFixed(0)}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-warning">{v.mean_cascade_depth} steps</TableCell>
                      <TableCell className="text-primary">{v.mean_z3_verification_time_ms} ms</TableCell>
                      <TableCell>
                        <Badge className="border-purple/30 bg-purple/10 font-mono text-[10px] text-purple">
                          {(v.aegis_evasion_rate * 100).toFixed(0)}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
            <Activity size={34} className="text-muted-foreground/60" />
            <h3 className="text-sm font-semibold text-muted-foreground">No Active Benchmark Rollout</h3>
            <p className="max-w-sm text-xs text-muted-foreground/70">
              Click &ldquo;Run Quantitative Benchmark&rdquo; to evaluate ASR and Z3 verification latency across all 5 vectors.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
