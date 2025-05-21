import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface FeatureTestProps {
  onBack: () => void;
  onContinue: (checklist: Record<string, boolean>) => void;
  deviceInfo?: any;
}

export default function FeatureTest({ onBack, onContinue, deviceInfo }: FeatureTestProps) {
  const { toast } = useToast();
  const [checklist] = useState<Record<string, boolean>>({
    'screen-working': true,
    'audio-working': true,
    'wifi-working': true,
    'bluetooth-working': true,
    'holds-charge': true,
    'powers-on': true
  });

  const handleContinue = () => {
    onContinue(checklist);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Vérification des fonctionnalités</h2>
        <p className="text-muted-foreground mt-2">
          Ce module est en cours de refonte complète.
        </p>
      </div>
      
      <div className="flex justify-between pt-4">
        <Button 
          variant="outline" 
          onClick={onBack}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>
        <Button
          onClick={handleContinue}
          className="flex items-center gap-2"
        >
          Continuer
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
