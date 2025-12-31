/**
 * Structured Logger with Datadog Integration
 */

import winston from 'winston';
import tracer from '../tracer.js';

/**
 * Custom format that injects Datadog trace IDs
 */
const datadogFormat = winston.format((info) => {
  const span = tracer.scope().active();
  if (span) {
    const context = span.context();
    info.dd = {
      trace_id: context.toTraceId(),
      span_id: context.toSpanId()
    };
  }
  return info;
});

/**
 * Create Winston logger with Datadog integration
 */
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    datadogFormat(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: 'agentops-copilot',
    env: process.env.DD_ENV || 'development'
  },
  transports: [
    // Console transport for development
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    // File transport for structured logs
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      format: winston.format.json()
    }),
    new winston.transports.File({
      filename: 'logs/combined.log',
      format: winston.format.json()
    })
  ]
});

/**
 * Agent-specific logging helpers
 */
export class AgentLogger {
  /**
   * Log agent event with structured data
   */
  static logAgentEvent(
    eventType: string,
    taskId: string,
    data: Record<string, any>
  ) {
    logger.info('agent.event', {
      event_type: eventType,
      task_id: taskId,
      timestamp: new Date().toISOString(),
      ...data
    });
  }

  /**
   * Log agent initialization
   */
  static logInitialize(taskId: string, task: string) {
    this.logAgentEvent('agent.initialize', taskId, {
      task,
      step: 'initialize'
    });
  }

  /**
   * Log agent thinking/reasoning
   */
  static logThink(taskId: string, step: string, thought: string) {
    this.logAgentEvent('agent.think', taskId, {
      step,
      thought,
      thought_length: thought.length
    });
  }

  /**
   * Log tool call
   */
  static logToolCall(
    taskId: string,
    toolName: string,
    params: any,
    success: boolean,
    duration: number
  ) {
    this.logAgentEvent('agent.tool_call', taskId, {
      tool: toolName,
      params,
      success,
      duration_ms: duration
    });
  }

  /**
   * Log agent decision
   */
  static logDecision(
    taskId: string,
    decision: string,
    confidence: number,
    reasoning: string
  ) {
    this.logAgentEvent('agent.decision', taskId, {
      decision,
      confidence,
      reasoning,
      low_confidence: confidence < 0.7
    });
  }

  /**
   * Log agent retry
   */
  static logRetry(
    taskId: string,
    reason: string,
    retryCount: number,
    maxRetries: number
  ) {
    logger.warn('agent.retry', {
      task_id: taskId,
      reason,
      retry_count: retryCount,
      max_retries: maxRetries,
      retries_remaining: maxRetries - retryCount
    });
  }

  /**
   * Log agent completion
   */
  static logComplete(
    taskId: string,
    duration: number,
    metrics: Record<string, any>
  ) {
    logger.info('agent.complete', {
      task_id: taskId,
      duration_ms: duration,
      status: 'completed',
      ...metrics
    });
  }

  /**
   * Log agent failure
   */
  static logFail(
    taskId: string,
    error: string,
    duration: number,
    metrics: Record<string, any>
  ) {
    logger.error('agent.fail', {
      task_id: taskId,
      error,
      duration_ms: duration,
      status: 'failed',
      ...metrics
    });
  }

  /**
   * Log loop detection
   */
  static logLoopDetection(
    taskId: string,
    toolName: string,
    callCount: number
  ) {
    logger.error('agent.loop_detected', {
      task_id: taskId,
      tool: toolName,
      call_count: callCount,
      alert: 'Agent stuck in possible infinite loop'
    });
  }
}
