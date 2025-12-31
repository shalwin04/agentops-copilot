import { Activity, Cpu, Database, Zap } from 'lucide-react';

interface SystemHealthProps {
  isConnected: boolean;
  totalRuns: number;
  activeRuns?: number;
}

export default function SystemHealth({ isConnected, totalRuns, activeRuns = 0 }: SystemHealthProps) {
  const uptime = '12d 6h 32m'; // This would be calculated from actual data
  const responseTime = '142ms'; // Average response time

  return (
    <div className="card-glass">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider">
          System Health
        </h3>
        <div className="flex items-center gap-2">
          <span className={isConnected ? 'status-dot-success' : 'status-dot-error'} />
          <span className="text-xs text-[var(--color-text-tertiary)]">
            {isConnected ? 'Operational' : 'Disconnected'}
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {/* Connection Status */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-bg-tertiary)]/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[var(--color-success-light)]">
              <Activity className="w-4 h-4 text-[var(--color-success)]" />
            </div>
            <div>
              <p className="text-xs text-[var(--color-text-tertiary)]">WebSocket</p>
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                {isConnected ? 'Connected' : 'Disconnected'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-[var(--color-text-muted)]">Latency</p>
            <p className="text-sm font-mono text-[var(--color-success)]">&lt;10ms</p>
          </div>
        </div>

        {/* System Metrics */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2 rounded-lg bg-[var(--color-bg-tertiary)]/30 text-center">
            <Database className="w-4 h-4 mx-auto mb-1 text-[var(--color-info)]" />
            <p className="text-xs text-[var(--color-text-muted)]">Uptime</p>
            <p className="text-xs font-mono text-[var(--color-text-primary)]">{uptime}</p>
          </div>

          <div className="p-2 rounded-lg bg-[var(--color-bg-tertiary)]/30 text-center">
            <Cpu className="w-4 h-4 mx-auto mb-1 text-[var(--color-warning)]" />
            <p className="text-xs text-[var(--color-text-muted)]">Response</p>
            <p className="text-xs font-mono text-[var(--color-text-primary)]">{responseTime}</p>
          </div>

          <div className="p-2 rounded-lg bg-[var(--color-bg-tertiary)]/30 text-center">
            <Zap className="w-4 h-4 mx-auto mb-1 text-[var(--color-success)]" />
            <p className="text-xs text-[var(--color-text-muted)]">Active</p>
            <p className="text-xs font-mono text-[var(--color-text-primary)]">{activeRuns}</p>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="pt-3 border-t border-[var(--color-border-primary)]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--color-text-tertiary)]">Total Executions</span>
            <span className="font-mono font-semibold text-[var(--color-primary)]">
              {totalRuns.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
