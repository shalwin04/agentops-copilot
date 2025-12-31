/**
 * OpenTelemetry Configuration for Agent-Specific Spans
 */

import { trace, context, SpanStatusCode, Span } from '@opentelemetry/api';
import tracer from '../tracer.js';

/**
 * Get OpenTelemetry tracer for agent operations
 */
export function getAgentTracer() {
  return trace.getTracer('agentops-copilot', '1.0.0');
}

/**
 * Agent Span Types
 */
export enum AgentSpanType {
  TASK = 'agent.task',
  INITIALIZE = 'agent.initialize',
  THINK = 'agent.think',
  TOOL_CALL = 'agent.tool_call',
  DECISION = 'agent.decision',
  RETRY = 'agent.retry',
  COMPLETE = 'agent.complete',
  FAIL = 'agent.fail'
}

/**
 * Create a custom agent span with automatic instrumentation
 */
export async function traceAgentOperation<T>(
  spanType: AgentSpanType,
  attributes: Record<string, any>,
  operation: (span: Span) => Promise<T>
): Promise<T> {
  const otelTracer = getAgentTracer();

  return otelTracer.startActiveSpan(spanType, async (span) => {
    try {
      // Set base attributes
      span.setAttributes({
        'agent.operation': spanType,
        'service.name': 'agentops-copilot',
        ...attributes
      });

      // Execute operation
      const result = await operation(span);

      // Mark as successful
      span.setStatus({ code: SpanStatusCode.OK });

      return result;
    } catch (error: any) {
      // Record error
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error.message
      });

      span.recordException(error);

      throw error;
    } finally {
      span.end();
    }
  });
}

/**
 * Agent Metrics using Datadog StatsD
 */
export class AgentMetrics {
  /**
   * Record token usage
   */
  static recordTokenUsage(tokens: number, modelName: string, taskId: string) {
    tracer.dogstatsd.increment('agent.tokens.total', tokens, [
      `service:agentops-copilot`,
      `model:${modelName}`,
      `task_id:${taskId}`
    ]);
  }

  /**
   * Record cost
   */
  static recordCost(cost: number, taskId: string) {
    tracer.dogstatsd.gauge('agent.cost.total', cost, [
      `service:agentops-copilot`,
      `task_id:${taskId}`
    ]);

    tracer.dogstatsd.increment('agent.cost.cumulative', cost, [
      `service:agentops-copilot`
    ]);
  }

  /**
   * Record tool call
   */
  static recordToolCall(toolName: string, success: boolean, duration: number, taskId: string) {
    tracer.dogstatsd.increment('agent.tool.calls', 1, [
      `service:agentops-copilot`,
      `tool:${toolName}`,
      `success:${success}`,
      `task_id:${taskId}`
    ]);

    tracer.dogstatsd.histogram('agent.tool.duration', duration, [
      `service:agentops-copilot`,
      `tool:${toolName}`,
      `task_id:${taskId}`
    ]);
  }

  /**
   * Record agent loop detection
   */
  static recordLoopDetection(toolName: string, count: number, taskId: string) {
    // Note: dd-trace doesn't support events, so we use increment with special tag
    tracer.dogstatsd.increment('agent.loop.detected', 1, [
      `service:agentops-copilot`,
      `tool:${toolName}`,
      `task_id:${taskId}`,
      `count:${count}`,
      `alert_type:error`
    ]);
  }

  /**
   * Record agent task duration
   */
  static recordTaskDuration(duration: number, status: string, taskId: string) {
    tracer.dogstatsd.histogram('agent.task.duration', duration, [
      `service:agentops-copilot`,
      `status:${status}`,
      `task_id:${taskId}`
    ]);
  }

  /**
   * Record agent retry
   */
  static recordRetry(reason: string, retryCount: number, taskId: string) {
    tracer.dogstatsd.increment('agent.retries.count', 1, [
      `service:agentops-copilot`,
      `reason:${reason}`,
      `task_id:${taskId}`
    ]);

    tracer.dogstatsd.gauge('agent.retries.current', retryCount, [
      `service:agentops-copilot`,
      `task_id:${taskId}`
    ]);
  }

  /**
   * Record decision confidence
   */
  static recordDecisionConfidence(confidence: number, decision: string, taskId: string) {
    tracer.dogstatsd.gauge('agent.decision.confidence', confidence, [
      `service:agentops-copilot`,
      `decision:${decision}`,
      `task_id:${taskId}`
    ]);

    // Alert on low confidence via metric
    if (confidence < 0.7) {
      tracer.dogstatsd.increment('agent.decision.low_confidence', 1, [
        `service:agentops-copilot`,
        `decision:${decision}`,
        `task_id:${taskId}`,
        `confidence:${(confidence * 100).toFixed(0)}`,
        `alert_type:warning`
      ]);
    }
  }

  /**
   * Record reasoning step
   */
  static recordReasoningStep(step: string, taskId: string) {
    tracer.dogstatsd.increment('agent.reasoning.steps', 1, [
      `service:agentops-copilot`,
      `step:${step}`,
      `task_id:${taskId}`
    ]);
  }

  /**
   * Record agent status
   */
  static recordAgentStatus(status: 'running' | 'completed' | 'failed', taskId: string) {
    tracer.dogstatsd.increment('agent.task.status', 1, [
      `service:agentops-copilot`,
      `status:${status}`,
      `task_id:${taskId}`
    ]);

    tracer.dogstatsd.gauge('agent.task.active', status === 'running' ? 1 : 0, [
      `service:agentops-copilot`,
      `task_id:${taskId}`
    ]);
  }
}

/**
 * Helper: Create child span for nested operations
 */
export function createChildSpan(
  parentSpan: Span,
  name: string,
  attributes: Record<string, any>
): Span {
  const otelTracer = getAgentTracer();
  const ctx = trace.setSpan(context.active(), parentSpan);

  return otelTracer.startSpan(name, { attributes }, ctx);
}
