# AgentOps Copilot

**AI Reliability, Cost & Failure Intelligence for Agentic Systems**

> "Datadog, but purpose-built for AI agents — not just services."

## Problem

Agentic systems (LangGraph, LangChain, MCP-based agents) are:
- **Hard to debug** - Non-deterministic behavior, complex reasoning chains
- **Expensive to run** - Uncontrolled token usage, inefficient tool calls
- **Fail silently** - Bad decisions ≠ crashes

Traditional observability tools don't understand agents. They track infrastructure, not:
- ❌ Reasoning quality
- ❌ Tool orchestration
- ❌ Decision confidence
- ❌ Hallucinations
- ❌ Agent loops
- ❌ Cost per goal

## Solution

**AgentOps Copilot** is a Datadog-powered observability + intelligence layer that understands how AI agents think, fail, and waste money — in real time.

### Core Value Proposition

> "We don't just monitor if the system is up — we monitor if the agent is behaving correctly."

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    AgentOps Copilot                         │
│                                                             │
│  ┌──────────────┐      ┌──────────────┐                   │
│  │  LangGraph   │──────│    Gemini    │                   │
│  │    Agent     │      │  (Vertex AI) │                   │
│  └──────┬───────┘      └──────────────┘                   │
│         │                                                   │
│         │ Instrumentation                                  │
│         ▼                                                   │
│  ┌──────────────────────────────────────┐                 │
│  │      OpenTelemetry + Custom          │                 │
│  │        Agent Telemetry               │                 │
│  └──────────────┬───────────────────────┘                 │
│                 │                                           │
│                 ▼                                           │
│  ┌──────────────────────────────────────┐                 │
│  │           Datadog                     │                 │
│  │  • APM Traces                         │                 │
│  │  • Custom Metrics                     │                 │
│  │  • Structured Logs                    │                 │
│  │  • Detection Rules                    │                 │
│  │  • SLOs                               │                 │
│  └───────────────────────────────────────┘                 │
└─────────────────────────────────────────────────────────────┘
```

## Features

### 1. Agent Lifecycle Telemetry

Each agent run emits structured events:
- `agent.start` - Task initialization
- `agent.think` - Reasoning steps
- `agent.tool_call` - Tool invocations
- `agent.retry` - Retry attempts
- `agent.fail` / `agent.success` - Terminal states

### 2. Agent-Specific Metrics

- 💰 **Cost per task** - Track spend per agent goal
- 🔢 **Tokens per decision** - Identify inefficient reasoning
- 🔄 **Retries per agent** - Detect reliability issues
- 🛠️ **Tool-call failure rate** - Monitor integration health
- 🔁 **Agent loop count** - Catch infinite loops
- ⏱️ **Time-to-decision** - Performance tracking
- 🎯 **Hallucination likelihood score** - Decision confidence

### 3. Detection Rules

**Loop Detection**
```
Trigger: Same tool called >N times with no state change
Alert: "Agent stuck in reasoning loop"
```

**Silent Failure Detection**
```
Trigger: Agent output with confidence <threshold
Alert: "Potential hallucination detected"
```

**Cost Anomaly Detection**
```
Trigger: Cost per task exceeds baseline
Alert: "Agent cost inefficiency detected"
```

## Quick Start

### Prerequisites

1. **Google Cloud / Vertex AI**
   - Create a project in Google Cloud Console
   - Enable Vertex AI API
   - Set up authentication (Application Default Credentials or service account)

2. **Node.js**
   - Node.js 18+ installed

### Installation

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your Google Cloud project ID
```

### Run Demo Scenarios

```bash
# Success scenario (normal deployment)
npm run demo:success

# Failure scenario (tool failures)
npm run demo:failure

# Loop detection scenario (infinite loop)
npm run demo:loop

# Default demo
npm start
```

## Demo Scenarios

### ✅ Success Scenario
Normal deployment flow with all steps succeeding.

**What you'll see:**
- Agent reasoning through deployment steps
- Tool calls executing successfully
- Final metrics: cost, tokens, duration

### ❌ Failure Scenario
Deployment fails due to infrastructure issues.

**What you'll see:**
- Tool failures triggering retries
- Agent error handling
- Observability insights detecting high retry count

### 🔄 Loop Detection Scenario
Agent gets stuck repeatedly checking status.

**What you'll see:**
- `checkStatus` tool called 5+ times
- AgentOps detecting infinite loop
- Recommendation to fix ambiguous state handling

### 💰 Cost Spike Scenario
Agent makes excessive LLM calls, driving up costs.

**What you'll see:**
- High token usage
- Cost anomaly detection
- Recommendations to optimize prompts

## Project Structure

```
AgentOps-Copilot/
├── src/
│   ├── agent/
│   │   └── deployment-agent.js    # LangGraph agent workflow
│   ├── tools/
│   │   └── devops-tools.js        # Mock DevOps tools
│   ├── demo.js                     # Demo runner with scenarios
│   └── index.js                    # Main entry point
├── package.json
├── .env.example
└── README.md
```

## Agent Workflow

The deployment agent follows this state graph:

```
┌─────────────┐
│ Initialize  │ ─────► Agent understands task
└──────┬──────┘
       │
       ▼
┌─────────────┐
│Check Status │ ─────► Calls check_infrastructure_status
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Deploy    │ ─────► Calls deploy_new_version
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Verify    │ ─────► Calls verify_deployment
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  Complete   │ ─────► Returns results
└─────────────┘
```

With error handling:
- Failures trigger retries (max 3)
- Exceeded retries → Fail state
- Loop detection catches repeated tool calls

## Observability Output

Each demo run shows:

### 1. Agent Execution Trace
```
[AGENT] 🚀 Initialize Node
[AGENT] 💭 Reasoning: I'll deploy v1.3.0 by first checking...
[AGENT] 🔍 Check Status Node
[TOOL] checkStatus called (attempt #1)
...
```

### 2. Tool Call Statistics
```
🔧 TOOL CALL STATISTICS
Total tool calls: 3
Breakdown:
  - checkStatus: 1 calls
  - deploy: 1 calls
  - verify: 1 calls
```

### 3. Observability Insights
```
👁️ OBSERVABILITY INSIGHTS (What AgentOps Copilot Would Detect)
[1] 🔴 CRITICAL Agent Loop Detected
    Message: checkStatus called 5 times - possible infinite loop
    Recommendation: Review agent logic for ambiguous state handling
```

### 4. Datadog Metrics Preview
```
📊 DATADOG METRICS (What Would Be Sent)
{
  "agent.task.duration": 12.4,
  "agent.task.status": "completed",
  "agent.tool.calls.total": 3,
  "agent.tokens.total": 1247,
  "agent.cost.total": 0.0031,
  "agent.loop.detected": false
}
```

## Roadmap

### Phase 1: Agent Workflow ✅ (Current)
- [x] LangGraph multi-agent workflow
- [x] Gemini integration
- [x] Mock DevOps tools
- [x] Failure scenarios
- [x] Demo runner

### Phase 2: Datadog Instrumentation (Next)
- [ ] OpenTelemetry integration
- [ ] Custom agent spans
- [ ] Structured logging
- [ ] Metric emission to Datadog

### Phase 3: Dashboards & Detection
- [ ] Agent Health Overview dashboard
- [ ] Agent Reasoning Timeline dashboard
- [ ] Cost & Efficiency dashboard
- [ ] Detection rules for loops, failures, cost spikes

### Phase 4: Intelligence Layer
- [ ] Gemini-powered failure analysis
- [ ] Auto-generated fix suggestions
- [ ] Self-healing agent mode

## Tech Stack

- **Agent Framework:** LangGraph JS
- **LLM:** Google Gemini (Vertex AI)
- **Observability:** Datadog APM, Metrics, Logs
- **Instrumentation:** OpenTelemetry + custom telemetry
- **Runtime:** Node.js

## Why This Wins

### Datadog Criteria ✅
- Heavy use of logs, metrics, traces
- Clear dashboards showing real value
- Detection rules with actionable alerts
- Enterprise-ready observability

### Google AI Criteria ✅
- Gemini used meaningfully (agent reasoning + failure analysis)
- Vertex AI integration
- Solves real-world AI ops problem

### Judge "Wow Factor" 🔥
- **Novel approach:** Agent-aware observability (not just infra)
- **Complete story:** Cost + reasoning + reliability together
- **Enterprise value:** Scalable AI agents in production
- **Differentiated:** No one else is doing this

## Demo Flow (Judges POV)

1. **Run multi-agent workflow**
   ```bash
   npm run demo:success
   ```
   Show normal operation with metrics

2. **Intentionally break it**
   ```bash
   npm run demo:loop
   ```
   Show loop detection alert

3. **Show Datadog integration** (Phase 2)
   - Dashboard highlighting issue
   - Agent trace with reasoning timeline
   - Detection rule firing

4. **Show Gemini fix** (Phase 4)
   - Gemini analyzes failure
   - Suggests prompt/logic fix
   - Rerun → success

## Elevator Pitch

> "AgentOps Copilot is Datadog for AI agents. It monitors not just uptime, but reasoning quality, cost efficiency, hallucinations, and failure patterns in agentic systems — enabling teams to trust and scale AI agents in production."

## License

MIT

## Contributing

Hackathon project for Google AI Partner Catalyst. Contributions welcome!
