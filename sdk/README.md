# AgentOps SDK

Monitor your AI agents in production with the AgentOps SDK.

## Installation

```bash
npm install @agentops/sdk
```

## Quick Start

### 1. Register Your Agent

First, register your agent with the AgentOps backend:

```bash
curl -X POST http://localhost:3001/api/external/agents \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Production Agent",
    "type": "push",
    "environment": "production",
    "version": "1.0.0",
    "description": "Production customer support agent"
  }'
```

**Response:**
```json
{
  "agent": {
    "id": "agent_1234567890_abc123",
    "name": "My Production Agent",
    "type": "push",
    "apiKey": "aops_your_api_key_here",
    "environment": "production",
    "status": "active"
  }
}
```

**Save your API key!** You'll need it to send telemetry.

### 2. Initialize the SDK

```typescript
import { init } from '@agentops/sdk';

const agentOps = init({
  apiUrl: 'http://localhost:3001',
  apiKey: 'aops_your_api_key_here',
  agentName: 'My Production Agent',
  environment: 'production',
  version: '1.0.0'
});
```

### 3. Track Agent Operations

#### Automatic Tracing with `trace()`

```typescript
// Wrap any async function
const result = await agentOps.trace(
  'process_customer_query',
  async () => {
    // Your agent logic here
    const response = await agent.processQuery(query);
    return response;
  },
  'agent.tool',
  { query_length: query.length }
);
```

#### Manual Span Tracking

```typescript
// Start a trace for the entire agent execution
const traceId = agentOps.startTrace();

// Start individual spans
const spanId = agentOps.startSpan(
  'call_llm',
  'agent.tool',
  { model: 'gemini-pro', temperature: 0.7 }
);

// Add events to the span
agentOps.addSpanEvent('prompt_sent', { tokens: 150 });
agentOps.addSpanEvent('response_received', { tokens: 500 });

// End the span
agentOps.endSpan(spanId, {
  total_tokens: 650,
  cost: 0.0013
});
```

#### Record Metrics

```typescript
// Record a counter
agentOps.recordMetric('agent.queries_processed', 1, 'counter', ['type:customer_support']);

// Record a gauge
agentOps.recordMetric('agent.queue_size', 5, 'gauge');

// Record a histogram (for timing)
agentOps.recordMetric('agent.response_time_ms', 1250, 'histogram', ['endpoint:chat']);
```

#### Log Events

```typescript
// Log at different levels
agentOps.log('info', 'Processing customer query', {
  query_id: '12345',
  user_id: 'user_789'
});

agentOps.log('warn', 'Low confidence response', {
  confidence: 0.65,
  threshold: 0.7
});

agentOps.log('error', 'Failed to call external API', {
  error: error.message,
  retry_count: 3
});
```

#### Send Agent State

```typescript
await agentOps.sendState({
  taskId: 'task_12345',
  task: 'Process customer refund request',
  status: 'running',
  currentStep: 'verify_eligibility',
  reasoning: [
    {
      step: 'verify_eligibility',
      thought: 'Checking purchase date and return policy',
      confidence: 0.9
    }
  ],
  decisions: [
    {
      decision: 'check_purchase_date',
      confidence: 0.95,
      reasoning: 'Purchase was within 30-day window'
    }
  ],
  toolCalls: [
    {
      tool: 'check_purchase_date',
      params: { order_id: '12345' },
      result: { eligible: true, days_since_purchase: 15 }
    }
  ],
  metrics: {
    startTime: Date.now() - 5000,
    toolCallCount: 3,
    totalTokens: 850,
    totalCost: 0.0017
  }
});
```

### 4. Shutdown

Always shutdown when your application exits to flush remaining data:

```typescript
// Graceful shutdown
process.on('SIGTERM', async () => {
  await agentOps.shutdown();
  process.exit(0);
});

// Or manually
await agentOps.shutdown();
```

## Configuration Options

```typescript
interface AgentOpsConfig {
  apiUrl: string;              // AgentOps backend URL
  apiKey?: string;             // API key from registration
  agentName?: string;          // Agent name (optional)
  environment?: string;        // Environment (production, staging, etc.)
  version?: string;            // Agent version
  flushInterval?: number;      // Auto-flush interval in ms (default: 5000)
  batchSize?: number;          // Buffer size before auto-flush (default: 100)
  enableAutoHeartbeat?: boolean; // Send heartbeats (default: true)
  heartbeatInterval?: number;  // Heartbeat interval in ms (default: 30000)
}
```

## Complete Example

```typescript
import { init } from '@agentops/sdk';

// Initialize
const agentOps = init({
  apiUrl: process.env.AGENTOPS_URL!,
  apiKey: process.env.AGENTOPS_API_KEY!,
  agentName: 'CustomerSupportAgent',
  environment: process.env.NODE_ENV || 'production',
  version: '2.1.0',
  flushInterval: 5000,
  enableAutoHeartbeat: true
});

// Your agent function
async function processCustomerQuery(query: string) {
  return agentOps.trace(
    'process_query',
    async () => {
      // Start trace
      const traceId = agentOps.startTrace();

      // Step 1: Understand intent
      const intentSpan = agentOps.startSpan('understand_intent', 'agent.decide');
      const intent = await detectIntent(query);
      agentOps.endSpan(intentSpan, { intent, confidence: 0.92 });

      // Step 2: Call LLM
      const llmSpan = agentOps.startSpan('call_llm', 'agent.tool', {
        model: 'gemini-pro',
        temperature: 0.7
      });
      const response = await callLLM(query, intent);
      agentOps.endSpan(llmSpan, {
        tokens: response.tokens,
        cost: response.cost
      });

      // Record metrics
      agentOps.recordMetric('queries.processed', 1, 'counter', [
        `intent:${intent}`,
        'status:success'
      ]);
      agentOps.recordMetric('llm.tokens', response.tokens, 'counter');
      agentOps.recordMetric('llm.cost', response.cost, 'counter');

      // Log completion
      agentOps.log('info', 'Query processed successfully', {
        query_length: query.length,
        response_length: response.text.length,
        intent
      });

      // Send final state
      await agentOps.sendState({
        taskId: traceId,
        task: query,
        status: 'completed',
        currentStep: 'complete',
        metrics: {
          startTime: Date.now() - 2500,
          endTime: Date.now(),
          toolCallCount: 2,
          totalTokens: response.tokens,
          totalCost: response.cost
        }
      });

      return response.text;
    },
    'agent.complete',
    { query_type: 'customer_support' }
  );
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down...');
  await agentOps.shutdown();
  process.exit(0);
});

// Run agent
processCustomerQuery('I want to return my order')
  .then(response => console.log('Response:', response))
  .catch(error => {
    agentOps.log('error', 'Failed to process query', { error: error.message });
    console.error('Error:', error);
  });
```

## Viewing Your Agent

Once your agent is sending telemetry:

1. Open the AgentOps UI: http://localhost:3000
2. Your agent will appear in the External Agents list
3. Click on your agent to see:
   - Real-time metrics
   - Traces and spans
   - Logs
   - Agent state history
   - Alerts and anomalies

## API Reference

### AgentOps Class

#### `startTrace(traceId?: string): string`
Start a new trace (represents complete agent execution).

#### `startSpan(name: string, kind?: string, attributes?: object): string`
Start a new span (represents single operation).

#### `endSpan(spanId: string, attributes?: object): void`
End a span with optional attributes.

#### `addSpanEvent(name: string, attributes?: object): void`
Add an event to the current span.

#### `recordMetric(name: string, value: number, type?: 'counter' | 'gauge' | 'histogram', tags?: string[]): void`
Record a metric.

#### `log(level: 'debug' | 'info' | 'warn' | 'error', message: string, attributes?: object): void`
Log a message.

#### `sendState(state: AgentStateData): Promise<void>`
Send complete agent state update.

#### `trace<T>(name: string, fn: () => Promise<T>, kind?: string, attributes?: object): Promise<T>`
Wrap an async function with automatic span tracking.

#### `flush(): Promise<void>`
Manually flush all buffers to server.

#### `shutdown(): Promise<void>`
Shutdown SDK and flush remaining data.

## License

MIT
