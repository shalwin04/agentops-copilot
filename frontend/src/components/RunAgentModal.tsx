import { useState } from 'react';
import { X, Play } from 'lucide-react';
import { Scenario } from '../services/api';

interface RunAgentModalProps {
  scenarios: Scenario[];
  onClose: () => void;
  onRun: (task: string, scenario: string) => void;
}

export default function RunAgentModal({ scenarios, onClose, onRun }: RunAgentModalProps) {
  const [task, setTask] = useState('Deploy version v1.3.0 to production with rolling deployment strategy');
  const [selectedScenario, setSelectedScenario] = useState('success');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRun(task, selectedScenario);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-700 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Run Agent</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Task Description
            </label>
            <textarea
              value={task}
              onChange={(e) => setTask(e.target.value)}
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-datadog-purple"
              rows={3}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-3">
              Select Scenario
            </label>
            <div className="space-y-3">
              {scenarios.map((scenario) => (
                <div
                  key={scenario.id}
                  className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                    selectedScenario === scenario.id
                      ? 'border-datadog-purple bg-purple-900/20'
                      : 'border-gray-600 hover:border-gray-500'
                  }`}
                  onClick={() => setSelectedScenario(scenario.id)}
                >
                  <div className="flex items-start space-x-3">
                    <input
                      type="radio"
                      name="scenario"
                      value={scenario.id}
                      checked={selectedScenario === scenario.id}
                      onChange={() => setSelectedScenario(scenario.id)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <h3 className="font-semibold mb-1">{scenario.name}</h3>
                      <p className="text-sm text-gray-400">{scenario.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              type="submit"
              className="flex-1 btn btn-primary flex items-center justify-center space-x-2"
            >
              <Play className="w-4 h-4" />
              <span>Run Agent</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 btn btn-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
