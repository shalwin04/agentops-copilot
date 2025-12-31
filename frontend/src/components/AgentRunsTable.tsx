import { Clock, DollarSign, Wrench } from 'lucide-react';
import { AgentRun } from '../services/api';

interface AgentRunsTableProps {
  runs: AgentRun[];
}

export default function AgentRunsTable({ runs }: AgentRunsTableProps) {
  const formatDuration = (ms: number) => {
    return `${(ms / 1000).toFixed(1)}s`;
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="card">
      <h2 className="text-xl font-bold mb-4">Agent Runs</h2>

      {runs.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p>No agent runs yet. Click "Run Agent" to get started.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left border-b border-gray-700">
                <th className="pb-3 font-semibold text-gray-400">Task</th>
                <th className="pb-3 font-semibold text-gray-400">Status</th>
                <th className="pb-3 font-semibold text-gray-400">Duration</th>
                <th className="pb-3 font-semibold text-gray-400">Tools</th>
                <th className="pb-3 font-semibold text-gray-400">Cost</th>
                <th className="pb-3 font-semibold text-gray-400">Time</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.taskId} className="border-b border-gray-700 last:border-0">
                  <td className="py-3 max-w-xs truncate">{run.task}</td>
                  <td className="py-3">
                    <span
                      className={`badge ${
                        run.status === 'completed'
                          ? 'badge-success'
                          : run.status === 'failed'
                          ? 'badge-error'
                          : 'badge-info'
                      }`}
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-gray-400" />
                      <span>{formatDuration(run.duration)}</span>
                    </div>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center space-x-2">
                      <Wrench className="w-4 h-4 text-gray-400" />
                      <span>{run.toolCalls}</span>
                    </div>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center space-x-2">
                      <DollarSign className="w-4 h-4 text-gray-400" />
                      <span>{run.totalCost.toFixed(4)}</span>
                    </div>
                  </td>
                  <td className="py-3 text-gray-400 text-sm">{formatTime(run.startTime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
