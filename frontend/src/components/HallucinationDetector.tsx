import React, { useMemo } from 'react';
import { AlertTriangle, Shield, Brain, AlertCircle } from 'lucide-react';

interface HallucinationIndicator {
  type: 'low_confidence' | 'inconsistent' | 'repetitive' | 'unsupported';
  severity: 'low' | 'medium' | 'high';
  message: string;
  affectedStep?: number;
  confidence?: number;
}

interface HallucinationDetectorProps {
  runId: string;
  steps?: Array<{
    type: string;
    data?: any;
    timestamp?: string;
  }>;
  confidence?: number;
  toolCalls?: number;
}

export const HallucinationDetector: React.FC<HallucinationDetectorProps> = ({
  steps = [],
  confidence,
  toolCalls = 0
}) => {
  const indicators = useMemo(() => {
    const detectedIssues: HallucinationIndicator[] = [];

    // 1. Check overall confidence
    if (confidence !== undefined && confidence < 0.7) {
      detectedIssues.push({
        type: 'low_confidence',
        severity: confidence < 0.5 ? 'high' : 'medium',
        message: `Low confidence score: ${(confidence * 100).toFixed(1)}%`,
        confidence
      });
    }

    // 2. Check for repetitive tool calls (potential loop = hallucination)
    if (toolCalls > 10) {
      detectedIssues.push({
        type: 'repetitive',
        severity: toolCalls > 20 ? 'high' : 'medium',
        message: `High tool call count (${toolCalls}) - possible reasoning loop`
      });
    }

    // 3. Check for inconsistent reasoning patterns
    const thinkSteps = steps.filter(s => s.type?.includes('think') || s.type?.includes('reason'));
    if (thinkSteps.length > 5) {
      detectedIssues.push({
        type: 'inconsistent',
        severity: 'low',
        message: 'Multiple reasoning iterations detected - verify consistency'
      });
    }

    // 4. Check for steps with low confidence data
    steps.forEach((step, index) => {
      const stepConfidence = step.data?.confidence || step.data?.score;
      if (stepConfidence !== undefined && stepConfidence < 0.6) {
        detectedIssues.push({
          type: 'low_confidence',
          severity: stepConfidence < 0.4 ? 'high' : 'medium',
          message: `Step ${index + 1} has low confidence (${(stepConfidence * 100).toFixed(0)}%)`,
          affectedStep: index + 1,
          confidence: stepConfidence
        });
      }
    });

    // 5. Check for unsupported claims (failed validations)
    const failedValidations = steps.filter(s =>
      s.type?.includes('validate') && s.data?.status === 'failed'
    );
    if (failedValidations.length > 0) {
      detectedIssues.push({
        type: 'unsupported',
        severity: 'high',
        message: `${failedValidations.length} validation check(s) failed`,
        affectedStep: failedValidations.length
      });
    }

    return detectedIssues;
  }, [steps, confidence, toolCalls]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'border-red-500/30 bg-red-500/10 text-red-400';
      case 'medium':
        return 'border-amber-500/30 bg-amber-500/10 text-amber-400';
      case 'low':
        return 'border-blue-500/30 bg-blue-500/10 text-blue-400';
      default:
        return 'border-gray-500/30 bg-gray-500/10 text-gray-400';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high':
        return AlertTriangle;
      case 'medium':
        return AlertCircle;
      case 'low':
        return Brain;
      default:
        return Shield;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'low_confidence':
        return 'Low Confidence';
      case 'inconsistent':
        return 'Inconsistent Reasoning';
      case 'repetitive':
        return 'Repetitive Pattern';
      case 'unsupported':
        return 'Unsupported Claims';
      default:
        return 'Unknown Issue';
    }
  };

  const overallHealth = useMemo(() => {
    if (indicators.length === 0) return 'healthy';
    const highSeverity = indicators.filter(i => i.severity === 'high').length;
    const mediumSeverity = indicators.filter(i => i.severity === 'medium').length;

    if (highSeverity > 0) return 'critical';
    if (mediumSeverity > 1) return 'warning';
    return 'caution';
  }, [indicators]);

  const getHealthColor = () => {
    switch (overallHealth) {
      case 'healthy':
        return 'text-green-400 border-green-500/30 bg-green-500/10';
      case 'caution':
        return 'text-blue-400 border-blue-500/30 bg-blue-500/10';
      case 'warning':
        return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
      case 'critical':
        return 'text-red-400 border-red-500/30 bg-red-500/10';
      default:
        return 'text-gray-400 border-gray-500/30 bg-gray-500/10';
    }
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-indigo-400" />
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Hallucination Detection
          </h3>
        </div>

        {/* Health Badge */}
        <div className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 ${getHealthColor()}`}>
          {overallHealth === 'healthy' && <Shield className="w-4 h-4" />}
          {overallHealth === 'critical' && <AlertTriangle className="w-4 h-4" />}
          {overallHealth === 'warning' && <AlertCircle className="w-4 h-4" />}
          {overallHealth === 'caution' && <Brain className="w-4 h-4" />}
          <span className="text-xs font-semibold uppercase">{overallHealth}</span>
        </div>
      </div>

      {/* No Issues */}
      {indicators.length === 0 && (
        <div className="text-center py-8">
          <Shield className="w-12 h-12 text-green-400 mx-auto mb-3" />
          <p className="text-[var(--color-text-secondary)] font-medium">
            No hallucination indicators detected
          </p>
          <p className="text-sm text-[var(--color-text-tertiary)] mt-1">
            Agent responses appear reliable and well-grounded
          </p>
        </div>
      )}

      {/* Detected Issues */}
      {indicators.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-[var(--color-text-tertiary)]">
              {indicators.length} potential issue{indicators.length !== 1 ? 's' : ''} detected
            </p>
          </div>

          {indicators.map((indicator, index) => {
            const Icon = getSeverityIcon(indicator.severity);

            return (
              <div
                key={index}
                className={`
                  p-4 rounded-xl border transition-all duration-300
                  hover:scale-[1.02]
                  ${getSeverityColor(indicator.severity)}
                `}
              >
                <div className="flex items-start gap-3">
                  <Icon className="w-5 h-5 flex-shrink-0 mt-0.5" />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-semibold text-[var(--color-text-primary)] text-sm">
                        {getTypeLabel(indicator.type)}
                      </p>
                      <span className="text-xs font-mono uppercase opacity-70">
                        {indicator.severity}
                      </span>
                    </div>

                    <p className="text-sm text-[var(--color-text-secondary)] mb-2">
                      {indicator.message}
                    </p>

                    {indicator.affectedStep && (
                      <div className="text-xs text-[var(--color-text-tertiary)]">
                        Affected Step: #{indicator.affectedStep}
                      </div>
                    )}

                    {indicator.confidence !== undefined && (
                      <div className="mt-2">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-[var(--color-text-tertiary)]">Confidence</span>
                          <span className="font-mono">
                            {(indicator.confidence * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="progress-bar">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${indicator.confidence * 100}%`,
                              background: indicator.confidence > 0.7
                                ? 'linear-gradient(90deg, #10b981, #059669)'
                                : indicator.confidence > 0.5
                                ? 'linear-gradient(90deg, #f59e0b, #d97706)'
                                : 'linear-gradient(90deg, #ef4444, #dc2626)'
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Metrics Summary */}
      <div className="mt-6 pt-4 border-t border-[var(--color-border-primary)]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">OVERALL CONFIDENCE</p>
            <p className="text-lg font-bold text-[var(--color-text-primary)]">
              {confidence !== undefined ? `${(confidence * 100).toFixed(0)}%` : 'N/A'}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">TOOL CALLS</p>
            <p className="text-lg font-bold text-[var(--color-text-primary)]">
              {toolCalls}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">TOTAL CHECKS</p>
            <p className="text-lg font-bold text-[var(--color-text-primary)]">
              {indicators.length}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">CRITICAL</p>
            <p className="text-lg font-bold text-red-400">
              {indicators.filter(i => i.severity === 'high').length}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
