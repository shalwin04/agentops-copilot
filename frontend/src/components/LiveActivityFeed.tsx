import { Activity, CheckCircle, XCircle, Play, Wifi, WifiOff } from 'lucide-react';

interface LiveActivityFeedProps {
  activities: any[];
  isConnected: boolean;
}

export default function LiveActivityFeed({ activities, isConnected }: LiveActivityFeedProps) {
  const getEventIcon = (event: string) => {
    switch (event) {
      case 'agent.started':
        return <Play className="w-4 h-4 text-blue-500" />;
      case 'agent.completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'agent.failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Activity className="w-4 h-4 text-gray-400" />;
    }
  };

  const formatEventName = (event: string) => {
    return event
      .split('.')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">Live Activity Feed</h2>
        <div className="flex items-center space-x-2">
          {isConnected ? (
            <>
              <Wifi className="w-4 h-4 text-green-500" />
              <span className="text-sm text-green-500">Live</span>
            </>
          ) : (
            <>
              <WifiOff className="w-4 h-4 text-red-500" />
              <span className="text-sm text-red-500">Offline</span>
            </>
          )}
        </div>
      </div>

      <div className="space-y-2 max-h-[600px] overflow-y-auto">
        {activities.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No activity yet. Run an agent to see live updates.</p>
          </div>
        ) : (
          activities.map((activity, index) => (
            <div
              key={`${activity.timestamp}-${index}`}
              className="p-3 bg-gray-700 rounded-lg border border-gray-600 hover:border-gray-500 transition-colors"
            >
              <div className="flex items-start space-x-3">
                <div className="mt-0.5">{getEventIcon(activity.event)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-sm font-semibold truncate">
                      {formatEventName(activity.event)}
                    </h3>
                    <span className="text-xs text-gray-400 ml-2 flex-shrink-0">
                      {formatTime(activity.timestamp)}
                    </span>
                  </div>
                  {activity.data && (
                    <div className="text-xs text-gray-400">
                      {activity.data.task && (
                        <p className="truncate">Task: {activity.data.task}</p>
                      )}
                      {activity.data.scenario && (
                        <p>Scenario: {activity.data.scenario}</p>
                      )}
                      {activity.data.error && (
                        <p className="text-red-400">Error: {activity.data.error}</p>
                      )}
                      {activity.data.result && (
                        <p className="text-green-400">
                          Duration: {activity.data.result.duration}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
