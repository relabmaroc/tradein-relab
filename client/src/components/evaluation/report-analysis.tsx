import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface ReportAnalysisProps {
  photoUrl: string | null;
  deviceInfo: {
    deviceType: string;
    deviceModel: string;
    serialNumber: string;
    specifications: Record<string, string>;
    condition: string;
  };
  valueRange: {
    min: number;
    max: number;
  };
  description: string;
  onBack: () => void;
  onContinue: () => void;
}

export default function ReportAnalysis({
  photoUrl,
  deviceInfo,
  valueRange,
  description,
  onBack,
  onContinue
}: ReportAnalysisProps) {
  return (
    <div>
      <h3 className="text-lg leading-6 font-medium text-gray-900">Report Analysis</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Our system has analyzed your trade-in document.</p>
      </div>
      
      <div className="mt-5">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="w-full lg:w-1/2">
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <div className="text-center">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Trade-in document"
                    className="mx-auto h-64 object-cover rounded"
                  />
                ) : (
                  <div className="h-64 flex items-center justify-center">
                    <p className="text-gray-400">No image available</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="w-full lg:w-1/2">
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <h4 className="font-medium text-gray-900">Document Analysis Results</h4>
              <div className="mt-3 space-y-3">
                <div>
                  <div className="flex justify-between">
                    <span className="text-sm font-medium text-gray-500">Model Identified:</span>
                    <span className="text-sm text-gray-900">{deviceInfo.deviceModel || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-sm font-medium text-gray-500">Serial Number:</span>
                    <span className="text-sm text-gray-900">{deviceInfo.serialNumber || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-sm font-medium text-gray-500">Specifications:</span>
                    <span className="text-sm text-gray-900">
                      {Object.entries(deviceInfo.specifications || {}).length > 0
                        ? Object.entries(deviceInfo.specifications)
                            .map(([key, value]) => `${key}: ${value}`)
                            .join(', ')
                        : 'No specifications detected'}
                    </span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-sm font-medium text-gray-500">Initial Assessment:</span>
                    <span className="text-sm text-gray-900">{deviceInfo.condition || 'Unknown'} condition</span>
                  </div>
                </div>
                
                <div className="pt-3 border-t border-gray-200">
                  <h5 className="text-sm font-medium text-gray-900">Estimated Market Value Range:</h5>
                  <div className="mt-1 flex justify-between items-center">
                    <div className="text-2xl font-bold text-primary-600">
                      ${valueRange.min} - ${valueRange.max}
                    </div>
                    <span className="text-xs text-gray-500">Based on current market data</span>
                  </div>
                </div>
                
                {description && (
                  <div className="pt-3 border-t border-gray-200">
                    <h5 className="text-sm font-medium text-gray-900">Device Summary:</h5>
                    <p className="mt-1 text-sm text-gray-600">{description}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        <div className="mt-6 text-right">
          <Button
            variant="outline"
            onClick={onBack}
            className="mr-3 inline-flex items-center"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            onClick={onContinue}
            className="inline-flex items-center"
          >
            Continue
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
