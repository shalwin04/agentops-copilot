import React, { useMemo } from 'react';
import { Clock, Play, Pause, CheckCircle2, XCircle, AlertTriangle, Zap, Brain, Wrench } from 'lucide-react';

interface TimelineEvent {
  id: string;
  timestamp: string;
  type: 'start' | 'think' | 'tool' | 'decision' | 'complete' | 'failed' | 'pause';
  label: string;
  status: 'success' | 'failed' | 'pending' | 'active';
  duration?: number;
  details?: string;
  data?: any;
}

interface AgentStateTimelineProps {
  runId: string;
  startTime?: string;
  endTime?: string;
  status: string;
  steps?: Array<{
    type: string;
    timestamp?: string;
    data?: any;
  }>;
  currentState?: string;
}

export const AgentStateTimeline: React.FC<AgentStateTimelineProps> = ({
  startTime,
  endTime,
  status,
  steps = [],
  currentState
}) => {
  const timeline = useMemo(() => {
    const events: TimelineEvent[] = [];

    // Add start event
    if (startTime) {
      events.push({
        id: 'start',
        timestamp: startTime,
        type: 'start',
        label: 'Agent Initialized',
        status: 'success',
        details: 'Agent execution started'
      });
    }

    // Process steps into timeline events
    let lastTimestamp = startTime ? new Date(startTime).getTime() : Date.now();

    steps.forEach((step, index) => {
      const stepTimestamp = step.timestamp ? new Date(step.timestamp).getTime() : Date.now();
      const duration = stepTimestamp - lastTimestamp;

      let eventType: TimelineEvent['type'] = 'tool';
      let eventLabel = step.type || 'Unknown Step';
      let eventStatus: TimelineEvent['status'] = 'success';

      // Determine event type and status
      if (step.type?.includes('think') || step.type?.includes('reason')) {
        eventType = 'think';
        eventLabel = 'Reasoning';
      } else if (step.type?.includes('tool') || step.type?.includes('action')) {
        eventType = 'tool';
        eventLabel = step.data?.tool || step.data?.action || 'Tool Execution';
      } else if (step.type?.includes('decision')) {
        eventType = 'decision';
        eventLabel = 'Decision Point';
      } else if (step.type?.includes('pause') || step.type?.includes('wait')) {
        eventType = 'pause';
        eventLabel = 'Waiting';
      }

      // Determine status
      if (step.data?.status === 'failed' || step.data?.error) {
        eventStatus = 'failed';
      } else if (step.data?.status === 'pending') {
        eventStatus = 'pending';
      } else if (currentState === `step_${index}`) {
        eventStatus = 'active';
      }

      events.push({
        id: `step_${index}`,
        timestamp: step.timestamp || new Date().toISOString(),
        type: eventType,
        label: eventLabel,
        status: eventStatus,
        duration,
        details: step.data?.message || step.data?.description,
        data: step.data
      });

      lastTimestamp = stepTimestamp;
    });

    // Add end event
    if (endTime || status === 'completed' || status === 'failed') {
      const finalTimestamp = endTime || new Date().toISOString();
      const finalDuration = new Date(finalTimestamp).getTime() - lastTimestamp;

      events.push({
        id: 'end',
        timestamp: finalTimestamp,
        type: status === 'failed' ? 'failed' : 'complete',
        label: status === 'failed' ? 'Execution Failed' : 'Execution Completed',
        status: status === 'failed' ? 'failed' : 'success',
        duration: finalDuration,
        details: status === 'failed' ? 'Agent encountered an error' : 'Agent completed successfully'
      });
    }

    return events;
  }, [steps, startTime, endTime, status, currentState]);

  const getEventIcon = (type: string, status: string) => {
    if (status === 'failed') return XCircle;
    if (status === 'active') return Zap;

    switch (type) {
      case 'start':
        return Play;
      case 'think':
        return Brain;
      case 'tool':
        return Wrench;
      case 'decision':
        return AlertTriangle;
      case 'pause':
        return Pause;
      case 'complete':
        return CheckCircle2;
      case 'failed':
        return XCircle;
      default:
        return Clock;
    }
  };

  const getEventColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'border-green-500/40 bg-green-500/10 text-green-400';
      case 'failed':
        return 'border-red-500/40 bg-red-500/10 text-red-400';
      case 'pending':
        return 'border-gray-500/40 bg-gray-500/10 text-gray-400';
      case 'active':
        return 'border-indigo-500/40 bg-indigo-500/10 text-indigo-400';
      default:
        return 'border-gray-500/40 bg-gray-500/10 text-gray-400';
    }
  };

  const getLineColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-500/30';
      case 'failed':
        return 'bg-red-500/30';
      case 'active':
        return 'bg-indigo-500/30';
      default:
        return 'bg-gray-500/30';
    }
  };

  const formatDuration = (ms?: number) => {
    if (!ms) return '';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  const totalDuration = useMemo(() => {
    if (!startTime) return 0;
    const endTimestamp = endTime || new Date().toISOString();
    return new Date(endTimestamp).getTime() - new Date(startTime).getTime();
  }, [startTime, endTime]);

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Clock className="w-5 h-5 text-indigo-400" />
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Agent State Timeline
          </h3>
        </div>

        {/* Duration Badge */}
        {totalDuration > 0 && (
          <div className="px-3 py-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10">
            <span className="text-xs font-semibold text-indigo-400">
              {formatDuration(totalDuration)} TOTAL
            </span>
          </div>
        )}
      </div>

      {/* Timeline */}
      <div className="relative space-y-6">
        {timeline.map((event, index) => {
          const Icon = getEventIcon(event.type, event.status);
          const isLast = index === timeline.length - 1;

          return (
            <div key={event.id} className="relative">
              {/* Connecting Line */}
              {!isLast && (
                <div
                  className={`absolute left-6 top-12 w-0.5 h-full ${getLineColor(event.status)}`}
                  style={{ height: 'calc(100% + 1.5rem)' }}
                />
              )}

              {/* Event Card */}
              <div className="flex items-start gap-4">
                {/* Icon Circle */}
                <div
                  className={`
                    relative z-10 w-12 h-12 rounded-full border-2
                    flex items-center justify-center flex-shrink-0
                    transition-all duration-300
                    ${getEventColor(event.status)}
                    ${event.status === 'active' ? 'animate-pulse-subtle' : ''}
                  `}
                >
                  <Icon className="w-5 h-5" />
                </div>

                {/* Event Details */}
                <div className="flex-1 min-w-0">
                  <div
                    className={`
                      p-4 rounded-xl border transition-all duration-300
                      hover:scale-[1.01]
                      ${getEventColor(event.status)}
                    `}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[var(--color-text-primary)] mb-1">
                          {event.label}
                        </p>
                        {event.details && (
                          <p className="text-sm text-[var(--color-text-secondary)]">
                            {event.details}
                          </p>
                        )}
                      </div>

                      <div className="text-right flex-shrink-0">
                        <p className="text-xs font-mono text-[var(--color-text-tertiary)]">
                          {formatTime(event.timestamp)}
                        </p>
                        {event.duration !== undefined && event.duration > 0 && (
                          <p className="text-xs font-mono text-[var(--color-text-muted)] mt-1">
                            +{formatDuration(event.duration)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Additional Data */}
                    {event.data && Object.keys(event.data).length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/10">
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {event.data.tool && (
                            <div>
                              <span className="text-[var(--color-text-tertiary)]">Tool:</span>
                              <span className="ml-2 text-[var(--color-text-secondary)] font-mono">
                                {event.data.tool}
                              </span>
                            </div>
                          )}
                          {event.data.tokens && (
                            <div>
                              <span className="text-[var(--color-text-tertiary)]">Tokens:</span>
                              <span className="ml-2 text-[var(--color-text-secondary)] font-mono">
                                {event.data.tokens.toLocaleString()}
                              </span>
                            </div>
                          )}
                          {event.data.cost && (
                            <div>
                              <span className="text-[var(--color-text-tertiary)]">Cost:</span>
                              <span className="ml-2 text-[var(--color-text-secondary)] font-mono">
                                ${event.data.cost < 0.0001 ? event.data.cost.toFixed(8) : event.data.cost.toFixed(4)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Stats */}
      <div className="mt-6 pt-4 border-t border-[var(--color-border-primary)]">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">TOTAL EVENTS</p>
            <p className="text-lg font-bold text-[var(--color-text-primary)]">
              {timeline.length}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">SUCCESSFUL</p>
            <p className="text-lg font-bold text-green-400">
              {timeline.filter(e => e.status === 'success').length}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">FAILED</p>
            <p className="text-lg font-bold text-red-400">
              {timeline.filter(e => e.status === 'failed').length}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-[var(--color-text-tertiary)] mb-1">AVG DURATION</p>
            <p className="text-lg font-bold text-[var(--color-text-primary)]">
              {timeline.length > 0
                ? formatDuration(totalDuration / timeline.length)
                : 'N/A'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
