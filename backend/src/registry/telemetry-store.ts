/**
 * Telemetry Store - Stores telemetry data from external agents
 */

import { AgentState } from '../agent/instrumented-agent.js';

export interface AgentSpan {
  agentId: string;
  spanId: string;
  traceId: string;
  parentSpanId?: string;
  name: string;
  kind: 'agent.initialize' | 'agent.tool' | 'agent.decide' | 'agent.complete' | 'agent.error';
  startTime: number;
  endTime?: number;
  attributes: Record<string, any>;
  events: Array<{ name: string; timestamp: number; attributes?: Record<string, any> }>;
}

export interface AgentMetric {
  agentId: string;
  name: string;
  value: number;
  timestamp: number;
  tags: string[];
  type: 'counter' | 'gauge' | 'histogram';
}

export interface AgentLog {
  agentId: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: number;
  attributes?: Record<string, any>;
  traceId?: string;
  spanId?: string;
}

/**
 * In-memory telemetry store (replace with time-series DB in production)
 */
class TelemetryStore {
  private spans: Map<string, AgentSpan[]> = new Map(); // agentId -> spans
  private metrics: Map<string, AgentMetric[]> = new Map(); // agentId -> metrics
  private logs: Map<string, AgentLog[]> = new Map(); // agentId -> logs
  private agentStates: Map<string, Map<string, AgentState>> = new Map(); // agentId -> (taskId -> state)

  // Retention limits (in-memory constraints)
  private readonly MAX_SPANS_PER_AGENT = 1000;
  private readonly MAX_METRICS_PER_AGENT = 5000;
  private readonly MAX_LOGS_PER_AGENT = 1000;

  /**
   * Store a span
   */
  addSpan(span: AgentSpan): void {
    if (!this.spans.has(span.agentId)) {
      this.spans.set(span.agentId, []);
    }

    const spans = this.spans.get(span.agentId)!;
    spans.unshift(span); // Add to front for recency

    // Limit retention
    if (spans.length > this.MAX_SPANS_PER_AGENT) {
      spans.pop();
    }
  }

  /**
   * Store a metric
   */
  addMetric(metric: AgentMetric): void {
    if (!this.metrics.has(metric.agentId)) {
      this.metrics.set(metric.agentId, []);
    }

    const metrics = this.metrics.get(metric.agentId)!;
    metrics.unshift(metric);

    if (metrics.length > this.MAX_METRICS_PER_AGENT) {
      metrics.pop();
    }
  }

  /**
   * Store a log
   */
  addLog(log: AgentLog): void {
    if (!this.logs.has(log.agentId)) {
      this.logs.set(log.agentId, []);
    }

    const logs = this.logs.get(log.agentId)!;
    logs.unshift(log);

    if (logs.length > this.MAX_LOGS_PER_AGENT) {
      logs.pop();
    }
  }

  /**
   * Store agent state
   */
  addAgentState(agentId: string, state: AgentState): void {
    if (!this.agentStates.has(agentId)) {
      this.agentStates.set(agentId, new Map());
    }

    const states = this.agentStates.get(agentId)!;
    states.set(state.taskId, state);
  }

  /**
   * Get spans for agent
   */
  getSpans(agentId: string, limit: number = 100): AgentSpan[] {
    const spans = this.spans.get(agentId) || [];
    return spans.slice(0, limit);
  }

  /**
   * Get metrics for agent
   */
  getMetrics(agentId: string, limit: number = 500): AgentMetric[] {
    const metrics = this.metrics.get(agentId) || [];
    return metrics.slice(0, limit);
  }

  /**
   * Get logs for agent
   */
  getLogs(agentId: string, limit: number = 100): AgentLog[] {
    const logs = this.logs.get(agentId) || [];
    return logs.slice(0, limit);
  }

  /**
   * Get agent states
   */
  getAgentStates(agentId: string): AgentState[] {
    const stateMap = this.agentStates.get(agentId);
    return stateMap ? Array.from(stateMap.values()) : [];
  }

  /**
   * Get agent state by task ID
   */
  getAgentState(agentId: string, taskId: string): AgentState | undefined {
    const stateMap = this.agentStates.get(agentId);
    return stateMap?.get(taskId);
  }

  /**
   * Get aggregate metrics for agent
   */
  getAggregateMetrics(agentId: string): {
    totalRuns: number;
    completedRuns: number;
    failedRuns: number;
    runningRuns: number;
    totalCost: number;
    totalTokens: number;
    averageDuration: number;
  } {
    const states = this.getAgentStates(agentId);

    return {
      totalRuns: states.length,
      completedRuns: states.filter((s) => s.status === 'completed').length,
      failedRuns: states.filter((s) => s.status === 'failed').length,
      runningRuns: states.filter((s) => s.status === 'running').length,
      totalCost: states.reduce((sum, s) => sum + s.metrics.totalCost, 0),
      totalTokens: states.reduce((sum, s) => sum + s.metrics.totalTokens, 0),
      averageDuration: states.length > 0
        ? states.reduce((sum, s) => {
            const duration = s.metrics.endTime
              ? s.metrics.endTime - s.metrics.startTime
              : Date.now() - s.metrics.startTime;
            return sum + duration;
          }, 0) / states.length
        : 0
    };
  }

  /**
   * Clear all data for agent
   */
  clearAgent(agentId: string): void {
    this.spans.delete(agentId);
    this.metrics.delete(agentId);
    this.logs.delete(agentId);
    this.agentStates.delete(agentId);
  }
}

export const telemetryStore = new TelemetryStore();
