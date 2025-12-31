import { LucideIcon, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface EnhancedMetricsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  iconColor: string;
  change?: number; // percentage change
  changeLabel?: string;
  subtitle?: string;
  details?: { label: string; value: string | number }[];
}

export default function EnhancedMetricsCard({
  title,
  value,
  icon: Icon,
  iconColor,
  change,
  changeLabel = '  vs last hour',
  subtitle,
  details
}: EnhancedMetricsCardProps) {
  const getTrendIcon = () => {
    if (!change) return null;
    if (change > 0) return TrendingUp;
    if (change < 0) return TrendingDown;
    return Minus;
  };

  const getTrendColor = () => {
    if (!change) return '';
    if (change > 0) return 'text-[var(--color-success)]';
    if (change < 0) return 'text-[var(--color-error)]';
    return 'text-[var(--color-text-muted)]';
  };

  const TrendIcon = getTrendIcon();

  return (
    <div className="metric-card group">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <p className="stat-label mb-2">{title}</p>
          <div className="flex items-baseline gap-3">
            <h3 className="stat-value">{value}</h3>
            {change !== undefined && TrendIcon && (
              <div className={`flex items-center gap-1 ${getTrendColor()}`}>
                <TrendIcon className="w-4 h-4" />
                <span className="text-sm font-semibold">
                  {Math.abs(change).toFixed(1)}%
                </span>
              </div>
            )}
          </div>
          {(subtitle || changeLabel) && (
            <p className="stat-desc mt-1">
              {subtitle || (change !== undefined ? changeLabel : '')}
            </p>
          )}
        </div>

        {/* Icon */}
        <div className={`p-3 rounded-xl bg-[var(--color-bg-tertiary)] ${iconColor} group-hover:scale-110 transition-transform duration-300`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>

      {/* Details */}
      {details && details.length > 0 && (
        <>
          <div className="divider my-4" />
          <div className="grid grid-cols-2 gap-3">
            {details.map((detail, index) => (
              <div key={index} className="stat">
                <span className="stat-label text-[10px]">{detail.label}</span>
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {detail.value}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Hover effect overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-transparent to-[var(--color-primary)]/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-2xl pointer-events-none" />
    </div>
  );
}
