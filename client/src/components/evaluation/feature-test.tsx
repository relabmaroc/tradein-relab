import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, ArrowRight, Camera } from 'lucide-react';
import DeviceScanAnalysis from '@/components/device-verification/device-scan-analysis';
import EnabledTestsDisplay from '@/components/evaluation/enabled-tests-display';
import { useToast } from '@/hooks/use-toast';

interface FeatureTestProps {
  onBack: () => void;
  onContinue: (checklist: Record<string, boolean>) => void;
}

// Liste des tests disponibles convertis en format checklist
const TEST_TO_CHECKLIST_MAP: Record<string, string> = {
  'Écran': 'screen-working',
  'Audio': 'audio-working',
  'Tactile': 'touchscreen-working',
  'WiFi': 'wifi-working',
  'Bluetooth': 'bluetooth-working',
  'Vibration': 'vibration-working',
  'Batterie': 'holds-charge',
  'Boutons': 'buttons-working',
  'Ports': 'ports-working'
};

export default function FeatureTest({ onBack, onContinue }: FeatureTestProps) {
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState(0);
  const [diagnosticCompleted, setDiagnosticCompleted] = useState(false);
  const { toast } = useToast();
  
  // ID fictif pour la démonstration
  const demoTradeInId = 12345;

  useEffect(() => {
    // Initialiser la checklist avec tous les éléments non cochés
    const initialChecklist: Record<string, boolean> = {};
    Object.values(TEST_TO_CHECKLIST_MAP).forEach(id => {
      initialChecklist[id] = false;
    });
    
    // Ajouter des éléments qui pourraient ne pas être dans la carte
    ['powers-on', 'case-good', 'keyboard-working', 'trackpad-working'].forEach(id => {
      initialChecklist[id] = false;
    });
    
    setChecklist(initialChecklist);
  }, []);

  useEffect(() => {
    // Calculer le pourcentage de progression
    const checkedCount = Object.values(checklist).filter(Boolean).length;
    const totalCount = Object.keys(checklist).length;
    setProgress(totalCount > 0 ? (checkedCount / totalCount) * 100 : 0);
  }, [checklist]);

  // Gérer les résultats de diagnostic
  const handleDiagnosticComplete = (diagnosticData: any) => {
    // Convertir les résultats de test en format checklist
    const newChecklist = { ...checklist };
    
    diagnosticData.testResults.forEach((test: any) => {
      const checklistKey = TEST_TO_CHECKLIST_MAP[test.name];
      if (checklistKey) {
        newChecklist[checklistKey] = test.status === 'success';
      }
    });
    
    // Par défaut, marquer l'appareil comme étant allumé s'il a complété les tests
    newChecklist['powers-on'] = true;
    
    // Mettre à jour la checklist
    setChecklist(newChecklist);
    setDiagnosticCompleted(true);
    
    toast({
      title: "Tests complétés",
      description: "Les résultats des tests ont été enregistrés avec succès."
    });
  };

  const handleContinue = () => {
    // Vérifier si au moins un test a été effectué
    const anyTestCompleted = Object.values(checklist).some(Boolean);
    
    if (!anyTestCompleted && !diagnosticCompleted) {
      toast({
        title: "Tests incomplets",
        description: "Veuillez effectuer les tests de diagnostic avant de continuer.",
        variant: "destructive"
      });
      return;
    }
    
    onContinue(checklist);
  };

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
        
        {/* Affichage des tests activés */}
        <div className="mb-6">
          <EnabledTestsDisplay 
            title="Tests qui seront effectués" 
            description="Ces tests seront exécutés lors de l'analyse de votre appareil"
          />
        </div>
        
        {/* Composant de diagnostic par scan */}
        <div className="mb-6">
          <DeviceScanAnalysis
            tradeInId={demoTradeInId}
            onComplete={handleDiagnosticComplete}
          />
        </div>
        
        <div className="mt-6 flex justify-between">
          <Button 
            variant="outline" 
            onClick={onBack}
            className="inline-flex items-center"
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
