import React from 'react';

interface ProgressTrackerProps {
  currentStep: number;
  totalSteps: number;
  labels: string[];
  onStepClick?: (step: number) => void;
}

export default function ProgressTracker({ 
  currentStep, 
  totalSteps, 
  labels,
  onStepClick
}: ProgressTrackerProps) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between">
        <div className="w-full bg-gray-200 rounded-full h-2.5">
          <div 
            className="h-2.5 rounded-full bg-primary-600 flex items-center justify-end relative" 
            style={{ width: `${(currentStep / (totalSteps - 1)) * 100}%` }}
          ></div>
        </div>
      </div>
      <div className="flex justify-between mt-2 text-xs">
        {Array.from({ length: totalSteps }).map((_, index) => (
          <div 
            key={index}
            className={`
              w-6 h-6 rounded-full flex items-center justify-center font-semibold text-sm
              ${index <= currentStep ? 'bg-primary-600 text-white' : 'bg-gray-300 text-gray-700'}
              ${onStepClick || true ? 'cursor-pointer' : ''}
            `}
            onClick={() => (onStepClick && onStepClick(index)) || (index !== currentStep && console.log(`Step ${index} clicked`))}
          >
            {index + 1}
          </div>
        ))}
      </div>
      <div className="flex justify-between mt-1 text-xs text-gray-500">
        {labels.map((label, index) => (
          <span 
            key={index} 
            className="text-center cursor-pointer hover:text-primary-600" 
            style={{ width: '60px', marginLeft: index === 0 ? '-12px' : '', marginRight: index === labels.length - 1 ? '-12px' : '' }}
            onClick={() => (onStepClick && onStepClick(index)) || (index !== currentStep && console.log(`Step ${index} clicked from label`))}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
