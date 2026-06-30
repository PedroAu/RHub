import React from 'react';
import { Alert } from '@/types';
import { Button } from '@/components/atoms/Button';

export const AlertBox: React.FC<Alert> = ({ type, title, description, actions }) => {
  const typeMap = {
    danger: { bg: 'bg-red-50', border: 'border-l-4 border-red-400', icon: '🔴' },
    warning: { bg: 'bg-yellow-50', border: 'border-l-4 border-yellow-400', icon: '🟡' },
    info: { bg: 'bg-blue-50', border: 'border-l-4 border-blue-400', icon: '🔵' },
    success: { bg: 'bg-green-50', border: 'border-l-4 border-green-400', icon: '🟢' },
  };

  const style = typeMap[type];

  return (
    <div className={`${style.bg} ${style.border} p-4 rounded-md mb-3 flex gap-3`}>
      <span className="text-xl">{style.icon}</span>
      <div className="flex-1">
        <h4 className="font-semibold text-gray-900 text-sm">{title}</h4>
        <p className="text-gray-700 text-sm mt-1">{description}</p>
        {actions && actions.length > 0 && (
          <div className="flex gap-2 mt-3">
            {actions.map((action, idx) => (
              <Button key={idx} variant="secondary" size="sm" onClick={action.onClick}>
                {action.label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
