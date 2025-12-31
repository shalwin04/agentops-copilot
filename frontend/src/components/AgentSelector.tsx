import { useEffect, useState } from 'react';
import { ChevronDown, Bot, Radio, Trash2, Plus } from 'lucide-react';
import { api, ExternalAgent } from '../services/api';

interface AgentSelectorProps {
  selectedAgent: string | null;
  onSelectAgent: (agentId: string | null) => void;
  onOpenConnectModal: () => void;
}

export function AgentSelector({ selectedAgent, onSelectAgent, onOpenConnectModal }: AgentSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [externalAgents, setExternalAgents] = useState<ExternalAgent[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadExternalAgents();
  }, []);

  const loadExternalAgents = async () => {
    setLoading(true);
    try {
      const result = await api.getExternalAgents();
      setExternalAgents(result.agents);
    } catch (error) {
      console.error('Failed to load external agents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAgent = async (agentId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!confirm('Are you sure you want to delete this agent? All telemetry data will be lost.')) {
      return;
    }

    try {
      await api.deleteExternalAgent(agentId);
      setExternalAgents(externalAgents.filter(a => a.id !== agentId));

      if (selectedAgent === agentId) {
        onSelectAgent(null);
      }
    } catch (error) {
      console.error('Failed to delete agent:', error);
      alert('Failed to delete agent');
    }
  };

  const getCurrentAgentName = () => {
    if (!selectedAgent) return 'Built-in Demo Agent';
    const agent = externalAgents.find(a => a.id === selectedAgent);
    return agent?.name || 'Unknown Agent';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-500';
      case 'inactive':
        return 'bg-gray-400';
      case 'error':
        return 'bg-red-500';
      default:
        return 'bg-gray-300';
    }
  };

  return (
    <div className="relative">
      {/* Selector Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full px-4 py-3 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
      >
        <div className="flex items-center space-x-3">
          <Bot className="text-blue-600" size={20} />
          <div className="text-left">
            <div className="text-sm font-medium text-gray-900">{getCurrentAgentName()}</div>
            <div className="text-xs text-gray-500">
              {selectedAgent ? 'External Agent' : 'Demo Mode'}
            </div>
          </div>
        </div>
        <ChevronDown className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} size={20} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown Menu */}
          <div className="absolute top-full mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-lg z-20 max-h-96 overflow-y-auto">
            {/* Built-in Agent */}
            <button
              onClick={() => {
                onSelectAgent(null);
                setIsOpen(false);
              }}
              className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors border-b border-gray-100 ${
                !selectedAgent ? 'bg-blue-50' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Bot className="text-blue-600" size={18} />
                  <div>
                    <div className="text-sm font-medium text-gray-900">Built-in Demo Agent</div>
                    <div className="text-xs text-gray-500">Run demo scenarios</div>
                  </div>
                </div>
                {!selectedAgent && (
                  <Radio className="text-blue-600" size={16} fill="currentColor" />
                )}
              </div>
            </button>

            {/* External Agents */}
            {loading ? (
              <div className="px-4 py-8 text-center text-gray-500">
                Loading agents...
              </div>
            ) : externalAgents.length > 0 ? (
              <div className="border-b border-gray-100">
                <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide bg-gray-50">
                  External Agents ({externalAgents.length})
                </div>
                {externalAgents.map((agent) => (
                  <button
                    key={agent.id}
                    onClick={() => {
                      onSelectAgent(agent.id);
                      setIsOpen(false);
                    }}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                      selectedAgent === agent.id ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3 flex-1">
                        <div className={`w-2 h-2 rounded-full ${getStatusColor(agent.status)}`} />
                        <div className="flex-1">
                          <div className="text-sm font-medium text-gray-900">{agent.name}</div>
                          <div className="flex items-center space-x-2 text-xs text-gray-500">
                            <span className="capitalize">{agent.type}</span>
                            <span>•</span>
                            <span>{agent.environment}</span>
                            {agent.version && (
                              <>
                                <span>•</span>
                                <span>v{agent.version}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {selectedAgent === agent.id && (
                          <Radio className="text-blue-600" size={16} fill="currentColor" />
                        )}
                        <button
                          onClick={(e) => handleDeleteAgent(agent.id, e)}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                          title="Delete agent"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-4 py-8 text-center text-gray-500 text-sm border-b border-gray-100">
                No external agents connected
              </div>
            )}

            {/* Connect New Agent Button */}
            <button
              onClick={() => {
                onOpenConnectModal();
                setIsOpen(false);
              }}
              className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors flex items-center space-x-3 text-blue-600 font-medium"
            >
              <Plus size={18} />
              <span>Connect External Agent</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
