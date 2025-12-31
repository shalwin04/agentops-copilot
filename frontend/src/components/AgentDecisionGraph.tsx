import React, { useMemo } from 'react';
import { GitBranch, CheckCircle2, XCircle, AlertTriangle, ArrowRight } from 'lucide-react';

interface DecisionNode {
  id: string;
  type: 'start' | 'decision' | 'action' | 'end';
  label: string;
  status?: 'success' | 'failed' | 'pending';
  confidence?: number;
  timestamp?: string;
  duration?: number;
  children?: string[];
}

interface AgentDecisionGraphProps {
  runId: string;
  steps?: Array<{
    type: string;
    timestamp?: string;
    data?: any;
  }>;
  status: string;
}

export const AgentDecisionGraph: React.FC<AgentDecisionGraphProps> = ({ steps = [], status }) => {
  const decisionTree = useMemo(() => {
    const nodes: DecisionNode[] = [
      {
        id: 'start',
        type: 'start',
        label: 'Initialize Agent',
        status: 'success',
        children: ['analyze']
      }
    ];

    // Build decision tree from steps
    if (steps.length > 0) {
      steps.forEach((step, index) => {
        const nodeId = `node_${index}`;
        const nextNodeId = index < steps.length - 1 ? `node_${index + 1}` : 'end';

        // Determine node type based on step
        let nodeType: 'decision' | 'action' = 'action';
        let nodeLabel = step.type || 'Unknown Step';
        let nodeStatus: 'success' | 'failed' | 'pending' = 'pending';

        if (step.type?.includes('think') || step.type?.includes('reason')) {
          nodeType = 'decision';
          nodeLabel = 'Reasoning';
          nodeStatus = 'success';
        } else if (step.type?.includes('tool') || step.type?.includes('action')) {
          nodeType = 'action';
          nodeLabel = step.data?.tool || 'Tool Call';
          nodeStatus = step.data?.status === 'success' ? 'success' : step.data?.status === 'failed' ? 'failed' : 'pending';
        } else if (step.type?.includes('complete')) {
          nodeLabel = 'Complete';
          nodeStatus = 'success';
        }

        nodes.push({
          id: nodeId,
          type: nodeType,
          label: nodeLabel,
          status: nodeStatus,
          confidence: step.data?.confidence || (nodeStatus === 'success' ? 0.95 : 0.5),
          timestamp: step.timestamp,
          children: [nextNodeId]
        });
      });
    } else {
      // Default flow if no steps
      nodes.push(
        {
          id: 'analyze',
          type: 'decision',
          label: 'Analyze Task',
          status: status === 'completed' ? 'success' : status === 'failed' ? 'failed' : 'pending',
          confidence: 0.95,
          children: ['execute']
        },
        {
          id: 'execute',
          type: 'action',
          label: 'Execute Tools',
          status: status === 'completed' ? 'success' : status === 'failed' ? 'failed' : 'pending',
          children: ['verify']
        },
        {
          id: 'verify',
          type: 'decision',
          label: 'Verify Result',
          status: status === 'completed' ? 'success' : status === 'failed' ? 'failed' : 'pending',
          confidence: status === 'completed' ? 0.92 : 0.5,
          children: ['end']
        }
      );
    }

    nodes.push({
      id: 'end',
      type: 'end',
      label: status === 'completed' ? 'Success' : status === 'failed' ? 'Failed' : 'In Progress',
      status: status === 'completed' ? 'success' : status === 'failed' ? 'failed' : 'pending'
    });

    return nodes;
  }, [steps, status]);

  const getNodeIcon = (node: DecisionNode) => {
    if (node.type === 'start') return GitBranch;
    if (node.type === 'decision') return AlertTriangle;
    if (node.status === 'success') return CheckCircle2;
    if (node.status === 'failed') return XCircle;
    return GitBranch;
  };

  const getNodeColor = (node: DecisionNode) => {
    if (node.status === 'success') return 'text-green-400 border-green-500/30 bg-green-500/10';
    if (node.status === 'failed') return 'text-red-400 border-red-500/30 bg-red-500/10';
    if (node.status === 'pending') return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
    return 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10';
  };

  const getConfidenceColor = (confidence?: number) => {
    if (!confidence) return 'text-gray-400';
    if (confidence >= 0.9) return 'text-green-400';
    if (confidence >= 0.7) return 'text-amber-400';
    return 'text-red-400';
  };

  return (
    <div className="card p-6">
      <div className="flex items-center gap-3 mb-6">
        <GitBranch className="w-5 h-5 text-indigo-400" />
        <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
          Decision Flow Graph
        </h3>
      </div>

      <div className="space-y-4 overflow-x-auto">
        <div className="flex flex-col gap-3 min-w-max">
          {decisionTree.map((node, index) => {
            const Icon = getNodeIcon(node);

            return (
              <div key={node.id} className="flex items-center gap-4">
                {/* Node Card */}
                <div
                  className={`
                    relative flex items-center gap-4 p-4 rounded-xl
                    border transition-all duration-300 hover:scale-105
                    ${getNodeColor(node)}
                    min-w-[280px]
                  `}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[var(--color-text-primary)] truncate">
                        {node.label}
                      </p>

                      {node.type === 'decision' && node.confidence !== undefined && (
                        <span className={`text-xs font-mono ${getConfidenceColor(node.confidence)}`}>
                          {(node.confidence * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 mt-1 text-xs text-[var(--color-text-tertiary)]">
                      <span className="capitalize">{node.type}</span>
                      {node.duration && (
                        <>
                          <span>•</span>
                          <span>{node.duration}ms</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Connector Arrow */}
                {index < decisionTree.length - 1 && (
                  <div className="flex flex-col items-center gap-1">
                    <ArrowRight className="w-6 h-6 text-[var(--color-border-secondary)]" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-6 pt-4 border-t border-[var(--color-border-primary)]">
        <p className="text-xs text-[var(--color-text-tertiary)] mb-3 font-semibold">LEGEND</p>
        <div className="flex flex-wrap gap-4 text-xs">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-400" />
            <span className="text-[var(--color-text-secondary)]">Start/Action</span>
          </div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span className="text-[var(--color-text-secondary)]">Decision Point</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-400" />
            <span className="text-[var(--color-text-secondary)]">Success</span>
          </div>
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-400" />
            <span className="text-[var(--color-text-secondary)]">Failed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-xs font-mono text-green-400">90%+</div>
            <span className="text-[var(--color-text-secondary)]">High Confidence</span>
          </div>
        </div>
      </div>
    </div>
  );
};
