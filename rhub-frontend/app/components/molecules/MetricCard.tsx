import React from 'react';
import { MetricCardData } from '@/types';

interface MetricCardProps extends MetricCardData {
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  label,
  trend,
  color = 'primary',
  onClick,
}) => {
  const colorMap = {
    primary: 'border-blue-200 bg-blue-50',
    success: 'border-green-200 bg-green-50',
    warning: 'border-yellow-200 bg-yellow-50',
    danger: 'border-red-200 bg-red-50',
    info: 'border-cyan-200 bg-cyan-50',
  };

  const trendColor = trend?.direction === 'up' ? 'text-green-600' : 'text-red-600';
  const trendIcon = trend?.direction === 'up' ? '↑' : '↓';

  return (
    <div
      onClick={onClick}
      className={`
        ${colorMap[color]}
        border rounded-xl p-6 shadow-md hover:shadow-lg
        transition-shadow duration-200
        ${onClick ? 'cursor-pointer' : ''}
      `}
    >
      <h3 className="text-sm font-medium text-gray-600 mb-2">{title}</h3>
      <div className="flex items-baseline justify-between">
        <div className="text-4xl font-bold text-gray-900">{value}</div>
        {trend && (
          <div className={`text-sm font-semibold ${trendColor}`}>
            {trendIcon} {trend.percentage}%
          </div>
        )}
      </div>
      {label && <p className="text-xs text-gray-500 mt-2">{label}</p>}
    </div>
  );
};
