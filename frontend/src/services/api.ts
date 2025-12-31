const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export interface Scenario {
  id: string;
  name: string;
  description: string;
  config: any;
}

export interface AgentRun {
  taskId: string;
  id?: string;
  task: string;
  status: 'running' | 'completed' | 'failed';
  startTime: number;
  endTime: number | null;
  duration: number;
  toolCalls: number;
  toolCallCount?: number;
  totalCost: number;
  cost?: number;
  totalTokens?: number;
  stepCount?: number;
  steps?: Array<{
    type: string;
    timestamp?: string;
    data?: any;
  }>;
  error?: string;
}

export interface AggregateMetrics {
  totalRuns: number;
  completedRuns: number;
  failedRuns: number;
  runningRuns: number;
  totalCost: number;
  totalTokens: number;
  averageDuration: number;
}

export interface Alert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  type: string;
  message: string;
  taskId: string;
  timestamp: number;
  recommendation: string;
}

export interface ExternalAgent {
  id: string;
  name: string;
  type: 'push' | 'pull';
  status: 'active' | 'inactive' | 'error';
  environment: string;
  version?: string;
  description?: string;
  tags: string[];
  lastHeartbeat?: number;
  createdAt: number;
  updatedAt: number;
  apiKey?: string;
}

export const api = {
  async getScenarios(): Promise<{ scenarios: Scenario[] }> {
    const response = await fetch(`${API_BASE_URL}/api/scenarios`);
    return response.json();
  },

  async runAgent(task: string, scenario: string = 'success'): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/api/agent/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, scenario })
    });
    return response.json();
  },

  async getAgentRuns(): Promise<{ runs: AgentRun[] }> {
    const response = await fetch(`${API_BASE_URL}/api/agent/runs`);
    return response.json();
  },

  async getAggregateMetrics(): Promise<{ metrics: AggregateMetrics }> {
    const response = await fetch(`${API_BASE_URL}/api/metrics/aggregate`);
    return response.json();
  },

  async getAlerts(): Promise<{ alerts: Alert[] }> {
    const response = await fetch(`${API_BASE_URL}/api/alerts`);
    return response.json();
  },

  // External Agent APIs
  async getExternalAgents(): Promise<{ agents: ExternalAgent[] }> {
    const response = await fetch(`${API_BASE_URL}/api/external/agents`);
    return response.json();
  },

  async registerExternalAgent(data: {
    name: string;
    type: 'push' | 'pull';
    environment?: string;
    version?: string;
    description?: string;
    tags?: string[];
    metricsUrl?: string;
    tracesUrl?: string;
  }): Promise<{ agent: ExternalAgent }> {
    const response = await fetch(`${API_BASE_URL}/api/external/agents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return response.json();
  },

  async getExternalAgent(agentId: string): Promise<{ agent: ExternalAgent }> {
    const response = await fetch(`${API_BASE_URL}/api/external/agents/${agentId}`);
    return response.json();
  },

  async deleteExternalAgent(agentId: string): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/api/external/agents/${agentId}`, {
      method: 'DELETE'
    });
    return response.json();
  },

  async getExternalAgentRuns(agentId: string): Promise<{ runs: AgentRun[] }> {
    const response = await fetch(`${API_BASE_URL}/api/external/agents/${agentId}/runs`);
    return response.json();
  },

  async getExternalAgentMetrics(agentId: string): Promise<{ metrics: AggregateMetrics }> {
    const response = await fetch(`${API_BASE_URL}/api/external/agents/${agentId}/metrics/aggregate`);
    return response.json();
  }
};
