import { useState } from 'react';
import { X, Copy, Check, ExternalLink } from 'lucide-react';
import { api } from '../services/api';

interface ConnectAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ConnectAgentModal({ isOpen, onClose, onSuccess }: ConnectAgentModalProps) {
  const [step, setStep] = useState<'form' | 'success'>('form');
  const [agentType, setAgentType] = useState<'push' | 'pull'>('push');
  const [formData, setFormData] = useState({
    name: '',
    environment: 'production',
    version: '1.0.0',
    description: '',
    tags: '',
    metricsUrl: '',
    tracesUrl: ''
  });
  const [registeredAgent, setRegisteredAgent] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await api.registerExternalAgent({
        name: formData.name,
        type: agentType,
        environment: formData.environment,
        version: formData.version,
        description: formData.description,
        tags: formData.tags ? formData.tags.split(',').map(t => t.trim()) : [],
        metricsUrl: agentType === 'pull' ? formData.metricsUrl : undefined,
        tracesUrl: agentType === 'pull' ? formData.tracesUrl : undefined
      });

      setRegisteredAgent(result.agent);
      setStep('success');
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Failed to register agent');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    setStep('form');
    setFormData({
      name: '',
      environment: 'production',
      version: '1.0.0',
      description: '',
      tags: '',
      metricsUrl: '',
      tracesUrl: ''
    });
    setRegisteredAgent(null);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-2xl font-bold text-gray-900">
            {step === 'form' ? 'Connect External Agent' : 'Agent Registered Successfully'}
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {step === 'form' ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Agent Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Agent Type
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setAgentType('push')}
                    className={`p-4 border-2 rounded-lg text-left transition-colors ${
                      agentType === 'push'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="font-semibold text-gray-900">Push (Recommended)</div>
                    <div className="text-sm text-gray-600 mt-1">
                      Your agent sends telemetry to AgentOps
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentType('pull')}
                    className={`p-4 border-2 rounded-lg text-left transition-colors ${
                      agentType === 'pull'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="font-semibold text-gray-900">Pull</div>
                    <div className="text-sm text-gray-600 mt-1">
                      AgentOps polls your agent's metrics endpoint
                    </div>
                  </button>
                </div>
              </div>

              {/* Agent Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Agent Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="My Production Agent"
                />
              </div>

              {/* Environment */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Environment
                </label>
                <select
                  value={formData.environment}
                  onChange={(e) => setFormData({ ...formData, environment: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                  <option value="development">Development</option>
                </select>
              </div>

              {/* Version */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Version
                </label>
                <input
                  type="text"
                  value={formData.version}
                  onChange={(e) => setFormData({ ...formData, version: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="1.0.0"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Customer support agent handling refunds and returns"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="customer-support, production, critical"
                />
              </div>

              {/* Pull-specific fields */}
              {agentType === 'pull' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Metrics URL
                    </label>
                    <input
                      type="url"
                      value={formData.metricsUrl}
                      onChange={(e) => setFormData({ ...formData, metricsUrl: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="https://your-agent.com/metrics"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Traces URL
                    </label>
                    <input
                      type="url"
                      value={formData.tracesUrl}
                      onChange={(e) => setFormData({ ...formData, tracesUrl: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="https://your-agent.com/traces"
                    />
                  </div>
                </>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-800 text-sm">
                  {error}
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-400"
                >
                  {loading ? 'Registering...' : 'Register Agent'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Success Message */}
              <div className="flex items-center space-x-3 p-4 bg-green-50 border border-green-200 rounded-lg">
                <Check className="text-green-600" size={24} />
                <div>
                  <div className="font-semibold text-green-900">Agent registered successfully!</div>
                  <div className="text-sm text-green-700">
                    Your agent "{registeredAgent?.name}" is now connected.
                  </div>
                </div>
              </div>

              {/* API Key */}
              {registeredAgent?.apiKey && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    API Key (save this - it won't be shown again!)
                  </label>
                  <div className="flex items-center space-x-2">
                    <code className="flex-1 px-3 py-2 bg-gray-100 border border-gray-300 rounded-md text-sm font-mono">
                      {registeredAgent.apiKey}
                    </code>
                    <button
                      onClick={() => copyToClipboard(registeredAgent.apiKey)}
                      className="px-3 py-2 bg-gray-200 hover:bg-gray-300 rounded-md transition-colors"
                    >
                      {copied ? <Check size={20} /> : <Copy size={20} />}
                    </button>
                  </div>
                </div>
              )}

              {/* Agent Details */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                <div>
                  <div className="text-sm text-gray-600">Agent ID</div>
                  <div className="font-mono text-sm">{registeredAgent?.id}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Type</div>
                  <div className="font-semibold capitalize">{registeredAgent?.type}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Environment</div>
                  <div className="font-semibold">{registeredAgent?.environment}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Status</div>
                  <div className="font-semibold text-green-600 capitalize">{registeredAgent?.status}</div>
                </div>
              </div>

              {/* Next Steps */}
              <div className="p-4 border border-blue-200 bg-blue-50 rounded-lg">
                <div className="font-semibold text-blue-900 mb-2">Next Steps:</div>
                <ol className="list-decimal list-inside space-y-2 text-sm text-blue-800">
                  <li>Install the AgentOps SDK in your application</li>
                  <li>Initialize it with your API key</li>
                  <li>Start sending telemetry from your agent</li>
                  <li>View real-time metrics in the dashboard</li>
                </ol>
                <a
                  href="https://github.com/yourusername/agentops-sdk#readme"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1 mt-3 text-blue-600 hover:text-blue-700 font-medium"
                >
                  <span>View SDK Documentation</span>
                  <ExternalLink size={16} />
                </a>
              </div>

              {/* Close Button */}
              <div className="flex justify-end pt-4">
                <button
                  onClick={handleClose}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
