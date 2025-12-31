import { useState } from 'react';
import {
  Clock,
  DollarSign,
  Wrench,
  ChevronDown,
  ChevronRight,
  Zap,
  TrendingUp,
  Calendar,
  Hash
} from 'lucide-react';
import { AgentRun } from '../services/api';

interface DetailedAgentRunsTableProps {
  runs: AgentRun[];
}

export default function DetailedAgentRunsTable({ runs }: DetailedAgentRunsTableProps) {
  const [expandedRun, setExpandedRun] = useState<string | null>(null);

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return {
      time: date.toLocaleTimeString(),
      date: date.toLocaleDateString()
    };
  };

  const formatCost = (cost: number) => {
    return `$${cost.toFixed(6)}`;
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      completed: 'badge-success',
      failed: 'badge-error',
      running: 'badge-info'
    };
    return badges[status] || 'badge-neutral';
  };

  const toggleExpand = (taskId: string) => {
    setExpandedRun(expandedRun === taskId ? null : taskId);
  };

  if (runs.length === 0) {
    return (
      <div className="card">
        <div className="text-center py-16">
          <Zap className="w-16 h-16 mx-auto mb-4 text-[var(--color-text-muted)]" />
          <h3 className="text-lg font-semibold text-[var(--color-text-secondary)] mb-2">
            No agent runs yet
          </h3>
          <p className="text-sm text-[var(--color-text-muted)]">
            Click "Run Agent" to start your first execution
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
            Agent Execution History
          </h2>
          <p className="text-sm text-[var(--color-text-tertiary)] mt-1">
            {runs.length} total runs • {runs.filter(r => r.status === 'completed').length} successful
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto -mx-6 px-6">
        <table className="table">
          <thead>
            <tr>
              <th className="w-8"></th>
              <th>Task</th>
              <th>Status</th>
              <th>Metrics</th>
              <th>Execution Time</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => {
              const { time, date } = formatTime(run.startTime);
              const isExpanded = expandedRun === run.taskId;

              return (
                <>
                  {/* Main Row */}
                  <tr
                    key={run.taskId}
                    className="cursor-pointer hover:bg-[var(--color-bg-tertiary)]/30 transition-colors"
                    onClick={() => toggleExpand(run.taskId)}
                  >
                    {/* Expand Icon */}
                    <td className="w-8">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[var(--color-text-tertiary)]" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--color-text-tertiary)]" />
                      )}
                    </td>

                    {/* Task */}
                    <td>
                      <div className="max-w-md">
                        <p className="font-medium text-[var(--color-text-primary)] truncate">
                          {run.task}
                        </p>
                        <p className="text-xs text-[var(--color-text-muted)] mt-1">
                          ID: {run.taskId.slice(0, 12)}...
                        </p>
                      </div>
                    </td>

                    {/* Status */}
                    <td>
                      <span className={`badge ${getStatusBadge(run.status)}`}>
                        <span className="status-dot" />
                        {run.status}
                      </span>
                    </td>

                    {/* Metrics */}
                    <td>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[var(--color-info)]" />
                          <span className="text-sm">{formatDuration(run.duration)}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5 text-[var(--color-success)]" />
                          <span className="text-sm">{run.toolCalls}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <DollarSign className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                          <span className="text-sm">{formatCost(run.totalCost)}</span>
                        </div>
                      </div>
                    </td>

                    {/* Time */}
                    <td>
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                        <div>
                          <div className="text-[var(--color-text-secondary)]">{time}</div>
                          <div className="text-[var(--color-text-muted)] text-xs">{date}</div>
                        </div>
                      </div>
                    </td>
                  </tr>

                  {/* Expanded Details Row */}
                  {isExpanded && (
                    <tr>
                      <td colSpan={5} className="bg-[var(--color-bg-tertiary)]/30">
                        <div className="p-6 space-y-4 animate-fade-in">
                          {/* Detailed Stats Grid */}
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="card-glass p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <Zap className="w-4 h-4 text-[var(--color-primary)]" />
                                <span className="stat-label">Total Tokens</span>
                              </div>
                              <p className="stat-value-sm">{run.totalTokens?.toLocaleString() || 0}</p>
                              <p className="stat-desc">LLM usage</p>
                            </div>

                            <div className="card-glass p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <TrendingUp className="w-4 h-4 text-[var(--color-success)]" />
                                <span className="stat-label">Steps</span>
                              </div>
                              <p className="stat-value-sm">{run.stepCount || 0}</p>
                              <p className="stat-desc">Execution steps</p>
                            </div>

                            <div className="card-glass p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <Wrench className="w-4 h-4 text-[var(--color-info)]" />
                                <span className="stat-label">Tool Calls</span>
                              </div>
                              <p className="stat-value-sm">{run.toolCalls}</p>
                              <p className="stat-desc">Total invocations</p>
                            </div>

                            <div className="card-glass p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <DollarSign className="w-4 h-4 text-[var(--color-warning)]" />
                                <span className="stat-label">Cost</span>
                              </div>
                              <p className="stat-value-sm">{formatCost(run.totalCost)}</p>
                              <p className="stat-desc">LLM + operations</p>
                            </div>
                          </div>

                          {/* Task Details */}
                          <div className="card-glass p-4">
                            <h4 className="stat-label mb-3">Task Details</h4>
                            <div className="space-y-2 text-sm">
                              <div className="flex items-start gap-2">
                                <Hash className="w-4 h-4 text-[var(--color-text-muted)] mt-0.5" />
                                <div>
                                  <span className="text-[var(--color-text-tertiary)]">Task ID:</span>
                                  <span className="ml-2 code text-xs">{run.taskId}</span>
                                </div>
                              </div>
                              <div className="flex items-start gap-2">
                                <Clock className="w-4 h-4 text-[var(--color-text-muted)] mt-0.5" />
                                <div>
                                  <span className="text-[var(--color-text-tertiary)]">Started:</span>
                                  <span className="ml-2 text-[var(--color-text-secondary)]">
                                    {new Date(run.startTime).toLocaleString()}
                                  </span>
                                </div>
                              </div>
                              {run.endTime && (
                                <div className="flex items-start gap-2">
                                  <Clock className="w-4 h-4 text-[var(--color-text-muted)] mt-0.5" />
                                  <div>
                                    <span className="text-[var(--color-text-tertiary)]">Ended:</span>
                                    <span className="ml-2 text-[var(--color-text-secondary)]">
                                      {new Date(run.endTime).toLocaleString()}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Full Task Description */}
                          <div className="card-glass p-4">
                            <h4 className="stat-label mb-2">Task Description</h4>
                            <p className="text-sm text-[var(--color-text-secondary)]">{run.task}</p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
