import React, { useMemo } from 'react';
import { AlertCircle, XCircle, AlertTriangle, Clock, RefreshCw, Brain, Zap } from 'lucide-react';

interface ReasoningFailure {
  id: string;
  type: 'logic_error' | 'timeout' | 'validation_failed' | 'tool_error' | 'loop_detected' | 'context_overflow';
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  timestamp: string;
  stepNumber?: number;
  recoveryAttempted?: boolean;
  details?: string;
}

interface ReasoningFailureAlertsProps {
  runId: string;
  steps?: Array<{
    type: string;
    data?: any;
    timestamp?: string;
  }>;
  status: string;
  errorMessage?: string;
  toolCalls?: number;
}

export const ReasoningFailureAlerts: React.FC<ReasoningFailureAlertsProps> = ({
  steps = [],
  status,
  errorMessage,
  toolCalls = 0
}) => {
  const failures = useMemo(() => {
    const detectedFailures: ReasoningFailure[] = [];

    // 1. Check for execution failure
    if (status === 'failed' && errorMessage) {
      detectedFailures.push({
        id: `failure_${Date.now()}`,
        type: 'logic_error',
        severity: 'critical',
        message: 'Agent execution failed',
        timestamp: new Date().toISOString(),
        details: errorMessage
      });
    }

    // 2. Check for loop detection (excessive tool calls)
    if (toolCalls > 15) {
      detectedFailures.push({
        id: `loop_${Date.now()}`,
        type: 'loop_detected',
        severity: toolCalls > 25 ? 'critical' : 'high',
        message: `Infinite loop detected: ${toolCalls} tool calls`,
        timestamp: new Date().toISOString(),
        details: 'Agent may be stuck in a reasoning loop. Consider terminating the run.'
      });
    }

    // 3. Analyze steps for failures
    steps.forEach((step, index) => {
      // Check for failed steps
      if (step.data?.status === 'failed' || step.data?.error) {
        detectedFailures.push({
          id: `step_${index}_${Date.now()}`,
          type: step.type?.includes('validate') ? 'validation_failed' : 'tool_error',
          severity: 'high',
          message: `Step ${index + 1} failed: ${step.type}`,
          timestamp: step.timestamp || new Date().toISOString(),
          stepNumber: index + 1,
          details: step.data?.error || step.data?.message || 'Unknown error',
          recoveryAttempted: step.data?.retry_count > 0
        });
      }

      // Check for timeout indicators
      if (step.data?.timeout || step.data?.duration > 30000) {
        detectedFailures.push({
          id: `timeout_${index}_${Date.now()}`,
          type: 'timeout',
          severity: 'medium',
          message: `Step ${index + 1} exceeded time limit`,
          timestamp: step.timestamp || new Date().toISOString(),
          stepNumber: index + 1,
          details: `Duration: ${step.data?.duration}ms`
        });
      }

      // Check for context overflow
      if (step.data?.tokens > 100000 || step.data?.context_exceeded) {
        detectedFailures.push({
          id: `context_${index}_${Date.now()}`,
          type: 'context_overflow',
          severity: 'high',
          message: 'Context window limit exceeded',
          timestamp: step.timestamp || new Date().toISOString(),
          stepNumber: index + 1,
          details: `Token count: ${step.data?.tokens?.toLocaleString()}`
        });
      }
    });

    // 4. Check for reasoning patterns
    const thinkSteps = steps.filter(s => s.type?.includes('think') || s.type?.includes('reason'));
    if (thinkSteps.length === 0 && steps.length > 0 && status === 'failed') {
      detectedFailures.push({
        id: `no_reasoning_${Date.now()}`,
        type: 'logic_error',
        severity: 'critical',
        message: 'No reasoning steps detected before failure',
        timestamp: new Date().toISOString(),
        details: 'Agent failed without attempting reasoning steps'
      });
    }

    return detectedFailures.sort((a, b) => {
      // Sort by severity, then by timestamp
      const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });
  }, [steps, status, errorMessage, toolCalls]);

  const getFailureIcon = (type: string) => {
    switch (type) {
      case 'logic_error':
        return Brain;
      case 'timeout':
        return Clock;
      case 'validation_failed':
        return AlertTriangle;
      case 'tool_error':
        return Zap;
      case 'loop_detected':
        return RefreshCw;
      case 'context_overflow':
        return AlertCircle;
      default:
        return XCircle;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'border-red-500/40 bg-red-500/10 text-red-400';
      case 'high':
        return 'border-orange-500/40 bg-orange-500/10 text-orange-400';
      case 'medium':
        return 'border-amber-500/40 bg-amber-500/10 text-amber-400';
      case 'low':
        return 'border-yellow-500/40 bg-yellow-500/10 text-yellow-400';
      default:
        return 'border-gray-500/40 bg-gray-500/10 text-gray-400';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'logic_error':
        return 'Logic Error';
      case 'timeout':
        return 'Timeout';
      case 'validation_failed':
        return 'Validation Failed';
      case 'tool_error':
        return 'Tool Error';
      case 'loop_detected':
        return 'Infinite Loop';
      case 'context_overflow':
        return 'Context Overflow';
      default:
        return 'Unknown Error';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);

    if (diffSecs < 60) return `${diffSecs}s ago`;
    if (diffMins < 60) return `${diffMins}m ago`;
    return date.toLocaleTimeString();
  };

  const criticalCount = failures.filter(f => f.severity === 'critical').length;
  const highCount = failures.filter(f => f.severity === 'high').length;

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-400" />
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Reasoning Failure Alerts
          </h3>
        </div>

        {/* Alert Count Badge */}
        {failures.length > 0 && (
          <div className="px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400">
            <span className="text-xs font-semibold">
              {failures.length} ALERT{failures.length !== 1 ? 'S' : ''}
            </span>
          </div>
        )}
      </div>

      {/* No Failures */}
      {failures.length === 0 && (
        <div className="text-center py-8">
          <div className="w-16 h-16 rounded-full bg-green-500/10 border border-green-500/30 flex items-center justify-center mx-auto mb-3">
            <Brain className="w-8 h-8 text-green-400" />
          </div>
          <p className="text-[var(--color-text-secondary)] font-medium">
            No reasoning failures detected
          </p>
          <p className="text-sm text-[var(--color-text-tertiary)] mt-1">
            All reasoning steps completed successfully
          </p>
        </div>
      )}

      {/* Severity Summary */}
      {failures.length > 0 && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div className="card-glass p-3 text-center">
              <p className="text-2xl font-bold text-red-400">{criticalCount}</p>
              <p className="text-xs text-[var(--color-text-tertiary)] mt-1">Critical</p>
            </div>
            <div className="card-glass p-3 text-center">
              <p className="text-2xl font-bold text-orange-400">{highCount}</p>
              <p className="text-xs text-[var(--color-text-tertiary)] mt-1">High</p>
            </div>
            <div className="card-glass p-3 text-center">
              <p className="text-2xl font-bold text-amber-400">
                {failures.filter(f => f.severity === 'medium').length}
              </p>
              <p className="text-xs text-[var(--color-text-tertiary)] mt-1">Medium</p>
            </div>
            <div className="card-glass p-3 text-center">
              <p className="text-2xl font-bold text-yellow-400">
                {failures.filter(f => f.severity === 'low').length}
              </p>
              <p className="text-xs text-[var(--color-text-tertiary)] mt-1">Low</p>
            </div>
          </div>

          {/* Failure List */}
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {failures.map((failure) => {
              const Icon = getFailureIcon(failure.type);

              return (
                <div
                  key={failure.id}
                  className={`
                    p-4 rounded-xl border transition-all duration-300
                    hover:scale-[1.01]
                    ${getSeverityColor(failure.severity)}
                  `}
                >
                  <div className="flex items-start gap-3">
                    <Icon className="w-5 h-5 flex-shrink-0 mt-0.5" />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-[var(--color-text-primary)] text-sm">
                              {getTypeLabel(failure.type)}
                            </span>
                            <span className="px-2 py-0.5 rounded text-xs font-bold uppercase opacity-80">
                              {failure.severity}
                            </span>
                          </div>
                          <p className="text-sm text-[var(--color-text-secondary)]">
                            {failure.message}
                          </p>
                        </div>

                        <span className="text-xs text-[var(--color-text-tertiary)] whitespace-nowrap">
                          {formatTimestamp(failure.timestamp)}
                        </span>
                      </div>

                      {failure.details && (
                        <div className="mt-2 p-2 rounded bg-black/20 border border-white/5">
                          <p className="text-xs text-[var(--color-text-tertiary)] font-mono">
                            {failure.details}
                          </p>
                        </div>
                      )}

                      <div className="flex items-center gap-4 mt-3 text-xs text-[var(--color-text-tertiary)]">
                        {failure.stepNumber && (
                          <span>Step #{failure.stepNumber}</span>
                        )}
                        {failure.recoveryAttempted && (
                          <div className="flex items-center gap-1">
                            <RefreshCw className="w-3 h-3" />
                            <span>Recovery Attempted</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
