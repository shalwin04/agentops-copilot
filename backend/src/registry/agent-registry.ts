/**
 * Agent Registry - Manages external agents connected to AgentOps
 */

export interface ExternalAgent {
  id: string;
  name: string;
  type: 'push' | 'pull';
  status: 'active' | 'inactive' | 'error';

  // Push model
  apiKey?: string;
  lastHeartbeat?: number;

  // Pull model
  metricsUrl?: string;
  tracesUrl?: string;
  pollInterval?: number;

  // Metadata
  environment: string;
  version?: string;
  description?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface AgentTelemetryEvent {
  agentId: string;
  type: 'span' | 'metric' | 'log' | 'heartbeat';
  timestamp: number;
  data: any;
}

/**
 * In-memory agent registry (replace with database in production)
 */
class AgentRegistry {
  private agents: Map<string, ExternalAgent> = new Map();
  private apiKeys: Map<string, string> = new Map(); // apiKey -> agentId

  /**
   * Register a new external agent
   */
  registerAgent(agent: Omit<ExternalAgent, 'id' | 'createdAt' | 'updatedAt' | 'status'>): ExternalAgent {
    const id = this.generateId();
    const apiKey = agent.type === 'push' ? this.generateApiKey() : undefined;

    const newAgent: ExternalAgent = {
      ...agent,
      id,
      apiKey,
      status: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this.agents.set(id, newAgent);

    if (apiKey) {
      this.apiKeys.set(apiKey, id);
    }

    return newAgent;
  }

  /**
   * Get agent by ID
   */
  getAgent(id: string): ExternalAgent | undefined {
    return this.agents.get(id);
  }

  /**
   * Get agent by API key
   */
  getAgentByApiKey(apiKey: string): ExternalAgent | undefined {
    const agentId = this.apiKeys.get(apiKey);
    return agentId ? this.agents.get(agentId) : undefined;
  }

  /**
   * Get all agents
   */
  getAllAgents(): ExternalAgent[] {
    return Array.from(this.agents.values());
  }

  /**
   * Update agent
   */
  updateAgent(id: string, updates: Partial<ExternalAgent>): ExternalAgent | null {
    const agent = this.agents.get(id);
    if (!agent) return null;

    const updatedAgent = {
      ...agent,
      ...updates,
      updatedAt: Date.now()
    };

    this.agents.set(id, updatedAgent);
    return updatedAgent;
  }

  /**
   * Delete agent
   */
  deleteAgent(id: string): boolean {
    const agent = this.agents.get(id);
    if (!agent) return false;

    if (agent.apiKey) {
      this.apiKeys.delete(agent.apiKey);
    }

    return this.agents.delete(id);
  }

  /**
   * Update agent heartbeat
   */
  heartbeat(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.lastHeartbeat = Date.now();
      agent.status = 'active';
      agent.updatedAt = Date.now();
    }
  }

  /**
   * Check for inactive agents (no heartbeat in last 5 minutes)
   */
  checkInactiveAgents(): void {
    const now = Date.now();
    const timeout = 5 * 60 * 1000; // 5 minutes

    this.agents.forEach((agent) => {
      if (agent.type === 'push' && agent.lastHeartbeat) {
        if (now - agent.lastHeartbeat > timeout) {
          agent.status = 'inactive';
        }
      }
    });
  }

  /**
   * Generate unique agent ID
   */
  private generateId(): string {
    return `agent_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Generate API key for agent authentication
   */
  private generateApiKey(): string {
    return `aops_${Math.random().toString(36).substring(2, 34)}`;
  }
}

export const agentRegistry = new AgentRegistry();

// Check for inactive agents every minute
setInterval(() => {
  agentRegistry.checkInactiveAgents();
}, 60000);
