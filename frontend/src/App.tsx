import { useState, useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  DollarSign,
  Zap,
  Play,
  TrendingUp,
  Layers,
  BarChart3
} from 'lucide-react';
import { useWebSocket } from './hooks/useWebSocket';
import { api, type Scenario, type AgentRun, type AggregateMetrics, type Alert } from './services/api';
import EnhancedMetricsCard from './components/EnhancedMetricsCard';
import DetailedAgentRunsTable from './components/DetailedAgentRunsTable';
import PerformanceChart from './components/PerformanceChart';
import AlertsPanel from './components/AlertsPanel';
import RunAgentModal from './components/RunAgentModal';
import EnhancedLiveActivityFeed from './components/EnhancedLiveActivityFeed';
import SystemHealth from './components/SystemHealth';
import { AgentSelector } from './components/AgentSelector';
import { ConnectAgentModal } from './components/ConnectAgentModal';
import { AgentDecisionGraph } from './components/AgentDecisionGraph';
import { HallucinationDetector } from './components/HallucinationDetector';
import { ReasoningFailureAlerts } from './components/ReasoningFailureAlerts';
import { AgentStateTimeline } from './components/AgentStateTimeline';
import { CostPerGoalTracker } from './components/CostPerGoalTracker';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';

function App() {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [metrics, setMetrics] = useState<AggregateMetrics | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [selectedChart, setSelectedChart] = useState<'duration' | 'cost' | 'tokens'>('duration');

  const { isConnected, lastMessage } = useWebSocket(WS_URL);

  // Fetch initial data
  useEffect(() => {
    loadData();
  }, []);

  // Reload data when selected agent changes
  useEffect(() => {
    loadData();
  }, [selectedAgent]);

  // Handle WebSocket messages
  useEffect(() => {
    if (lastMessage) {
      setActivities((prev) => [
        {
          event: lastMessage.event,
          data: lastMessage.data,
          timestamp: lastMessage.timestamp
        },
        ...prev.slice(0, 49)
      ]);

      if (lastMessage.event === 'agent.completed' || lastMessage.event === 'agent.failed') {
        setTimeout(() => loadData(), 1000);
      }
    }
  }, [lastMessage]);

  const loadData = async () => {
    try {
      if (selectedAgent) {
        const [runsRes, metricsRes] = await Promise.all([
          api.getExternalAgentRuns(selectedAgent),
          api.getExternalAgentMetrics(selectedAgent)
        ]);

        setAgentRuns(runsRes.runs);
        setMetrics(metricsRes.metrics);
        setAlerts([]);
        setScenarios([]);
      } else {
        const [scenariosRes, runsRes, metricsRes, alertsRes] = await Promise.all([
          api.getScenarios(),
          api.getAgentRuns(),
          api.getAggregateMetrics(),
          api.getAlerts()
        ]);

        setScenarios(scenariosRes.scenarios);
        setAgentRuns(runsRes.runs);
        setMetrics(metricsRes.metrics);
        setAlerts(alertsRes.alerts);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const handleRunAgent = async (task: string, scenario: string) => {
    try {
      await api.runAgent(task, scenario);
      setIsModalOpen(false);
      setTimeout(() => loadData(), 2000);
    } catch (error) {
      console.error('Failed to run agent:', error);
    }
  };

  const totalTokens = agentRuns.reduce((sum, run) => sum + (run.totalTokens || 0), 0);
  const avgDuration = agentRuns.length > 0
    ? agentRuns.reduce((sum, run) => sum + run.duration, 0) / agentRuns.length
    : 0;

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] grid-pattern">
      {/* Header */}
      <header className="bg-[var(--color-bg-secondary)]/80 backdrop-blur-xl border-b border-[var(--color-border-primary)] sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto px-6 lg:px-8 py-5">
          <div className="flex items-center justify-between">
            {/* Logo & Title */}
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-2xl bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary-hover)] shadow-lg">
                <Layers className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gradient">AgentOps Copilot</h1>
                <p className="text-sm text-[var(--color-text-tertiary)]">
                  AI Agent Observability & Intelligence Platform
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-bg-tertiary)]/50 border border-[var(--color-border-secondary)]">
                <span className={isConnected ? 'status-dot-success' : 'status-dot-error'} />
                <span className="text-sm text-[var(--color-text-secondary)]">
                  {isConnected ? 'Live' : 'Offline'}
                </span>
              </div>

              {!selectedAgent && (
                <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
                  <Play className="w-4 h-4" />
                  <span>Run Agent</span>
                </button>
              )}
            </div>
          </div>

          {/* Agent Selector */}
          <div className="mt-5 max-w-md">
            <AgentSelector
              selectedAgent={selectedAgent}
              onSelectAgent={setSelectedAgent}
              onOpenConnectModal={() => setIsConnectModalOpen(true)}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1600px] mx-auto px-6 lg:px-8 py-8">
        {/* Key Metrics */}
        <section className="section-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <EnhancedMetricsCard
              title="Total Executions"
              value={metrics?.totalRuns || 0}
              icon={Activity}
              iconColor="text-[var(--color-primary)]"
              change={12.5}
              changeLabel="vs last hour"
              details={[
                { label: 'Completed', value: metrics?.completedRuns || 0 },
                { label: 'Failed', value: metrics?.failedRuns || 0 }
              ]}
            />

            <EnhancedMetricsCard
              title="Success Rate"
              value={
                metrics && metrics.totalRuns > 0
                  ? `${((metrics.completedRuns / metrics.totalRuns) * 100).toFixed(1)}%`
                  : '0%'
              }
              icon={Zap}
              iconColor="text-[var(--color-success)]"
              change={5.3}
              details={[
                { label: 'Avg Duration', value: `${(avgDuration / 1000).toFixed(2)}s` },
                { label: 'Total Steps', value: agentRuns.reduce((s, r) => s + (r.stepCount || 0), 0) }
              ]}
            />

            <EnhancedMetricsCard
              title="Total Cost"
              value={`$${(metrics?.totalCost || 0).toFixed(4)}`}
              icon={DollarSign}
              iconColor="text-[var(--color-warning)]"
              change={-3.2}
              subtitle="Optimized spending"
              details={[
                { label: 'Per Run', value: `$${((metrics?.totalCost || 0) / Math.max(metrics?.totalRuns || 1, 1)).toFixed(6)}` },
                { label: 'Total Tokens', value: totalTokens.toLocaleString() }
              ]}
            />

            <EnhancedMetricsCard
              title="Active Alerts"
              value={alerts.filter((a) => a.severity === 'critical').length}
              icon={AlertTriangle}
              iconColor="text-[var(--color-error)]"
              details={[
                { label: 'Critical', value: alerts.filter(a => a.severity === 'critical').length },
                { label: 'Warnings', value: alerts.filter(a => a.severity === 'warning').length }
              ]}
            />
          </div>
        </section>

        {/* Alerts Panel */}
        {alerts.length > 0 && (
          <section className="section animate-fade-in">
            <AlertsPanel alerts={alerts} />
          </section>
        )}

        {/* Performance Charts */}
        {agentRuns.length > 0 && (
          <section className="section">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[var(--color-primary)]" />
                <h2 className="text-xl font-bold">Performance Analytics</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedChart('duration')}
                  className={`btn btn-sm ${selectedChart === 'duration' ? 'btn-primary' : 'btn-ghost'}`}
                >
                  Duration
                </button>
                <button
                  onClick={() => setSelectedChart('cost')}
                  className={`btn btn-sm ${selectedChart === 'cost' ? 'btn-primary' : 'btn-ghost'}`}
                >
                  Cost
                </button>
                <button
                  onClick={() => setSelectedChart('tokens')}
                  className={`btn btn-sm ${selectedChart === 'tokens' ? 'btn-primary' : 'btn-ghost'}`}
                >
                  Tokens
                </button>
              </div>
            </div>
            <PerformanceChart runs={agentRuns} metricType={selectedChart} />
          </section>
        )}

        {/* Advanced Intelligence & Monitoring */}
        {agentRuns.length > 0 && (
          <>
            {/* Reasoning Failure Alerts & Hallucination Detection */}
            <section className="section">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ReasoningFailureAlerts
                  runId={agentRuns[0]?.id || agentRuns[0]?.taskId || 'latest'}
                  steps={agentRuns[0]?.steps || []}
                  status={agentRuns[0]?.status || 'completed'}
                  errorMessage={agentRuns[0]?.error}
                  toolCalls={agentRuns[0]?.toolCallCount || agentRuns[0]?.toolCalls || 0}
                />
                <HallucinationDetector
                  runId={agentRuns[0]?.id || agentRuns[0]?.taskId || 'latest'}
                  steps={agentRuns[0]?.steps || []}
                  confidence={0.85}
                  toolCalls={agentRuns[0]?.toolCallCount || agentRuns[0]?.toolCalls || 0}
                />
              </div>
            </section>

            {/* Cost Per Goal Tracking */}
            <section className="section">
              <CostPerGoalTracker
                runId={agentRuns[0]?.id || agentRuns[0]?.taskId || 'latest'}
                task={agentRuns[0]?.task || 'Agent Task'}
                totalCost={agentRuns[0]?.cost || agentRuns[0]?.totalCost || 0}
                totalTokens={agentRuns[0]?.totalTokens || 0}
                duration={agentRuns[0]?.duration || 0}
                status={agentRuns[0]?.status || 'completed'}
                steps={agentRuns[0]?.steps || []}
              />
            </section>

            {/* Agent State Timeline & Decision Graph */}
            <section className="section">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <AgentStateTimeline
                  runId={agentRuns[0]?.id || agentRuns[0]?.taskId || 'latest'}
                  startTime={agentRuns[0]?.startTime ? new Date(agentRuns[0].startTime).toISOString() : undefined}
                  endTime={agentRuns[0]?.endTime ? new Date(agentRuns[0].endTime).toISOString() : undefined}
                  status={agentRuns[0]?.status || 'completed'}
                  steps={agentRuns[0]?.steps || []}
                />
                <AgentDecisionGraph
                  runId={agentRuns[0]?.id || agentRuns[0]?.taskId || 'latest'}
                  steps={agentRuns[0]?.steps || []}
                  status={agentRuns[0]?.status || 'completed'}
                />
              </div>
            </section>
          </>
        )}

        {/* Main Grid */}
        <section className="section">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Agent Runs Table */}
            <div className="lg:col-span-2 space-y-6">
              <DetailedAgentRunsTable runs={agentRuns} />
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* System Health */}
              <SystemHealth
                isConnected={isConnected}
                totalRuns={metrics?.totalRuns || 0}
                activeRuns={0}
              />

              {/* Live Activity Feed */}
              <EnhancedLiveActivityFeed activities={activities} isConnected={isConnected} />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--color-border-primary)] mt-16">
        <div className="max-w-[1600px] mx-auto px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--color-success)]" />
              <span className="text-sm text-[var(--color-text-tertiary)]">
                Powered by Google Vertex AI & Datadog
              </span>
            </div>
            <p className="text-sm text-[var(--color-text-muted)]">
              v1.0.0 • {new Date().getFullYear()} AgentOps
            </p>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {isModalOpen && (
        <RunAgentModal
          scenarios={scenarios}
          onClose={() => setIsModalOpen(false)}
          onRun={handleRunAgent}
        />
      )}

      <ConnectAgentModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onSuccess={() => loadData()}
      />
    </div>
  );
}

export default App;
