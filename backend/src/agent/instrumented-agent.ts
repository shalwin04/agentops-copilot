/**
 * Instrumented Deployment Agent with Full Datadog Observability
 */

import { StateGraph, END, Annotation, START } from "@langchain/langgraph";
import { ChatVertexAI } from "@langchain/google-vertexai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { v4 as uuidv4 } from "uuid";
import {
  traceAgentOperation,
  AgentSpanType,
  AgentMetrics,
} from "../observability/telemetry.js";
import { AgentLogger } from "../observability/logger.js";
import type { DevOpsTools } from "../tools/devops-tools.js";

/**
 * Agent State Interface
 */
export interface AgentState {
  taskId: string;
  task: string;
  currentStep: string;
  reasoning: Array<{
    step: string;
    thought: string;
    timestamp: number;
  }>;
  decisions: Array<{
    decision: string;
    confidence: number;
    reasoning: string;
    timestamp: number;
  }>;
  toolCalls: Array<{
    tool: string;
    params?: any;
    timestamp: number;
    success: boolean;
    duration: number;
  }>;
  toolResults: any[];
  status: "running" | "completed" | "failed";
  error: string | null;
  retryCount: number;
  maxRetries: number;
  result: any;
  metrics: {
    startTime: number;
    endTime: number | null;
    totalTokens: number;
    totalCost: number;
    stepCount: number;
    toolCallCount: number;
  };
}

/**
 * State Annotation for LangGraph
 */
const AgentStateAnnotation = Annotation.Root({
  taskId: Annotation<string>,
  task: Annotation<string>,
  currentStep: Annotation<string>,
  reasoning: Annotation<
    Array<{ step: string; thought: string; timestamp: number }>
  >,
  decisions: Annotation<
    Array<{
      decision: string;
      confidence: number;
      reasoning: string;
      timestamp: number;
    }>
  >,
  toolCalls: Annotation<
    Array<{
      tool: string;
      params?: any;
      timestamp: number;
      success: boolean;
      duration: number;
    }>
  >,
  toolResults: Annotation<any[]>,
  status: Annotation<"running" | "completed" | "failed">,
  error: Annotation<string | null>,
  retryCount: Annotation<number>,
  maxRetries: Annotation<number>,
  result: Annotation<any>,
  metrics: Annotation<{
    startTime: number;
    endTime: number | null;
    totalTokens: number;
    totalCost: number;
    stepCount: number;
    toolCallCount: number;
  }>,
});

/**
 * Create initial agent state
 */
export function createInitialState(task: string): AgentState {
  const taskId = uuidv4();

  // Record agent start
  AgentMetrics.recordAgentStatus("running", taskId);

  return {
    taskId,
    task,
    currentStep: "initialize",
    reasoning: [],
    decisions: [],
    toolCalls: [],
    toolResults: [],
    status: "running",
    error: null,
    retryCount: 0,
    maxRetries: 3,
    result: null,
    metrics: {
      startTime: Date.now(),
      endTime: null,
      totalTokens: 0,
      totalCost: 0,
      stepCount: 0,
      toolCallCount: 0,
    },
  };
}

/**
 * Create Gemini LLM instance
 */
function createLLM(config: any = {}) {
  return new ChatVertexAI({
    model: config.model || "gemini-2.0-flash-exp",
    temperature: config.temperature || 0.7,
    maxOutputTokens: config.maxOutputTokens || 2048,
    topP: config.topP || 0.95,
    topK: config.topK || 40,
  });
}

/**
 * Estimate cost based on token usage
 */
function estimateCost(usageMetadata: any): number {
  const inputTokens = usageMetadata.input_tokens || 0;
  const outputTokens = usageMetadata.output_tokens || 0;

  const INPUT_COST_PER_1M = 0.075;
  const OUTPUT_COST_PER_1M = 0.3;

  return (
    (inputTokens / 1_000_000) * INPUT_COST_PER_1M +
    (outputTokens / 1_000_000) * OUTPUT_COST_PER_1M
  );
}

/**
 * Extract token usage from response (with fallback estimation)
 */
function extractTokenUsage(response: any, inputText: string): {
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  cost: number;
} {
  // Try to get actual usage metadata
  const usageMetadata =
    response.usage_metadata ||
    response.response_metadata?.usage_metadata ||
    response.response_metadata?.tokenMetadata;

  if (usageMetadata) {
    const inputTokens = usageMetadata.input_tokens || usageMetadata.promptTokenCount || 0;
    const outputTokens = usageMetadata.output_tokens || usageMetadata.candidatesTokenCount || 0;
    const totalTokens = usageMetadata.total_tokens || (inputTokens + outputTokens);

    return {
      totalTokens,
      inputTokens,
      outputTokens,
      cost: estimateCost({ input_tokens: inputTokens, output_tokens: outputTokens }),
    };
  }

  // Fallback: Estimate tokens based on text length
  // Rough estimation: ~4 characters per token
  const inputTokens = Math.ceil(inputText.length / 4);
  const outputTokens = Math.ceil((response.content?.toString() || '').length / 4);
  const totalTokens = inputTokens + outputTokens;

  return {
    totalTokens,
    inputTokens,
    outputTokens,
    cost: estimateCost({ input_tokens: inputTokens, output_tokens: outputTokens }),
  };
}

/**
 * AGENT NODE: Initialize (with instrumentation)
 */
async function initializeNode(
  state: AgentState,
  _tools: DevOpsTools,
  llm: any
): Promise<AgentState> {
  return traceAgentOperation(
    AgentSpanType.INITIALIZE,
    {
      "agent.task_id": state.taskId,
      "agent.task": state.task,
      "agent.step": "initialize",
    },
    async (span) => {
      state.currentStep = "initialize";
      state.metrics.stepCount++;

      AgentLogger.logInitialize(state.taskId, state.task);
      AgentMetrics.recordReasoningStep("initialize", state.taskId);

      const systemPrompt = `You are a DevOps deployment agent. You help deploy and manage infrastructure safely.

Available tools:
- check_infrastructure_status: Get current system state
- deploy_new_version: Deploy a new version
- verify_deployment: Check if deployment succeeded
- rollback_deployment: Revert to previous version

Your task: ${state.task}

First, explain your approach step-by-step.`;

      const inputText = `${systemPrompt}\nTask: ${state.task}\n\nWhat's your plan?`;
      const response = await llm.invoke([
        new SystemMessage(systemPrompt),
        new HumanMessage(`Task: ${state.task}\n\nWhat's your plan?`),
      ]);

      const reasoning = response.content;
      state.reasoning.push({
        step: "initialize",
        thought: reasoning,
        timestamp: Date.now(),
      });

      // Track token usage (with fallback estimation)
      const usage = extractTokenUsage(response, inputText);
      state.metrics.totalTokens += usage.totalTokens;
      state.metrics.totalCost += usage.cost;

      AgentMetrics.recordTokenUsage(
        usage.totalTokens,
        "gemini-2.0-flash-exp",
        state.taskId
      );
      AgentMetrics.recordCost(state.metrics.totalCost, state.taskId);

      span.setAttributes({
        "llm.tokens.total": usage.totalTokens,
        "llm.tokens.input": usage.inputTokens,
        "llm.tokens.output": usage.outputTokens,
        "llm.cost": usage.cost,
      });

      AgentLogger.logThink(state.taskId, "initialize", reasoning);

      return state;
    }
  );
}

/**
 * AGENT NODE: Check Status (with instrumentation)
 */
async function checkStatusNode(
  state: AgentState,
  tools: DevOpsTools,
  llm: any
): Promise<AgentState> {
  return traceAgentOperation(
    AgentSpanType.TOOL_CALL,
    {
      "agent.task_id": state.taskId,
      "agent.step": "check_status",
      "tool.name": "check_infrastructure_status",
    },
    async (span) => {
      state.currentStep = "check_status";
      state.metrics.stepCount++;

      AgentMetrics.recordReasoningStep("check_status", state.taskId);

      try {
        const startTime = Date.now();
        const result = await tools.checkStatus();
        const duration = Date.now() - startTime;

        state.toolCalls.push({
          tool: "check_infrastructure_status",
          timestamp: Date.now(),
          success: result.success,
          duration,
        });
        state.toolResults.push(result);
        state.metrics.toolCallCount++;

        // Record tool metrics
        AgentMetrics.recordToolCall(
          "check_infrastructure_status",
          result.success,
          duration,
          state.taskId
        );

        AgentLogger.logToolCall(
          state.taskId,
          "check_infrastructure_status",
          {},
          result.success,
          duration
        );

        span.setAttributes({
          "tool.success": result.success,
          "tool.duration_ms": duration,
          "tool.result": JSON.stringify(result.data),
        });

        // Agent interprets results
        const promptText = `You are analyzing infrastructure status. Interpret the results and decide next steps.\nInfrastructure status:\n${JSON.stringify(
          result.data,
          null,
          2
        )}\n\nWhat should we do next?`;

        const response = await llm.invoke([
          new SystemMessage(
            "You are analyzing infrastructure status. Interpret the results and decide next steps."
          ),
          new HumanMessage(
            `Infrastructure status:\n${JSON.stringify(
              result.data,
              null,
              2
            )}\n\nWhat should we do next?`
          ),
        ]);

        state.reasoning.push({
          step: "check_status",
          thought: response.content,
          timestamp: Date.now(),
        });

        // Track token usage (with fallback estimation)
        const usage = extractTokenUsage(response, promptText);
        state.metrics.totalTokens += usage.totalTokens;
        state.metrics.totalCost += usage.cost;

        AgentMetrics.recordTokenUsage(
          usage.totalTokens,
          "gemini-2.0-flash-exp",
          state.taskId
        );
        AgentMetrics.recordCost(state.metrics.totalCost, state.taskId);

        AgentLogger.logThink(state.taskId, "check_status", response.content);
      } catch (error: any) {
        state.error = error.message;
        state.retryCount++;

        AgentLogger.logRetry(
          state.taskId,
          error.message,
          state.retryCount,
          state.maxRetries
        );
        AgentMetrics.recordRetry(error.message, state.retryCount, state.taskId);

        span.setAttributes({
          error: true,
          "error.message": error.message,
        });
      }

      return state;
    }
  );
}

/**
 * AGENT NODE: Deploy (with instrumentation)
 */
async function deployNode(
  state: AgentState,
  tools: DevOpsTools,
  llm: any
): Promise<AgentState> {
  return traceAgentOperation(
    AgentSpanType.TOOL_CALL,
    {
      "agent.task_id": state.taskId,
      "agent.step": "deploy",
      "tool.name": "deploy_new_version",
    },
    async (span) => {
      state.currentStep = "deploy";
      state.metrics.stepCount++;

      AgentMetrics.recordReasoningStep("deploy", state.taskId);

      try {
        const versionMatch = state.task.match(/v[\d.]+/);
        const targetVersion = versionMatch ? versionMatch[0] : "v1.3.0";

        span.setAttributes({
          "deployment.version": targetVersion,
          "deployment.strategy": "rolling",
        });

        const startTime = Date.now();
        const result = await tools.deploy(targetVersion, "rolling");
        const duration = Date.now() - startTime;

        state.toolCalls.push({
          tool: "deploy_new_version",
          params: { version: targetVersion, strategy: "rolling" },
          timestamp: Date.now(),
          success: result.success,
          duration,
        });
        state.toolResults.push(result);
        state.metrics.toolCallCount++;

        AgentMetrics.recordToolCall(
          "deploy_new_version",
          result.success,
          duration,
          state.taskId
        );
        AgentLogger.logToolCall(
          state.taskId,
          "deploy_new_version",
          { version: targetVersion, strategy: "rolling" },
          result.success,
          duration
        );

        const promptText = `You just initiated a deployment. Assess the response.\nDeployment result:\n${JSON.stringify(
          result.data,
          null,
          2
        )}\n\nWhat's the status?`;

        const response = await llm.invoke([
          new SystemMessage(
            "You just initiated a deployment. Assess the response."
          ),
          new HumanMessage(
            `Deployment result:\n${JSON.stringify(
              result.data,
              null,
              2
            )}\n\nWhat's the status?`
          ),
        ]);

        state.reasoning.push({
          step: "deploy",
          thought: response.content,
          timestamp: Date.now(),
        });

        // Track token usage (with fallback estimation)
        const usage = extractTokenUsage(response, promptText);
        state.metrics.totalTokens += usage.totalTokens;
        state.metrics.totalCost += usage.cost;

        AgentMetrics.recordTokenUsage(
          usage.totalTokens,
          "gemini-2.0-flash-exp",
          state.taskId
        );
        AgentMetrics.recordCost(state.metrics.totalCost, state.taskId);

        AgentLogger.logThink(state.taskId, "deploy", response.content);
      } catch (error: any) {
        state.error = error.message;
        state.retryCount++;

        AgentLogger.logRetry(
          state.taskId,
          error.message,
          state.retryCount,
          state.maxRetries
        );
        AgentMetrics.recordRetry(error.message, state.retryCount, state.taskId);

        span.setAttributes({
          error: true,
          "error.message": error.message,
        });
      }

      return state;
    }
  );
}

/**
 * AGENT NODE: Verify (with instrumentation)
 */
async function verifyNode(
  state: AgentState,
  tools: DevOpsTools,
  llm: any
): Promise<AgentState> {
  return traceAgentOperation(
    AgentSpanType.TOOL_CALL,
    {
      "agent.task_id": state.taskId,
      "agent.step": "verify",
      "tool.name": "verify_deployment",
    },
    async (span) => {
      state.currentStep = "verify";
      state.metrics.stepCount++;

      AgentMetrics.recordReasoningStep("verify", state.taskId);

      try {
        const versionMatch = state.task.match(/v[\d.]+/);
        const targetVersion = versionMatch ? versionMatch[0] : "v1.3.0";

        const startTime = Date.now();
        const result = await tools.verify(targetVersion);
        const duration = Date.now() - startTime;

        state.toolCalls.push({
          tool: "verify_deployment",
          params: { version: targetVersion },
          timestamp: Date.now(),
          success: result.success,
          duration,
        });
        state.toolResults.push(result);
        state.metrics.toolCallCount++;

        AgentMetrics.recordToolCall(
          "verify_deployment",
          result.success,
          duration,
          state.taskId
        );
        AgentLogger.logToolCall(
          state.taskId,
          "verify_deployment",
          { version: targetVersion },
          result.success,
          duration
        );

        const promptText = `Analyze deployment verification results and make a decision.\nVerification results:\n${JSON.stringify(
          result.data,
          null,
          2
        )}\n\nIs the deployment successful?`;

        const response = await llm.invoke([
          new SystemMessage(
            "Analyze deployment verification results and make a decision."
          ),
          new HumanMessage(
            `Verification results:\n${JSON.stringify(
              result.data,
              null,
              2
            )}\n\nIs the deployment successful?`
          ),
        ]);

        const confidence = result.data.errorRate < 0.05 ? 0.95 : 0.6;
        const decision = result.success
          ? "deployment_successful"
          : "deployment_failed";

        state.reasoning.push({
          step: "verify",
          thought: response.content,
          timestamp: Date.now(),
        });

        state.decisions.push({
          decision,
          confidence,
          reasoning: response.content,
          timestamp: Date.now(),
        });

        // Record decision metrics
        AgentMetrics.recordDecisionConfidence(
          confidence,
          decision,
          state.taskId
        );
        AgentLogger.logDecision(
          state.taskId,
          decision,
          confidence,
          response.content
        );

        // Track token usage (with fallback estimation)
        const usage = extractTokenUsage(response, promptText);
        state.metrics.totalTokens += usage.totalTokens;
        state.metrics.totalCost += usage.cost;

        AgentMetrics.recordTokenUsage(
          usage.totalTokens,
          "gemini-2.0-flash-exp",
          state.taskId
        );
        AgentMetrics.recordCost(state.metrics.totalCost, state.taskId);

        span.setAttributes({
          decision: decision,
          "decision.confidence": confidence,
          "deployment.error_rate": result.data.errorRate,
          "llm.tokens.total": usage.totalTokens,
          "llm.tokens.input": usage.inputTokens,
          "llm.tokens.output": usage.outputTokens,
          "llm.cost": usage.cost,
        });
      } catch (error: any) {
        state.error = error.message;
        AgentLogger.logFail(state.taskId, error.message, 0, {});

        span.setAttributes({
          error: true,
          "error.message": error.message,
        });
      }

      return state;
    }
  );
}

/**
 * AGENT NODE: Complete
 */
async function completeNode(state: AgentState): Promise<AgentState> {
  state.currentStep = "complete";
  state.status = "completed";
  state.metrics.endTime = Date.now();

  const duration = state.metrics.endTime - state.metrics.startTime;

  state.result = {
    success: true,
    task: state.task,
    duration: `${(duration / 1000).toFixed(2)}s`,
    toolCalls: state.metrics.toolCallCount,
    totalTokens: state.metrics.totalTokens,
    estimatedCost: `$${state.metrics.totalCost.toFixed(4)}`,
    steps: state.metrics.stepCount,
  };

  AgentMetrics.recordTaskDuration(duration, "completed", state.taskId);
  AgentMetrics.recordAgentStatus("completed", state.taskId);
  AgentLogger.logComplete(state.taskId, duration, state.metrics);

  return state;
}

/**
 * AGENT NODE: Fail
 */
async function failNode(state: AgentState): Promise<AgentState> {
  state.currentStep = "failed";
  state.status = "failed";
  state.metrics.endTime = Date.now();

  const duration = state.metrics.endTime - state.metrics.startTime;

  state.result = {
    success: false,
    task: state.task,
    error: state.error,
    duration: `${(duration / 1000).toFixed(2)}s`,
    toolCalls: state.metrics.toolCallCount,
    totalTokens: state.metrics.totalTokens,
    estimatedCost: `$${state.metrics.totalCost.toFixed(4)}`,
    retries: state.retryCount,
  };

  AgentMetrics.recordTaskDuration(duration, "failed", state.taskId);
  AgentMetrics.recordAgentStatus("failed", state.taskId);
  AgentLogger.logFail(
    state.taskId,
    state.error || "Unknown error",
    duration,
    state.metrics
  );

  return state;
}

/**
 * ROUTER: Decide next step
 */
function routeNext(state: AgentState): typeof END | string {
  if (state.error && state.retryCount < state.maxRetries) {
    return "check_status";
  }

  if (state.error && state.retryCount >= state.maxRetries) {
    return "fail";
  }

  if (state.currentStep === "initialize") return "check_status";
  if (state.currentStep === "check_status") return "deploy";
  if (state.currentStep === "deploy") return "verify";
  if (state.currentStep === "verify") {
    const lastDecision = state.decisions[state.decisions.length - 1];
    return lastDecision && lastDecision.decision === "deployment_successful"
      ? "complete"
      : "complete";
  }

  return "complete";
}

/**
 * Build instrumented LangGraph workflow
 */
export function createInstrumentedAgent(tools: DevOpsTools, config: any = {}) {
  const llm = createLLM(config);

  const workflow = new StateGraph(AgentStateAnnotation);

  workflow.addNode("initialize", (state: AgentState) =>
    initializeNode(state, tools, llm)
  );
  workflow.addNode("check_status", (state: AgentState) =>
    checkStatusNode(state, tools, llm)
  );
  workflow.addNode("deploy", (state: AgentState) =>
    deployNode(state, tools, llm)
  );
  workflow.addNode("verify", (state: AgentState) =>
    verifyNode(state, tools, llm)
  );
  workflow.addNode("complete", completeNode);
  workflow.addNode("fail", failNode);

  workflow.addEdge(START, "initialize" as any);

  workflow.addConditionalEdges("initialize" as any, routeNext);
  workflow.addConditionalEdges("check_status" as any, routeNext);
  workflow.addConditionalEdges("deploy" as any, routeNext);
  workflow.addConditionalEdges("verify" as any, routeNext);

  workflow.addEdge("complete" as any, END);
  workflow.addEdge("fail" as any, END);

  return workflow.compile();
}

/**
 * Execute instrumented agent
 */
export async function runInstrumentedAgent(
  task: string,
  tools: DevOpsTools,
  config: any = {}
): Promise<AgentState> {
  const agent = createInstrumentedAgent(tools, config);
  const initialState = createInitialState(task);

  const finalState = (await agent.invoke(initialState)) as AgentState;

  // Check for loop detection
  const toolCallCounts: Record<string, number> = {};
  finalState.toolCalls.forEach((call: { tool: string }) => {
    toolCallCounts[call.tool] = (toolCallCounts[call.tool] || 0) + 1;
  });

  Object.entries(toolCallCounts).forEach(([tool, count]) => {
    if (count > 3) {
      AgentMetrics.recordLoopDetection(tool, count, finalState.taskId);
      AgentLogger.logLoopDetection(finalState.taskId, tool, count);
    }
  });

  return finalState;
}
