/**
 * Express Server with WebSocket for Real-time Agent Updates
 */

import './tracer.js'; // MUST be first import
import express, { Request, Response } from 'express';
import cors from 'cors';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import { DevOpsTools } from './tools/devops-tools.js';
import { runInstrumentedAgent, AgentState } from './agent/instrumented-agent.js';
import { logger } from './observability/logger.js';
import { agentRegistry, ExternalAgent } from './registry/agent-registry.js';
import { telemetryStore, AgentSpan, AgentMetric, AgentLog } from './registry/telemetry-store.js';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Middleware
app.use(cors());
app.use(express.json());

// Request logging middleware (Datadog will automatically instrument)
app.use((req, _res, next) => {
  logger.info('http.request', {
    method: req.method,
    path: req.path,
    query: req.query
  });
  next();
});

/**
 * Active agent runs (for tracking)
 */
const activeAgentRuns = new Map<string, AgentState>();

/**
 * WebSocket connections
 */
const clients = new Set<WebSocket>();

// WebSocket connection handling
wss.on('connection', (ws: WebSocket) => {
  console.log('✅ WebSocket client connected');
  clients.add(ws);

  ws.on('close', () => {
    console.log('❌ WebSocket client disconnected');
    clients.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
    clients.delete(ws);
  });
});

/**
 * Broadcast update to all connected clients
 */
function broadcastUpdate(event: string, data: any) {
  const message = JSON.stringify({ event, data, timestamp: Date.now() });

  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

/**
 * Health check endpoint
 */
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    service: 'agentops-copilot-backend',
    timestamp: new Date().toISOString(),
    datadog: {
      enabled: !!process.env.DD_API_KEY,
      service: process.env.DD_SERVICE || 'agentops-copilot',
      env: process.env.DD_ENV || 'development'
    }
  });
});

/**
 * Get agent scenarios
 */
app.get('/api/scenarios', (_req: Request, res: Response) => {
  const scenarios = [
    {
      id: 'success',
      name: 'Success Scenario',
      description: 'Normal deployment with all steps succeeding',
      config: {
        checkStatusFailRate: 0,
        deployFailRate: 0,
        verifyFailRate: 0,
        simulateLoop: false
      }
    },
    {
      id: 'failure',
      name: 'Failure Scenario',
      description: 'Deployment fails due to infrastructure issues',
      config: {
        checkStatusFailRate: 0,
        deployFailRate: 0.8,
        verifyFailRate: 0.3,
        simulateLoop: false
      }
    },
    {
      id: 'loop',
      name: 'Loop Detection Scenario',
      description: 'Agent gets stuck repeatedly checking status',
      config: {
        checkStatusFailRate: 0,
        deployFailRate: 0,
        verifyFailRate: 0,
        simulateLoop: true,
        loopThreshold: 5
      }
    },
    {
      id: 'cost',
      name: 'Cost Spike Scenario',
      description: 'Agent makes excessive LLM calls, driving up costs',
      config: {
        checkStatusFailRate: 0.3,
        deployFailRate: 0,
        verifyFailRate: 0,
        simulateLoop: false
      }
    }
  ];

  res.json({ scenarios });
});

/**
 * Run agent endpoint
 */
app.post('/api/agent/run', async (req: Request, res: Response): Promise<void> => {
  const { task, scenario = 'success', config = {} } = req.body;

  if (!task) {
    res.status(400).json({ error: 'Task is required' });
    return;
  }

  logger.info('agent.run.request', {
    task,
    scenario,
    config
  });

  // Determine tool configuration based on scenario
  const scenarioConfigs: Record<string, any> = {
    success: {
      checkStatusFailRate: 0,
      deployFailRate: 0,
      verifyFailRate: 0,
      simulateLoop: false
    },
    failure: {
      checkStatusFailRate: 0,
      deployFailRate: 0.8,
      verifyFailRate: 0.3,
      simulateLoop: false
    },
    loop: {
      checkStatusFailRate: 0,
      deployFailRate: 0,
      verifyFailRate: 0,
      simulateLoop: true,
      loopThreshold: 5
    },
    cost: {
      checkStatusFailRate: 0.3,
      deployFailRate: 0,
      verifyFailRate: 0,
      simulateLoop: false
    }
  };

  const toolConfig = scenarioConfigs[scenario] || scenarioConfigs.success;
  const tools = new DevOpsTools({ ...toolConfig, ...config });

  try {
    // Run agent asynchronously and stream updates
    const runAgent = async () => {
      try {
        broadcastUpdate('agent.started', {
          task,
          scenario,
          timestamp: Date.now()
        });

        const finalState = await runInstrumentedAgent(task, tools, config);

        // Store the final state
        activeAgentRuns.set(finalState.taskId, finalState);

        // Broadcast completion
        broadcastUpdate('agent.completed', {
          taskId: finalState.taskId,
          result: finalState.result,
          metrics: finalState.metrics,
          toolStats: tools.getStats()
        });

        logger.info('agent.run.completed', {
          taskId: finalState.taskId,
          status: finalState.status,
          duration: finalState.metrics.endTime! - finalState.metrics.startTime
        });

      } catch (error: any) {
        logger.error('agent.run.failed', {
          error: error.message,
          stack: error.stack
        });

        broadcastUpdate('agent.failed', {
          error: error.message,
          timestamp: Date.now()
        });
      }
    };

    // Start agent in background
    runAgent();

    // Return immediately with accepted status
    res.status(202).json({
      message: 'Agent execution started',
      task,
      scenario
    });

  } catch (error: any) {
    logger.error('agent.run.error', {
      error: error.message,
      stack: error.stack
    });

    res.status(500).json({
      error: 'Failed to start agent',
      message: error.message
    });
  }
});

/**
 * Get agent run details
 */
app.get('/api/agent/runs/:taskId', (req: Request, res: Response): void => {
  const { taskId } = req.params;

  const agentRun = activeAgentRuns.get(taskId);

  if (!agentRun) {
    res.status(404).json({ error: 'Agent run not found' });
    return;
  }

  res.json({
    taskId,
    state: agentRun
  });
});

/**
 * Get all agent runs
 */
app.get('/api/agent/runs', (_req: Request, res: Response) => {
  const runs = Array.from(activeAgentRuns.values()).map((state) => ({
    taskId: state.taskId,
    id: state.taskId,
    task: state.task,
    status: state.status,
    startTime: state.metrics.startTime,
    endTime: state.metrics.endTime,
    duration: state.metrics.endTime
      ? state.metrics.endTime - state.metrics.startTime
      : Date.now() - state.metrics.startTime,
    toolCalls: state.metrics.toolCallCount,
    toolCallCount: state.metrics.toolCallCount,
    totalCost: state.metrics.totalCost,
    cost: state.metrics.totalCost,
    totalTokens: state.metrics.totalTokens,
    stepCount: state.metrics.stepCount,
    error: state.error,
    steps: [
      ...state.reasoning.map(r => ({
        type: 'reasoning',
        timestamp: new Date(r.timestamp).toISOString(),
        data: {
          step: r.step,
          thought: r.thought
        }
      })),
      ...state.decisions.map(d => ({
        type: 'decision',
        timestamp: new Date(d.timestamp).toISOString(),
        data: {
          decision: d.decision,
          confidence: d.confidence,
          reasoning: d.reasoning
        }
      })),
      ...state.toolCalls.map(t => ({
        type: 'tool_call',
        timestamp: new Date(t.timestamp).toISOString(),
        data: {
          tool: t.tool,
          params: t.params,
          success: t.success,
          duration: t.duration
        }
      }))
    ].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
  }));

  res.json({ runs });
});

/**
 * Get aggregate metrics
 */
app.get('/api/metrics/aggregate', (_req: Request, res: Response) => {
  const allRuns = Array.from(activeAgentRuns.values());

  const metrics = {
    totalRuns: allRuns.length,
    completedRuns: allRuns.filter((r) => r.status === 'completed').length,
    failedRuns: allRuns.filter((r) => r.status === 'failed').length,
    runningRuns: allRuns.filter((r) => r.status === 'running').length,
    totalCost: allRuns.reduce((sum, r) => sum + r.metrics.totalCost, 0),
    totalTokens: allRuns.reduce((sum, r) => sum + r.metrics.totalTokens, 0),
    averageDuration: allRuns.length > 0
      ? allRuns.reduce((sum, r) => {
          const duration = r.metrics.endTime
            ? r.metrics.endTime - r.metrics.startTime
            : Date.now() - r.metrics.startTime;
          return sum + duration;
        }, 0) / allRuns.length
      : 0
  };

  res.json({ metrics });
});

/**
 * Get detection alerts (simulated based on agent runs)
 */
app.get('/api/alerts', (_req: Request, res: Response) => {
  const allRuns = Array.from(activeAgentRuns.values());
  const alerts: any[] = [];

  allRuns.forEach((run) => {
    // Loop detection
    const toolCallCounts: Record<string, number> = {};
    run.toolCalls.forEach((call) => {
      toolCallCounts[call.tool] = (toolCallCounts[call.tool] || 0) + 1;
    });

    Object.entries(toolCallCounts).forEach(([tool, count]) => {
      if (count > 3) {
        alerts.push({
          id: `loop-${run.taskId}-${tool}`,
          severity: 'critical',
          type: 'Agent Loop Detected',
          message: `Tool ${tool} called ${count} times - possible infinite loop`,
          taskId: run.taskId,
          timestamp: Date.now(),
          recommendation: 'Review agent logic for ambiguous state handling'
        });
      }
    });

    // High retry count
    if (run.retryCount > 0) {
      alerts.push({
        id: `retry-${run.taskId}`,
        severity: 'warning',
        type: 'High Retry Count',
        message: `Agent retried ${run.retryCount} times`,
        taskId: run.taskId,
        timestamp: Date.now(),
        recommendation: 'Investigate tool reliability or error handling'
      });
    }

    // Cost anomaly
    if (run.metrics.totalCost > 0.01) {
      alerts.push({
        id: `cost-${run.taskId}`,
        severity: 'warning',
        type: 'Cost Anomaly',
        message: `High token usage: ${run.metrics.totalTokens} tokens ($${run.metrics.totalCost.toFixed(4)})`,
        taskId: run.taskId,
        timestamp: Date.now(),
        recommendation: 'Optimize prompts or reduce temperature'
      });
    }

    // Low confidence decisions
    const lowConfidenceDecisions = run.decisions.filter((d) => d.confidence < 0.7);
    if (lowConfidenceDecisions.length > 0) {
      alerts.push({
        id: `confidence-${run.taskId}`,
        severity: 'warning',
        type: 'Low Confidence Decision',
        message: `${lowConfidenceDecisions.length} decisions made with <70% confidence`,
        taskId: run.taskId,
        timestamp: Date.now(),
        recommendation: 'Potential hallucination risk - validate outputs'
      });
    }

    // Failure
    if (run.status === 'failed') {
      alerts.push({
        id: `fail-${run.taskId}`,
        severity: 'critical',
        type: 'Agent Task Failed',
        message: `Agent failed: ${run.error}`,
        taskId: run.taskId,
        timestamp: Date.now(),
        recommendation: 'Review tool error handling and retry logic'
      });
    }
  });

  res.json({ alerts });
});

// ============================================================================
// EXTERNAL AGENT MONITORING API
// ============================================================================

/**
 * Authentication middleware for external agents
 */
function authenticateAgent(req: Request, res: Response, next: any): void {
  const apiKey = req.headers['x-api-key'] as string;

  if (!apiKey) {
    res.status(401).json({ error: 'API key required' });
    return;
  }

  const agent = agentRegistry.getAgentByApiKey(apiKey);

  if (!agent) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  // Attach agent to request
  (req as any).agent = agent;
  next();
}

/**
 * Register a new external agent
 */
app.post('/api/external/agents', (req: Request, res: Response) => {
  const { name, type, environment, version, description, tags, metricsUrl, tracesUrl, pollInterval } = req.body;

  if (!name || !type) {
    res.status(400).json({ error: 'Name and type are required' });
    return;
  }

  if (type !== 'push' && type !== 'pull') {
    res.status(400).json({ error: 'Type must be "push" or "pull"' });
    return;
  }

  try {
    const agent = agentRegistry.registerAgent({
      name,
      type,
      environment: environment || 'production',
      version,
      description,
      tags: tags || [],
      metricsUrl,
      tracesUrl,
      pollInterval: pollInterval || 60000
    });

    logger.info('agent.registered', {
      agentId: agent.id,
      name: agent.name,
      type: agent.type
    });

    res.status(201).json({
      agent: {
        id: agent.id,
        name: agent.name,
        type: agent.type,
        apiKey: agent.apiKey,
        environment: agent.environment,
        status: agent.status
      }
    });
  } catch (error: any) {
    logger.error('agent.registration.failed', { error: error.message });
    res.status(500).json({ error: 'Failed to register agent' });
  }
});

/**
 * Get all external agents
 */
app.get('/api/external/agents', (_req: Request, res: Response) => {
  const agents = agentRegistry.getAllAgents().map((agent) => ({
    id: agent.id,
    name: agent.name,
    type: agent.type,
    status: agent.status,
    environment: agent.environment,
    version: agent.version,
    description: agent.description,
    tags: agent.tags,
    lastHeartbeat: agent.lastHeartbeat,
    createdAt: agent.createdAt,
    updatedAt: agent.updatedAt
  }));

  res.json({ agents });
});

/**
 * Get specific external agent
 */
app.get('/api/external/agents/:agentId', (req: Request, res: Response) => {
  const { agentId } = req.params;
  const agent = agentRegistry.getAgent(agentId);

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  res.json({
    agent: {
      id: agent.id,
      name: agent.name,
      type: agent.type,
      status: agent.status,
      environment: agent.environment,
      version: agent.version,
      description: agent.description,
      tags: agent.tags,
      lastHeartbeat: agent.lastHeartbeat,
      createdAt: agent.createdAt,
      updatedAt: agent.updatedAt,
      apiKey: agent.apiKey // Include API key for owner
    }
  });
});

/**
 * Update external agent
 */
app.patch('/api/external/agents/:agentId', (req: Request, res: Response) => {
  const { agentId } = req.params;
  const updates = req.body;

  const updatedAgent = agentRegistry.updateAgent(agentId, updates);

  if (!updatedAgent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  res.json({ agent: updatedAgent });
});

/**
 * Delete external agent
 */
app.delete('/api/external/agents/:agentId', (req: Request, res: Response) => {
  const { agentId } = req.params;
  const deleted = agentRegistry.deleteAgent(agentId);

  if (!deleted) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  // Clear telemetry data
  telemetryStore.clearAgent(agentId);

  logger.info('agent.deleted', { agentId });

  res.json({ message: 'Agent deleted successfully' });
});

/**
 * Receive telemetry span from external agent
 */
app.post('/api/telemetry/spans', authenticateAgent, (req: Request, res: Response) => {
  const agent = (req as any).agent as ExternalAgent;
  const spans = Array.isArray(req.body) ? req.body : [req.body];

  spans.forEach((spanData: any) => {
    const span: AgentSpan = {
      agentId: agent.id,
      spanId: spanData.spanId || `span_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
      traceId: spanData.traceId || `trace_${Date.now()}`,
      parentSpanId: spanData.parentSpanId,
      name: spanData.name,
      kind: spanData.kind || 'agent.tool',
      startTime: spanData.startTime || Date.now(),
      endTime: spanData.endTime,
      attributes: spanData.attributes || {},
      events: spanData.events || []
    };

    telemetryStore.addSpan(span);
  });

  // Update heartbeat
  agentRegistry.heartbeat(agent.id);

  // Broadcast to WebSocket clients
  broadcastUpdate('external.telemetry.span', {
    agentId: agent.id,
    agentName: agent.name,
    count: spans.length
  });

  res.status(202).json({ received: spans.length });
});

/**
 * Receive telemetry metrics from external agent
 */
app.post('/api/telemetry/metrics', authenticateAgent, (req: Request, res: Response) => {
  const agent = (req as any).agent as ExternalAgent;
  const metrics = Array.isArray(req.body) ? req.body : [req.body];

  metrics.forEach((metricData: any) => {
    const metric: AgentMetric = {
      agentId: agent.id,
      name: metricData.name,
      value: metricData.value,
      timestamp: metricData.timestamp || Date.now(),
      tags: metricData.tags || [],
      type: metricData.type || 'counter'
    };

    telemetryStore.addMetric(metric);
  });

  agentRegistry.heartbeat(agent.id);

  broadcastUpdate('external.telemetry.metric', {
    agentId: agent.id,
    agentName: agent.name,
    count: metrics.length
  });

  res.status(202).json({ received: metrics.length });
});

/**
 * Receive telemetry logs from external agent
 */
app.post('/api/telemetry/logs', authenticateAgent, (req: Request, res: Response) => {
  const agent = (req as any).agent as ExternalAgent;
  const logs = Array.isArray(req.body) ? req.body : [req.body];

  logs.forEach((logData: any) => {
    const log: AgentLog = {
      agentId: agent.id,
      level: logData.level || 'info',
      message: logData.message,
      timestamp: logData.timestamp || Date.now(),
      attributes: logData.attributes,
      traceId: logData.traceId,
      spanId: logData.spanId
    };

    telemetryStore.addLog(log);
  });

  agentRegistry.heartbeat(agent.id);

  res.status(202).json({ received: logs.length });
});

/**
 * Receive agent state from external agent
 */
app.post('/api/telemetry/state', authenticateAgent, (req: Request, res: Response) => {
  const agent = (req as any).agent as ExternalAgent;
  const state = req.body as AgentState;

  state.taskId = state.taskId || `task_${Date.now()}`;

  telemetryStore.addAgentState(agent.id, state);

  agentRegistry.heartbeat(agent.id);

  // Broadcast state update
  broadcastUpdate('external.agent.state', {
    agentId: agent.id,
    agentName: agent.name,
    taskId: state.taskId,
    status: state.status
  });

  res.status(202).json({ taskId: state.taskId });
});

/**
 * Heartbeat endpoint for external agents
 */
app.post('/api/telemetry/heartbeat', authenticateAgent, (req: Request, res: Response) => {
  const agent = (req as any).agent as ExternalAgent;
  agentRegistry.heartbeat(agent.id);

  res.json({
    agentId: agent.id,
    status: 'active',
    timestamp: Date.now()
  });
});

/**
 * Get telemetry data for specific external agent
 */
app.get('/api/external/agents/:agentId/telemetry', (req: Request, res: Response) => {
  const { agentId } = req.params;
  const agent = agentRegistry.getAgent(agentId);

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  const spans = telemetryStore.getSpans(agentId, 100);
  const metrics = telemetryStore.getMetrics(agentId, 500);
  const logs = telemetryStore.getLogs(agentId, 100);
  const states = telemetryStore.getAgentStates(agentId);

  res.json({
    agentId,
    spans,
    metrics,
    logs,
    states
  });
});

/**
 * Get aggregate metrics for external agent
 */
app.get('/api/external/agents/:agentId/metrics/aggregate', (req: Request, res: Response) => {
  const { agentId } = req.params;
  const agent = agentRegistry.getAgent(agentId);

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  const metrics = telemetryStore.getAggregateMetrics(agentId);

  res.json({ metrics });
});

/**
 * Get agent runs for external agent
 */
app.get('/api/external/agents/:agentId/runs', (req: Request, res: Response) => {
  const { agentId } = req.params;
  const agent = agentRegistry.getAgent(agentId);

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  const states = telemetryStore.getAgentStates(agentId);
  const runs = states.map((state) => ({
    taskId: state.taskId,
    task: state.task,
    status: state.status,
    startTime: state.metrics.startTime,
    endTime: state.metrics.endTime,
    duration: state.metrics.endTime
      ? state.metrics.endTime - state.metrics.startTime
      : Date.now() - state.metrics.startTime,
    toolCalls: state.metrics.toolCallCount,
    totalCost: state.metrics.totalCost
  }));

  res.json({ runs });
});

/**
 * Error handling middleware
 */
app.use((err: any, req: Request, res: Response, _next: any) => {
  logger.error('http.error', {
    error: err.message,
    stack: err.stack,
    path: req.path
  });

  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

/**
 * Start server
 */
const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log('');
  console.log('🤖 AgentOps Copilot Backend');
  console.log('━'.repeat(50));
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`✅ WebSocket server ready for connections`);
  console.log(`✅ Datadog APM: ${process.env.DD_API_KEY ? 'Enabled' : 'Disabled'}`);
  console.log(`   Service: ${process.env.DD_SERVICE || 'agentops-copilot'}`);
  console.log(`   Environment: ${process.env.DD_ENV || 'development'}`);
  console.log('━'.repeat(50));
  console.log('');
  console.log('Built-in Agent API:');
  console.log(`  GET  /health`);
  console.log(`  GET  /api/scenarios`);
  console.log(`  POST /api/agent/run`);
  console.log(`  GET  /api/agent/runs`);
  console.log(`  GET  /api/agent/runs/:taskId`);
  console.log(`  GET  /api/metrics/aggregate`);
  console.log(`  GET  /api/alerts`);
  console.log('');
  console.log('External Agent Monitoring API:');
  console.log(`  POST   /api/external/agents             - Register external agent`);
  console.log(`  GET    /api/external/agents             - List all agents`);
  console.log(`  GET    /api/external/agents/:id         - Get agent details`);
  console.log(`  PATCH  /api/external/agents/:id         - Update agent`);
  console.log(`  DELETE /api/external/agents/:id         - Delete agent`);
  console.log(`  POST   /api/telemetry/spans             - Send spans (requires API key)`);
  console.log(`  POST   /api/telemetry/metrics           - Send metrics (requires API key)`);
  console.log(`  POST   /api/telemetry/logs              - Send logs (requires API key)`);
  console.log(`  POST   /api/telemetry/state             - Send agent state (requires API key)`);
  console.log(`  POST   /api/telemetry/heartbeat         - Send heartbeat (requires API key)`);
  console.log(`  GET    /api/external/agents/:id/telemetry       - Get telemetry data`);
  console.log(`  GET    /api/external/agents/:id/metrics/aggregate - Get metrics`);
  console.log(`  GET    /api/external/agents/:id/runs    - Get agent runs`);
  console.log('');
});

export { app, server, wss };
