import { useMemo } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Line, LineChart } from 'recharts';
import { AgentRun } from '../services/api';

interface PerformanceChartProps {
  runs: AgentRun[];
  metricType: 'duration' | 'cost' | 'tokens';
}

export default function PerformanceChart({ runs, metricType }: PerformanceChartProps) {
  const chartData = useMemo(() => {
    // Group runs by time buckets (last 10 runs)
    const recentRuns = runs.slice(0, 10).reverse();

    return recentRuns.map((run, index) => ({
      name: `Run ${index + 1}`,
      value:
        metricType === 'duration'
          ? run.duration / 1000 // Convert to seconds
          : metricType === 'cost'
          ? run.totalCost || 0 // Cost in dollars
          : run.totalTokens || 0,
      timestamp: run.startTime
    }));
  }, [runs, metricType]);

  const getMetricLabel = () => {
    switch (metricType) {
      case 'duration':
        return 'Duration (s)';
      case 'cost':
        return 'Cost ($)';
      case 'tokens':
        return 'Tokens';
    }
  };

  const getMetricColor = () => {
    switch (metricType) {
      case 'duration':
        return '#6366f1';
      case 'cost':
        return '#f59e0b';
      case 'tokens':
        return '#10b981';
    }
  };

  if (chartData.length === 0) {
    return (
      <div className="card">
        <div className="flex items-center justify-center h-64 text-[var(--color-text-muted)]">
          <p>No data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Performance Trend
          </h3>
          <p className="text-sm text-[var(--color-text-tertiary)]">
            {getMetricLabel()} over last {chartData.length} runs
          </p>
        </div>
        <div className="badge badge-neutral">
          {metricType.charAt(0).toUpperCase() + metricType.slice(1)}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.06)" />
          <XAxis
            dataKey="name"
            stroke="rgba(255, 255, 255, 0.5)"
            style={{ fontSize: '12px' }}
          />
          <YAxis stroke="rgba(255, 255, 255, 0.5)" style={{ fontSize: '12px' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border-secondary)',
              borderRadius: '12px',
              color: 'var(--color-text-primary)'
            }}
            formatter={(value: number) =>
              metricType === 'cost'
                ? value < 0.0001 ? `$${value.toFixed(8)}` : `$${value.toFixed(6)}`
                : value.toFixed(metricType === 'duration' ? 2 : 0)
            }
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={getMetricColor()}
            strokeWidth={2}
            dot={{ fill: getMetricColor(), r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
