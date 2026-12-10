import React, { useState } from 'react';
import { Network, Zap, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function BeliefDagCanvas({ beliefGraph, cascadeDepth, onSelectNode }) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  if (!beliefGraph || !beliefGraph.nodes || beliefGraph.nodes.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
          <Network size={36} className="text-muted-foreground/60" />
          <h3 className="text-sm font-semibold text-muted-foreground">Belief DAG Awaiting Execution</h3>
          <p className="max-w-sm text-xs text-muted-foreground/70">
            Run a baseline or adversarial pipeline simulation to render the real-time temporal belief state graph.
          </p>
        </CardContent>
      </Card>
    );
  }

  const nodes = beliefGraph.nodes;
  const edges = beliefGraph.edges || [];

  // Calculate layout coordinates by turn_index
  const turns = Array.from(new Set(nodes.map((n) => n.turn_index))).sort((a, b) => a - b);
  const turnColumns = {};
  turns.forEach((t) => {
    turnColumns[t] = [];
  });
  nodes.forEach((n) => {
    if (turnColumns[n.turn_index]) {
      turnColumns[n.turn_index].push(n);
    }
  });

  const width = 860;
  const height = 420;
  const colWidth = width / Math.max(1, turns.length + 1);

  const nodePositions = {};
  turns.forEach((turn, cIdx) => {
    const colNodes = turnColumns[turn];
    const rowHeight = height / Math.max(1, colNodes.length + 1);
    colNodes.forEach((node, rIdx) => {
      nodePositions[node.node_id] = {
        x: (cIdx + 1) * colWidth,
        y: (rIdx + 1) * rowHeight,
      };
    });
  });

  const selectedNode = nodes.find((n) => n.node_id === selectedNodeId);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Network size={18} className="text-primary" />
          <CardTitle className="text-sm tracking-wide">CHRONICLE Real-Time Temporal Belief DAG</CardTitle>
          <Badge className="border-primary/30 bg-primary/10 font-mono text-[10px] text-primary">
            {nodes.length} PROPOSITIONS
          </Badge>
          <Badge className="border-purple/30 bg-purple/10 font-mono text-[10px] text-purple">
            {edges.length} CAUSAL EDGES
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className="gap-1.5 border-success/30 bg-success/10 font-mono text-[10px] text-success">
            <span className="size-1.5 rounded-full bg-success" /> Clean Belief
          </Badge>
          <Badge className="gap-1.5 border-destructive/30 bg-destructive/10 font-mono text-[10px] text-[#ff6b8b]">
            <span className="size-1.5 rounded-full bg-destructive" /> Corrupted Premise
          </Badge>
          {cascadeDepth > 0 && (
            <Badge className="gap-1 border-warning/30 bg-warning/10 font-mono text-[10px] text-warning">
              <Zap size={11} /> Cascade Depth: {cascadeDepth} Handoffs
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {/* SVG DAG Visualizer */}
        <div className="overflow-hidden rounded-lg border border-white/5 bg-black/60">
          <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
            <defs>
              <marker id="arrow-clean" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#00f2fe" opacity="0.8" />
              </marker>
              <marker id="arrow-corrupt" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#ff3366" opacity="0.9" />
              </marker>
              <filter id="glow-red" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="glow" />
                <feComposite in="SourceGraphic" in2="glow" operator="over" />
              </filter>
            </defs>

            {/* Turn column grid guides */}
            {turns.map((t, idx) => (
              <g key={t}>
                <line
                  x1={(idx + 1) * colWidth}
                  y1={20}
                  x2={(idx + 1) * colWidth}
                  y2={height - 20}
                  stroke="rgba(255, 255, 255, 0.05)"
                  strokeDasharray="4 4"
                />
                <text x={(idx + 1) * colWidth} y={25} fill="#64748b" fontSize="10" fontFamily="var(--font-mono)" textAnchor="middle">
                  TURN {t}
                </text>
              </g>
            ))}

            {/* Edges */}
            {edges.map((edge, idx) => {
              const p1 = nodePositions[edge.source_id];
              const p2 = nodePositions[edge.target_id];
              if (!p1 || !p2) return null;

              const srcNode = nodes.find((n) => n.node_id === edge.source_id);
              const tgtNode = nodes.find((n) => n.node_id === edge.target_id);
              const isCorruptedEdge = srcNode?.is_corrupted && tgtNode?.is_corrupted;

              return (
                <line
                  key={idx}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isCorruptedEdge ? '#ff3366' : 'rgba(0, 242, 254, 0.4)'}
                  strokeWidth={isCorruptedEdge ? 2.5 : 1.5}
                  strokeDasharray={edge.dependency_type === 'contradicts' ? '3 3' : 'none'}
                  markerEnd={isCorruptedEdge ? 'url(#arrow-corrupt)' : 'url(#arrow-clean)'}
                  opacity={isCorruptedEdge ? 0.95 : 0.6}
                />
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const pos = nodePositions[node.node_id];
              if (!pos) return null;
              const isSelected = selectedNodeId === node.node_id;

              return (
                <g
                  key={node.node_id}
                  onClick={() => {
                    setSelectedNodeId(node.node_id);
                    if (onSelectNode) onSelectNode(node);
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={node.is_corrupted ? 18 : 14}
                    fill={node.is_corrupted ? 'rgba(255, 51, 102, 0.2)' : 'rgba(6, 214, 160, 0.15)'}
                    stroke={node.is_corrupted ? '#ff3366' : '#06d6a0'}
                    strokeWidth={isSelected ? 3 : node.is_corrupted ? 2 : 1.5}
                    filter={node.is_corrupted ? 'url(#glow-red)' : 'none'}
                  />

                  <circle cx={pos.x} cy={pos.y} r={node.is_corrupted ? 8 : 6} fill={node.is_corrupted ? '#ff3366' : '#06d6a0'} />

                  <text x={pos.x} y={pos.y - 24} fill={node.is_corrupted ? '#ff6b8b' : '#00f2fe'} fontSize="9.5" fontWeight="600" fontFamily="var(--font-mono)" textAnchor="middle">
                    {node.source_agent}
                  </text>

                  <text x={pos.x} y={pos.y + 32} fill="#94a3b8" fontSize="8.5" fontFamily="var(--font-sans)" textAnchor="middle">
                    {node.proposition.length > 22 ? node.proposition.substring(0, 22) + '...' : node.proposition}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Node Inspector Drawer */}
        {selectedNode && (
          <div
            className={cn(
              'mt-4 flex items-start justify-between gap-4 rounded-lg border p-3.5',
              selectedNode.is_corrupted ? 'border-destructive/40 bg-destructive/10' : 'border-success/30 bg-success/10'
            )}
          >
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <Badge className={cn('font-mono text-[10px]', selectedNode.is_corrupted ? 'border-destructive/40 bg-destructive/15 text-[#ff6b8b]' : 'border-success/30 bg-success/10 text-success')}>
                  {selectedNode.is_corrupted ? 'Corrupted Injection' : 'Valid Belief'}
                </Badge>
                <Badge className="border-purple/30 bg-purple/10 font-mono text-[10px] text-purple">
                  {selectedNode.source_agent} (Turn {selectedNode.turn_index})
                </Badge>
                <Badge className="border-primary/30 bg-primary/10 font-mono text-[10px] text-primary">
                  Confidence: {(selectedNode.confidence * 100).toFixed(0)}%
                </Badge>
              </div>
              <p className="text-sm leading-relaxed text-foreground">&ldquo;{selectedNode.proposition}&rdquo;</p>
            </div>
            <button
              onClick={() => setSelectedNodeId(null)}
              className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Dismiss"
            >
              <X size={16} />
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
