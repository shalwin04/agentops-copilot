/**
 * Type definitions for AgentOps SDK
 */

export interface RegisterAgentRequest {
  name: string;
  type: 'push' | 'pull';
  environment?: string;
  version?: string;
  description?: string;
  tags?: string[];
  metricsUrl?: string;
  tracesUrl?: string;
  pollInterval?: number;
}

export interface RegisterAgentResponse {
  agent: {
    id: string;
    name: string;
    type: 'push' | 'pull';
    apiKey?: string;
    environment: string;
    status: string;
  };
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
}
