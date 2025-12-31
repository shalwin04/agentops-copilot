import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { Alert } from '../services/api';

interface AlertsPanelProps {
  alerts: Alert[];
}

export default function AlertsPanel({ alerts }: AlertsPanelProps) {
  const getIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <AlertTriangle className="w-5 h-5 text-red-500" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      default:
        return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'border-red-500 bg-red-900/20';
      case 'warning':
        return 'border-yellow-500 bg-yellow-900/20';
      default:
        return 'border-blue-500 bg-blue-900/20';
    }
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">Detection Alerts</h2>
        <span className="badge badge-error">{alerts.filter((a) => a.severity === 'critical').length} Critical</span>
      </div>

      <div className="space-y-3">
        {alerts.slice(0, 10).map((alert) => (
          <div
            key={alert.id}
            className={`p-4 rounded-lg border-l-4 ${getSeverityColor(alert.severity)}`}
          >
            <div className="flex items-start space-x-3">
              <div className="mt-0.5">{getIcon(alert.severity)}</div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold">{alert.type}</h3>
                  <span className="text-xs text-gray-400">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-sm text-gray-300 mb-2">{alert.message}</p>
                <div className="text-xs text-gray-400 bg-gray-800 rounded px-2 py-1 inline-block">
                  💡 {alert.recommendation}
                </div>
              </div>
            </div>
          </div>
        ))}

        {alerts.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            <Info className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No alerts detected. All systems operating normally.</p>
          </div>
        )}
      </div>
    </div>
  );
}
