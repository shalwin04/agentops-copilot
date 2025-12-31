/**
 * AgentOps SDK - Monitor your AI agents in production
 */

import axios, { AxiosInstance } from 'axios';

export interface AgentOpsConfig {
  apiUrl: string;
  apiKey?: string;
  agentName?: string;
  environment?: string;
  version?: string;
  flushInterval?: number; // milliseconds
  batchSize?: number;
  enableAutoHeartbeat?: boolean;
  heartbeatInterval?: number; // milliseconds
}

export interface SpanData {
  name: string;
  kind?: 'agent.initialize' | 'agent.tool' | 'agent.decide' | 'agent.complete' | 'agent.error';
  startTime?: number;
  endTime?: number;
  attributes?: Record<string, any>;
  events?: Array<{ name: string; timestamp: number; attributes?: Record<string, any> }>;
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
}

export interface MetricData {
  name: string;
  value: number;
  type?: 'counter' | 'gauge' | 'histogram';
  tags?: string[];
  timestamp?: number;
}

export interface LogData {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  attributes?: Record<string, any>;
  timestamp?: number;
  traceId?: string;
  spanId?: string;
}

export interface AgentStateData {
  taskId: string;
  task: string;
  status: 'running' | 'completed' | 'failed';
  currentStep?: string;
  reasoning?: Array<any>;
  decisions?: Array<any>;
  toolCalls?: Array<any>;
  metrics?: any;
  error?: string;
}

/**
 * AgentOps Client - Main SDK class
 */
export class AgentOps {
  private config: Required<AgentOpsConfig>;
  private client: AxiosInstance;
  private spanBuffer: SpanData[] = [];
  private metricBuffer: MetricData[] = [];
  private logBuffer: LogData[] = [];
  private flushTimer?: NodeJS.Timeout;
  private heartbeatTimer?: NodeJS.Timeout;
  private currentTraceId: string = '';
  private currentSpanId: string = '';

  constructor(config: AgentOpsConfig) {
    this.config = {
      apiUrl: config.apiUrl,
      apiKey: config.apiKey || '',
      agentName: config.agentName || 'unnamed-agent',
      environment: config.environment || 'production',
      version: config.version || '1.0.0',
      flushInterval: config.flushInterval || 5000,
      batchSize: config.batchSize || 100,
      enableAutoHeartbeat: config.enableAutoHeartbeat !== false,
      heartbeatInterval: config.heartbeatInterval || 30000
    };

    this.client = axios.create({
      baseURL: this.config.apiUrl,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.config.apiKey
      }
    });

    // Start auto-flush
    this.startAutoFlush();

    // Start heartbeat if enabled
    if (this.config.enableAutoHeartbeat && this.config.apiKey) {
      this.startHeartbeat();
    }
  }

  /**
   * Start a new trace (represents a complete agent execution)
   */
  startTrace(traceId?: string): string {
    this.currentTraceId = traceId || `trace_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
    return this.currentTraceId;
  }

  /**
   * Start a new span (represents a single operation)
   */
  startSpan(name: string, kind?: SpanData['kind'], attributes?: Record<string, any>): string {
    const spanId = `span_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
    this.currentSpanId = spanId;

    const span: SpanData = {
      name,
      kind: kind || 'agent.tool',
      startTime: Date.now(),
      attributes: attributes || {},
      traceId: this.currentTraceId,
      spanId,
      events: []
    };

    this.spanBuffer.push(span);
    return spanId;
  }

  /**
   * End a span
   */
  endSpan(spanId: string, attributes?: Record<string, any>): void {
    const span = this.spanBuffer.find((s) => s.spanId === spanId);
    if (span) {
      span.endTime = Date.now();
      if (attributes) {
        span.attributes = { ...span.attributes, ...attributes };
      }
    }
  }

  /**
   * Add event to current span
   */
  addSpanEvent(name: string, attributes?: Record<string, any>): void {
    const span = this.spanBuffer.find((s) => s.spanId === this.currentSpanId);
    if (span) {
      span.events?.push({
        name,
        timestamp: Date.now(),
        attributes
      });
    }
  }

  /**
   * Record a metric
   */
  recordMetric(name: string, value: number, type: MetricData['type'] = 'counter', tags: string[] = []): void {
    this.metricBuffer.push({
      name,
      value,
      type,
      tags,
      timestamp: Date.now()
    });

    // Auto-flush if buffer is full
    if (this.metricBuffer.length >= this.config.batchSize) {
      this.flushMetrics();
    }
  }

  /**
   * Log a message
   */
  log(level: LogData['level'], message: string, attributes?: Record<string, any>): void {
    this.logBuffer.push({
      level,
      message,
      attributes,
      timestamp: Date.now(),
      traceId: this.currentTraceId,
      spanId: this.currentSpanId
    });

    // Auto-flush if buffer is full
    if (this.logBuffer.length >= this.config.batchSize) {
      this.flushLogs();
    }
  }

  /**
   * Send agent state update
   */
  async sendState(state: AgentStateData): Promise<void> {
    if (!this.config.apiKey) {
      console.warn('[AgentOps] No API key configured, skipping state send');
      return;
    }

    try {
      await this.client.post('/api/telemetry/state', state);
    } catch (error) {
      console.error('[AgentOps] Failed to send state:', error);
    }
  }

  /**
   * Flush spans to server
   */
  async flushSpans(): Promise<void> {
    if (this.spanBuffer.length === 0) return;
    if (!this.config.apiKey) {
      this.spanBuffer = [];
      return;
    }

    const spans = [...this.spanBuffer];
    this.spanBuffer = [];

    try {
      await this.client.post('/api/telemetry/spans', spans);
    } catch (error) {
      console.error('[AgentOps] Failed to send spans:', error);
      // Re-add failed spans to buffer (with limit)
      this.spanBuffer.unshift(...spans.slice(0, 50));
    }
  }

  /**
   * Flush metrics to server
   */
  async flushMetrics(): Promise<void> {
    if (this.metricBuffer.length === 0) return;
    if (!this.config.apiKey) {
      this.metricBuffer = [];
      return;
    }

    const metrics = [...this.metricBuffer];
    this.metricBuffer = [];

    try {
      await this.client.post('/api/telemetry/metrics', metrics);
    } catch (error) {
      console.error('[AgentOps] Failed to send metrics:', error);
      this.metricBuffer.unshift(...metrics.slice(0, 50));
    }
  }

  /**
   * Flush logs to server
   */
  async flushLogs(): Promise<void> {
    if (this.logBuffer.length === 0) return;
    if (!this.config.apiKey) {
      this.logBuffer = [];
      return;
    }

    const logs = [...this.logBuffer];
    this.logBuffer = [];

    try {
      await this.client.post('/api/telemetry/logs', logs);
    } catch (error) {
      console.error('[AgentOps] Failed to send logs:', error);
      this.logBuffer.unshift(...logs.slice(0, 50));
    }
  }

  /**
   * Flush all buffers
   */
  async flush(): Promise<void> {
    await Promise.all([
      this.flushSpans(),
      this.flushMetrics(),
      this.flushLogs()
    ]);
  }

  /**
   * Start auto-flush timer
   */
  private startAutoFlush(): void {
    this.flushTimer = setInterval(() => {
      this.flush().catch(console.error);
    }, this.config.flushInterval);
  }

  /**
   * Start heartbeat timer
   */
  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(async () => {
      try {
        await this.client.post('/api/telemetry/heartbeat', {});
      } catch (error) {
        console.error('[AgentOps] Heartbeat failed:', error);
      }
    }, this.config.heartbeatInterval);
  }

  /**
   * Stop all timers and flush remaining data
   */
  async shutdown(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
    await this.flush();
  }

  /**
   * Wrap an async function with automatic span tracking
   */
  trace<T>(name: string, fn: () => Promise<T>, kind?: SpanData['kind'], attributes?: Record<string, any>): Promise<T> {
    const spanId = this.startSpan(name, kind, attributes);

    return fn()
      .then((result) => {
        this.endSpan(spanId, { success: true });
        return result;
      })
      .catch((error) => {
        this.endSpan(spanId, { success: false, error: error.message });
        this.log('error', `Operation ${name} failed`, { error: error.message });
        throw error;
      });
  }
}

/**
 * Global singleton instance
 */
let globalInstance: AgentOps | null = null;

/**
 * Initialize AgentOps (creates global singleton)
 */
export function init(config: AgentOpsConfig): AgentOps {
  if (globalInstance) {
    console.warn('[AgentOps] Already initialized, returning existing instance');
    return globalInstance;
  }

  globalInstance = new AgentOps(config);
  return globalInstance;
}

/**
 * Get global AgentOps instance
 */
export function getInstance(): AgentOps {
  if (!globalInstance) {
    throw new Error('[AgentOps] Not initialized. Call init() first.');
  }
  return globalInstance;
}

/**
 * Shutdown global instance
 */
export async function shutdown(): Promise<void> {
  if (globalInstance) {
    await globalInstance.shutdown();
    globalInstance = null;
  }
}

// Export types
export * from './types.js';
