import React, { useMemo } from 'react';
import { DollarSign, Target, TrendingUp, TrendingDown, AlertCircle, CheckCircle2 } from 'lucide-react';

interface GoalCost {
  goalId: string;
  goalName: string;
  status: 'achieved' | 'failed' | 'in_progress';
  totalCost: number;
  tokenCost: number;
  operationCost: number;
  duration: number;
  attempts: number;
  efficiency: number;
}

interface CostPerGoalTrackerProps {
  runId: string;
  task?: string;
  totalCost: number;
  totalTokens: number;
  duration: number;
  status: string;
  steps?: Array<{
    type: string;
    data?: any;
  }>;
}

export const CostPerGoalTracker: React.FC<CostPerGoalTrackerProps> = ({
  runId,
  task = 'Unknown Task',
  totalCost,
  totalTokens,
  duration,
  status,
  steps = []
}) => {
  const goalCosts = useMemo(() => {
    const goals: GoalCost[] = [];

    // Parse main task as primary goal
    const primaryGoal: GoalCost = {
      goalId: runId,
      goalName: task.substring(0, 50) + (task.length > 50 ? '...' : ''),
      status: status === 'completed' ? 'achieved' : status === 'failed' ? 'failed' : 'in_progress',
      totalCost,
      tokenCost: totalCost * 0.85, // Estimate: ~85% of cost is tokens
      operationCost: totalCost * 0.15, // Estimate: ~15% is operations
      duration,
      attempts: 1,
      efficiency: status === 'completed' ? (totalCost > 0 ? 100 / (totalCost / 1000) : 100) : 0
    };

    goals.push(primaryGoal);

    // Extract sub-goals from steps
    const subGoals = steps.filter(s =>
      s.type?.includes('task') ||
      s.type?.includes('goal') ||
      s.type?.includes('objective')
    );

    subGoals.forEach((step, index) => {
      const stepCost = step.data?.cost || (totalCost / steps.length);
      const stepDuration = step.data?.duration || (duration / steps.length);

      goals.push({
        goalId: `sub_${index}`,
        goalName: step.data?.goal || step.data?.task || `Sub-task ${index + 1}`,
        status: step.data?.status === 'completed' ? 'achieved' : step.data?.status === 'failed' ? 'failed' : 'in_progress',
        totalCost: stepCost,
        tokenCost: stepCost * 0.85,
        operationCost: stepCost * 0.15,
        duration: stepDuration,
        attempts: step.data?.attempts || 1,
        efficiency: step.data?.status === 'completed' ? (stepCost > 0 ? 100 / (stepCost / 1000) : 100) : 0
      });
    });

    return goals;
  }, [runId, task, totalCost, totalTokens, duration, status, steps]);

  const metrics = useMemo(() => {
    const achieved = goalCosts.filter(g => g.status === 'achieved');
    const totalGoals = goalCosts.length;
    const achievedGoals = achieved.length;
    const avgCostPerGoal = totalGoals > 0 ? totalCost / totalGoals : 0;
    const avgCostPerAchievedGoal = achievedGoals > 0
      ? achieved.reduce((sum, g) => sum + g.totalCost, 0) / achievedGoals
      : 0;
    const successRate = totalGoals > 0 ? (achievedGoals / totalGoals) * 100 : 0;
    const avgEfficiency = goalCosts.length > 0
      ? goalCosts.reduce((sum, g) => sum + g.efficiency, 0) / goalCosts.length
      : 0;

    return {
      totalGoals,
      achievedGoals,
      failedGoals: goalCosts.filter(g => g.status === 'failed').length,
      inProgressGoals: goalCosts.filter(g => g.status === 'in_progress').length,
      avgCostPerGoal,
      avgCostPerAchievedGoal,
      successRate,
      avgEfficiency,
      totalCost
    };
  }, [goalCosts, totalCost]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'achieved':
        return 'border-green-500/40 bg-green-500/10 text-green-400';
      case 'failed':
        return 'border-red-500/40 bg-red-500/10 text-red-400';
      case 'in_progress':
        return 'border-amber-500/40 bg-amber-500/10 text-amber-400';
      default:
        return 'border-gray-500/40 bg-gray-500/10 text-gray-400';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'achieved':
        return CheckCircle2;
      case 'failed':
        return AlertCircle;
      default:
        return Target;
    }
  };

  const formatCost = (cost: number) => {
    // Cost is already in dollars from backend
    if (cost < 0.0001) {
      return `$${cost.toFixed(8)}`; // Show more decimals for very small costs
    }
    return `$${cost.toFixed(4)}`;
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <DollarSign className="w-5 h-5 text-emerald-400" />
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Cost-per-GOAL Tracking
          </h3>
        </div>

        {/* Total Cost Badge */}
        <div className="px-3 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10">
          <span className="text-xs font-semibold text-emerald-400">
            {formatCost(totalCost)} TOTAL
          </span>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="card-glass p-4">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-4 h-4 text-indigo-400" />
            <p className="text-xs text-[var(--color-text-tertiary)]">GOALS</p>
          </div>
          <p className="text-2xl font-bold text-[var(--color-text-primary)]">
            {metrics.totalGoals}
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
            {metrics.achievedGoals} achieved
          </p>
        </div>

        <div className="card-glass p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <p className="text-xs text-[var(--color-text-tertiary)]">AVG COST</p>
          </div>
          <p className="text-2xl font-bold text-[var(--color-text-primary)]">
            {formatCost(metrics.avgCostPerGoal)}
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
            per goal
          </p>
        </div>

        <div className="card-glass p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-green-400" />
            <p className="text-xs text-[var(--color-text-tertiary)]">SUCCESS RATE</p>
          </div>
          <p className="text-2xl font-bold text-green-400">
            {metrics.successRate.toFixed(0)}%
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
            completion rate
          </p>
        </div>

        <div className="card-glass p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-amber-400" />
            <p className="text-xs text-[var(--color-text-tertiary)]">EFFICIENCY</p>
          </div>
          <p className="text-2xl font-bold text-[var(--color-text-primary)]">
            {metrics.avgEfficiency.toFixed(0)}
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
            score
          </p>
        </div>
      </div>

      {/* Goal Breakdown */}
      <div className="space-y-3">
        <p className="text-sm text-[var(--color-text-tertiary)] font-semibold mb-3">
          GOAL BREAKDOWN
        </p>

        {goalCosts.map((goal) => {
          const StatusIcon = getStatusIcon(goal.status);

          return (
            <div
              key={goal.goalId}
              className={`
                p-4 rounded-xl border transition-all duration-300
                hover:scale-[1.01]
                ${getStatusColor(goal.status)}
              `}
            >
              <div className="flex items-start gap-3">
                <StatusIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <p className="font-semibold text-[var(--color-text-primary)] text-sm">
                      {goal.goalName}
                    </p>
                    <div className="text-right flex-shrink-0">
                      <p className="text-lg font-bold text-emerald-400">
                        {formatCost(goal.totalCost)}
                      </p>
                      <p className="text-xs text-[var(--color-text-tertiary)] capitalize">
                        {goal.status}
                      </p>
                    </div>
                  </div>

                  {/* Cost Breakdown */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="text-[var(--color-text-tertiary)] mb-1">Token Cost</p>
                      <p className="font-mono text-[var(--color-text-secondary)]">
                        {formatCost(goal.tokenCost)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--color-text-tertiary)] mb-1">Operation Cost</p>
                      <p className="font-mono text-[var(--color-text-secondary)]">
                        {formatCost(goal.operationCost)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--color-text-tertiary)] mb-1">Duration</p>
                      <p className="font-mono text-[var(--color-text-secondary)]">
                        {formatDuration(goal.duration)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--color-text-tertiary)] mb-1">Efficiency</p>
                      <div className="flex items-center gap-1">
                        {goal.efficiency > 50 ? (
                          <TrendingUp className="w-3 h-3 text-green-400" />
                        ) : (
                          <TrendingDown className="w-3 h-3 text-red-400" />
                        )}
                        <span className="font-mono text-[var(--color-text-secondary)]">
                          {goal.efficiency.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {goal.status === 'achieved' && (
                    <div className="mt-3">
                      <div className="progress-bar">
                        <div
                          className="progress-bar-fill"
                          style={{ width: '100%' }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Cost Analysis */}
      <div className="mt-6 pt-4 border-t border-[var(--color-border-primary)]">
        <p className="text-sm text-[var(--color-text-tertiary)] font-semibold mb-3">
          COST ANALYSIS
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card-glass p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-[var(--color-text-tertiary)]">Cost per Achieved Goal</p>
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl font-bold text-emerald-400">
              {formatCost(metrics.avgCostPerAchievedGoal)}
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs">
              {metrics.avgCostPerAchievedGoal < metrics.avgCostPerGoal ? (
                <>
                  <TrendingDown className="w-3 h-3 text-green-400" />
                  <span className="text-green-400">Efficient</span>
                </>
              ) : (
                <>
                  <TrendingUp className="w-3 h-3 text-amber-400" />
                  <span className="text-amber-400">Above Average</span>
                </>
              )}
            </div>
          </div>

          <div className="card-glass p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-[var(--color-text-tertiary)]">ROI Score</p>
              <Target className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-xl font-bold text-indigo-400">
              {((metrics.successRate / 100) * metrics.avgEfficiency).toFixed(0)}%
            </p>
            <p className="text-xs text-[var(--color-text-tertiary)] mt-2">
              Based on success rate × efficiency
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
