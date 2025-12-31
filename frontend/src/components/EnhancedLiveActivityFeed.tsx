import { Activity, CheckCircle, XCircle, Zap, Brain, Wrench } from 'lucide-react';

interface ActivityItem {
  event: string;
  data: any;
  timestamp: number;
}

interface EnhancedLiveActivityFeedProps {
  activities: ActivityItem[];
  isConnected: boolean;
}

export default function EnhancedLiveActivityFeed({
  activities,
  isConnected
}: EnhancedLiveActivityFeedProps) {
  const getEventIcon = (event: string) => {
    if (event.includes('completed')) return CheckCircle;
    if (event.includes('failed')) return XCircle;
    if (event.includes('started')) return Zap;
    if (event.includes('think')) return Brain;
    if (event.includes('tool')) return Wrench;
    return Activity;
  };

  const getEventColor = (event: string) => {
    if (event.includes('completed')) return 'text-[var(--color-success)]';
    if (event.includes('failed')) return 'text-[var(--color-error)]';
    if (event.includes('started')) return 'text-[var(--color-primary)]';
    if (event.includes('think')) return 'text-[var(--color-info)]';
    if (event.includes('tool')) return 'text-[var(--color-warning)]';
    return 'text-[var(--color-text-tertiary)]';
  };

  const getEventBgColor = (event: string) => {
    if (event.includes('completed')) return 'bg-[var(--color-success-light)]';
    if (event.includes('failed')) return 'bg-[var(--color-error-light)]';
    if (event.includes('started')) return 'bg-[var(--color-primary-light)]';
    if (event.includes('think')) return 'bg-[var(--color-info-light)]';
    if (event.includes('tool')) return 'bg-[var(--color-warning-light)]';
    return 'bg-[var(--color-bg-tertiary)]';
  };

  const formatEventName = (event: string) => {
    return event
      .split('.')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  };

  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 1000) return 'Just now';
    if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="card h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-[var(--color-primary)]" />
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Live Activity
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {isConnected ? (
            <>
              <span className="status-dot-success animate-pulse-subtle" />
              <span className="text-xs text-[var(--color-success)]">Live</span>
            </>
          ) : (
            <>
              <span className="status-dot-error" />
              <span className="text-xs text-[var(--color-error)]">Offline</span>
            </>
          )}
        </div>
      </div>

      {/* Activity List */}
      <div className="flex-1 overflow-y-auto space-y-3 -mx-6 px-6">
        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-[var(--color-text-muted)]">
            <Activity className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">No activity yet</p>
            <p className="text-xs mt-1">Waiting for events...</p>
          </div>
        ) : (
          activities.map((activity, index) => {
            const Icon = getEventIcon(activity.event);
            const eventColor = getEventColor(activity.event);
            const bgColor = getEventBgColor(activity.event);

            return (
              <div
                key={index}
                className="group flex items-start gap-3 p-3 rounded-xl bg-[var(--color-bg-tertiary)]/30 hover:bg-[var(--color-bg-tertiary)] transition-all duration-200 animate-slide-in-right"
              >
                {/* Icon */}
                <div className={`p-2 rounded-lg ${bgColor} flex-shrink-0`}>
                  <Icon className={`w-4 h-4 ${eventColor}`} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                      {formatEventName(activity.event)}
                    </p>
                    <span className="text-xs text-[var(--color-text-muted)] flex-shrink-0 ml-2">
                      {formatTime(activity.timestamp)}
                    </span>
                  </div>

                  {/* Event Data */}
                  {activity.data && (
                    <div className="text-xs text-[var(--color-text-tertiary)] space-y-1">
                      {activity.data.task && (
                        <p className="truncate">Task: {activity.data.task}</p>
                      )}
                      {activity.data.status && (
                        <span className={`badge badge-${
                          activity.data.status === 'completed' ? 'success' :
                          activity.data.status === 'failed' ? 'error' : 'info'
                        } text-[10px]`}>
                          {activity.data.status}
                        </span>
                      )}
                      {activity.data.duration && (
                        <span className="ml-2 text-[var(--color-text-muted)]">
                          {(activity.data.duration / 1000).toFixed(2)}s
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      {activities.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[var(--color-border-primary)]">
          <p className="text-xs text-center text-[var(--color-text-muted)]">
            Showing last {Math.min(activities.length, 50)} events
          </p>
        </div>
      )}
    </div>
  );
}
