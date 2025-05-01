import { Button } from '@/components/ui/button';
import { ArrowLeft, Check } from 'lucide-react';
import { ProcessingModeSelector } from '@/components/trade-in/processing-mode-selector';

interface EvaluationResultsProps {
  deviceInfo: {
    deviceType: string;
    deviceModel: string;
    serialNumber: string;
    specifications: Record<string, string>;
    condition: string;
  };
  evaluationValue: number;
  valuationFactors?: {
    baseValue: number;
    adjustments: Array<{
      factor: string;
      amount: number;
      positive: boolean;
    }>;
  };
  onBack: () => void;
  onAccept: () => void;
  onDecline: () => void;
  tradeInId?: number;
}

export default function EvaluationResults({
  deviceInfo,
  evaluationValue,
  valuationFactors,
  onBack,
  onAccept,
  onDecline,
  tradeInId
}: EvaluationResultsProps) {
  const handleProcessed = (result: any) => {
    // After processing is complete through either real-time diagnostics or admin validation
    // Call the onAccept function to proceed
    onAccept();
  };

  return (
    <div>
      <h3 className="text-lg leading-6 font-medium text-gray-900">Trade-In Evaluation Results</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Based on your device condition and current market trends, here is your trade-in offer.</p>
      </div>
      
      <div className="mt-5">
        <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
          <div className="sm:flex sm:items-center sm:justify-between">
            <div>
              <h4 className="text-xl font-bold text-gray-900">{deviceInfo.deviceModel || 'Unknown Device'}</h4>
              <p className="text-sm text-gray-500">
                {Object.entries(deviceInfo.specifications || {}).length > 0
                  ? Object.entries(deviceInfo.specifications)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(', ')
                  : 'No specifications available'}
              </p>
            </div>
            <div className="mt-4 sm:mt-0">
              <div className="inline-flex items-center px-4 py-2 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                <Check className="h-4 w-4 mr-1" />
                {deviceInfo.condition || 'Unknown'} Condition
              </div>
            </div>
          </div>
          
          <div className="mt-6">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-500">Trade-In Value:</span>
              <span className="text-3xl font-bold text-primary-600">${evaluationValue.toFixed(2)}</span>
            </div>
            
            {valuationFactors && (
              <div className="mt-4 bg-white p-4 rounded border border-gray-200">
                <h5 className="text-sm font-medium text-gray-900">Value Determination Factors:</h5>
                <ul className="mt-2 text-sm text-gray-600 space-y-1">
                  <li className="flex items-start">
                    <span className="text-green-500 font-bold mr-1">+</span>
                    <span>Base model value: ${valuationFactors.baseValue.toFixed(2)}</span>
                  </li>
                  
                  {valuationFactors.adjustments.map((adjustment, index) => (
                    <li key={index} className="flex items-start">
                      <span className={adjustment.positive ? 'text-green-500 font-bold mr-1' : 'text-red-500 font-bold mr-1'}>
                        {adjustment.positive ? '+' : '-'}
                      </span>
                      <span>
                        {adjustment.factor}: {adjustment.positive ? '+' : '-'}${Math.abs(adjustment.amount).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          
          <div className="mt-6 border-t border-gray-200 pt-4">
            <div className="flex flex-col space-y-4">
              <div className="sm:flex sm:items-center sm:justify-between">
                <p className="text-sm text-gray-500">This offer is valid for the next 7 days. Accepting the offer will generate official documentation.</p>
                <div className="mt-4 sm:mt-0 flex space-x-3">
                  <Button variant="outline" onClick={onDecline}>
                    Decline
                  </Button>
                  <Button onClick={onAccept}>
                    Accept Offer
                  </Button>
                </div>
              </div>
              
              {tradeInId && (
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mt-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-2">Processing Options</h4>
                  <p className="text-xs text-gray-500 mb-4">
                    Choose how you would like your trade-in to be processed.
                  </p>
                  <ProcessingModeSelector 
                    tradeInId={tradeInId} 
                    onProcessed={handleProcessed} 
                  />
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div className="mt-6 text-right">
          <Button 
            variant="outline"
            onClick={onBack}
            className="inline-flex items-center"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>
      </div>
    </div>
  );
}
