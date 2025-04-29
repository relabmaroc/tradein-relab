import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  category: 'basic' | 'hardware';
}

interface FeatureTestProps {
  onBack: () => void;
  onContinue: (checklist: Record<string, boolean>) => void;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'powers-on',
    label: 'Device powers on',
    description: 'Device turns on and boots to operating system',
    category: 'basic',
  },
  {
    id: 'holds-charge',
    label: 'Battery holds charge',
    description: 'Battery charges and maintains power when unplugged',
    category: 'basic',
  },
  {
    id: 'screen-working',
    label: 'Screen works properly',
    description: 'Display has no dead pixels, severe scratches or cracks',
    category: 'basic',
  },
  {
    id: 'buttons-working',
    label: 'All buttons work',
    description: 'Power, volume, and other hardware buttons function',
    category: 'basic',
  },
  {
    id: 'case-good',
    label: 'Case condition',
    description: 'No severe dents, cracks or damage to exterior',
    category: 'hardware',
  },
  {
    id: 'ports-working',
    label: 'Ports function properly',
    description: 'All USB, charging and other ports work correctly',
    category: 'hardware',
  },
  {
    id: 'keyboard-working',
    label: 'Keyboard works properly',
    description: 'All keys function without sticking or issues',
    category: 'hardware',
  },
  {
    id: 'trackpad-working',
    label: 'Trackpad works properly',
    description: 'Trackpad responds correctly to gestures',
    category: 'hardware',
  },
];

export default function FeatureTest({ onBack, onContinue }: FeatureTestProps) {
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Initialize checklist with all items unchecked
    const initialChecklist: Record<string, boolean> = {};
    CHECKLIST_ITEMS.forEach(item => {
      initialChecklist[item.id] = false;
    });
    setChecklist(initialChecklist);
  }, []);

  useEffect(() => {
    // Calculate progress percentage
    const checkedCount = Object.values(checklist).filter(Boolean).length;
    const totalCount = CHECKLIST_ITEMS.length;
    setProgress(totalCount > 0 ? (checkedCount / totalCount) * 100 : 0);
  }, [checklist]);

  const handleCheckChange = (id: string, checked: boolean) => {
    setChecklist(prev => ({
      ...prev,
      [id]: checked
    }));
  };

  const handleContinue = () => {
    onContinue(checklist);
  };

  const basicItems = CHECKLIST_ITEMS.filter(item => item.category === 'basic');
  const hardwareItems = CHECKLIST_ITEMS.filter(item => item.category === 'hardware');

  return (
    <div>
      <h3 className="text-lg leading-6 font-medium text-gray-900">Feature Verification</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Please verify the following features of your device.</p>
      </div>
      
      <div className="mt-5">
        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
          <div 
            id="checklist-progress" 
            className="bg-primary-600 h-2 rounded-full" 
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <div className="text-right text-xs text-gray-500 mb-4">
          Completed: <span id="progress-percentage">{Math.round(progress)}%</span>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <h4 className="font-medium text-gray-900 mb-3">Basic Functionality</h4>
            <div className="space-y-3">
              {basicItems.map(item => (
                <div key={item.id} className="flex items-start">
                  <div className="flex items-center h-5">
                    <Checkbox
                      id={item.id}
                      checked={checklist[item.id] || false}
                      onCheckedChange={(checked) => handleCheckChange(item.id, checked === true)}
                      className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded"
                    />
                  </div>
                  <div className="ml-3 text-sm">
                    <Label htmlFor={item.id} className="font-medium text-gray-700">
                      {item.label}
                    </Label>
                    <p className="text-gray-500">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <h4 className="font-medium text-gray-900 mb-3">Hardware Condition</h4>
            <div className="space-y-3">
              {hardwareItems.map(item => (
                <div key={item.id} className="flex items-start">
                  <div className="flex items-center h-5">
                    <Checkbox
                      id={item.id}
                      checked={checklist[item.id] || false}
                      onCheckedChange={(checked) => handleCheckChange(item.id, checked === true)}
                      className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded"
                    />
                  </div>
                  <div className="ml-3 text-sm">
                    <Label htmlFor={item.id} className="font-medium text-gray-700">
                      {item.label}
                    </Label>
                    <p className="text-gray-500">{item.description}</p>
                  </div>
                </div>
              ))}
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
            onClick={handleContinue}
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
