import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  ArrowLeft, 
  ArrowRight, 
  Battery, 
  Wifi, 
  Volume2, 
  Smartphone, 
  Bluetooth,
  Check,
  X,
  Vibrate,
  Usb,
  Camera
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface FeatureData {
  name: string;
  icon: JSX.Element;
  status: 'pending' | 'success' | 'failure';
  details?: string;
}

interface FeatureTestProps {
  onBack: () => void;
  onContinue: (checklist: Record<string, boolean>) => void;
  deviceInfo?: any;
}

export default function FeatureTest({ onBack, onContinue, deviceInfo }: FeatureTestProps) {
  const [activeTab, setActiveTab] = useState('manual');
  const [features, setFeatures] = useState<FeatureData[]>([]);
  const [enabledTests, setEnabledTests] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [autoTestRunning, setAutoTestRunning] = useState(false);
  const { toast } = useToast();

  // Charger les tests disponibles
  useEffect(() => {
    const fetchEnabledTests = async () => {
      try {
        const response = await apiRequest('GET', '/api/evaluation/enabled-tests');
        const data = await response.json();
        setEnabledTests(data.tests || []);
        
        // Initialiser les features basées sur les tests activés
        const initialFeatures = data.tests.map((test: string) => ({
          name: formatFeatureName(test),
          icon: getFeatureIcon(test),
          status: 'pending',
          details: ''
        }));
        
        setFeatures(initialFeatures);
        setIsLoading(false);
      } catch (error) {
        console.error("Erreur lors du chargement des tests activés:", error);
        // Initialiser avec des tests par défaut en cas d'erreur
        const defaultTests = ['battery', 'screen', 'audio', 'wifi', 'bluetooth', 'vibration', 'buttons', 'usb', 'camera'];
        setEnabledTests(defaultTests);
        
        const initialFeatures = defaultTests.map(test => ({
          name: formatFeatureName(test),
          icon: getFeatureIcon(test),
          status: 'pending',
          details: ''
        }));
        
        setFeatures(initialFeatures);
        setIsLoading(false);
      }
    };
    
    fetchEnabledTests();
  }, []);

  // Mise à jour du pourcentage de progression
  useEffect(() => {
    if (features.length === 0) return;
    
    const completed = features.filter(f => f.status !== 'pending').length;
    const percentage = Math.round((completed / features.length) * 100);
    setProgress(percentage);
  }, [features]);

  // Formater le nom de la fonctionnalité
  const formatFeatureName = (name: string): string => {
    const nameMap: Record<string, string> = {
      'battery': 'Batterie',
      'screen': 'Écran',
      'audio': 'Audio',
      'wifi': 'WiFi',
      'bluetooth': 'Bluetooth',
      'vibration': 'Vibration',
      'buttons': 'Boutons',
      'usb': 'Ports USB',
      'camera': 'Caméra'
    };
    
    return nameMap[name] || name.charAt(0).toUpperCase() + name.slice(1);
  };

  // Obtenir l'icône pour chaque fonctionnalité
  const getFeatureIcon = (name: string): JSX.Element => {
    const iconMap: Record<string, JSX.Element> = {
      'battery': <Battery className="h-5 w-5" />,
      'screen': <Smartphone className="h-5 w-5" />,
      'audio': <Volume2 className="h-5 w-5" />,
      'wifi': <Wifi className="h-5 w-5" />,
      'bluetooth': <Bluetooth className="h-5 w-5" />,
      'vibration': <Vibrate className="h-5 w-5" />,
      'buttons': <Smartphone className="h-5 w-5" />,
      'usb': <Usb className="h-5 w-5" />,
      'camera': <Camera className="h-5 w-5" />
    };
    
    return iconMap[name] || <Smartphone className="h-5 w-5" />;
  };

  // Mettre à jour le statut d'une fonctionnalité
  const updateFeatureStatus = (name: string, status: 'success' | 'failure', details?: string) => {
    setFeatures(prev => 
      prev.map(feature => 
        feature.name === formatFeatureName(name) 
          ? { ...feature, status, details: details || feature.details } 
          : feature
      )
    );
  };

  // Convertir les features en checklist pour continuer
  const convertToChecklist = (): Record<string, boolean> => {
    const checklist: Record<string, boolean> = {};
    
    features.forEach(feature => {
      const key = feature.name.toLowerCase().replace(/\s+/g, '-') + '-working';
      checklist[key] = feature.status === 'success';
    });
    
    // Ajouter des éléments supplémentaires
    checklist['powers-on'] = true;
    
    return checklist;
  };

  // Lancer les tests automatiques
  const startAutoTests = async () => {
    setAutoTestRunning(true);
    
    // Simuler des tests automatiques
    const testDelay = 1500; // 1.5 secondes par test
    
    for (const feature of features) {
      const normalizedName = feature.name.toLowerCase().replace(/\s+/g, '-');
      
      // Simulation du test en cours
      await new Promise(resolve => setTimeout(resolve, testDelay));
      
      // Simuler un résultat aléatoire (80% de réussite)
      const success = Math.random() > 0.2;
      updateFeatureStatus(
        normalizedName, 
        success ? 'success' : 'failure',
        success ? 'Test réussi' : 'Problème détecté'
      );
    }
    
    setAutoTestRunning(false);
    toast({
      title: "Tests automatiques terminés",
      description: "Tous les tests ont été effectués. Veuillez vérifier les résultats."
    });
  };

  // Gérer la soumission manuelle d'un test
  const handleManualTestSubmit = (name: string, result: boolean) => {
    updateFeatureStatus(
      name,
      result ? 'success' : 'failure',
      result ? 'Test validé manuellement' : 'Problème signalé manuellement'
    );
    
    toast({
      title: result ? "Test réussi" : "Problème signalé",
      description: `${formatFeatureName(name)}: ${result ? 'Fonctionnalité validée' : 'Problème enregistré'}`
    });
  };

  // Gérer la continuation
  const handleContinue = () => {
    const checklist = convertToChecklist();
    
    // Vérifier si au moins un test a été effectué
    const anyTestCompleted = features.some(f => f.status !== 'pending');
    
    if (!anyTestCompleted) {
      toast({
        title: "Tests incomplets",
        description: "Veuillez effectuer au moins un test avant de continuer.",
        variant: "destructive"
      });
      return;
    }
    
    onContinue(checklist);
  };

  // Afficher un statut visuel
  const StatusBadge = ({ status }: { status: 'pending' | 'success' | 'failure' }) => {
    if (status === 'pending') {
      return <Badge variant="outline">En attente</Badge>;
    } else if (status === 'success') {
      return <Badge className="bg-green-100 text-green-800">Fonctionnel</Badge>;
    } else {
      return <Badge variant="destructive">Défectueux</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Vérification des fonctionnalités</h2>
        <p className="text-muted-foreground mt-2">
          Vérifiez le bon fonctionnement des composants principaux de l'appareil
        </p>
      </div>
      
      <div className="flex justify-between items-center">
        <div className="space-y-1">
          <p className="text-sm font-medium">Progression</p>
          <Progress value={progress} className="w-[250px]" />
        </div>
        <div>
          <p className="text-sm font-medium text-right">{progress}% complété</p>
        </div>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="manual">Test manuel</TabsTrigger>
          <TabsTrigger value="auto">Test automatique</TabsTrigger>
        </TabsList>
        
        <TabsContent value="manual" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {features.map((feature, index) => (
              <Card key={index} className="overflow-hidden">
                <CardHeader className="pb-3 flex flex-row justify-between items-center">
                  <div className="flex items-center space-x-2">
                    {feature.icon}
                    <CardTitle className="text-lg">{feature.name}</CardTitle>
                  </div>
                  <StatusBadge status={feature.status} />
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {feature.status === 'pending' 
                        ? `Vérifiez que ${feature.name.toLowerCase()} fonctionne correctement.`
                        : feature.details}
                    </p>
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`test-${index}`}>Fonctionne correctement?</Label>
                      <div className="flex space-x-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => handleManualTestSubmit(feature.name.toLowerCase(), false)}
                          className="flex items-center gap-1"
                        >
                          <X className="h-4 w-4 text-red-500" />
                          Non
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => handleManualTestSubmit(feature.name.toLowerCase(), true)}
                          className="flex items-center gap-1"
                        >
                          <Check className="h-4 w-4 text-green-500" />
                          Oui
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
        
        <TabsContent value="auto" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Tests automatiques</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md bg-muted p-4">
                <div className="flex items-start space-x-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      Diagnostic des fonctionnalités
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Lance une série de tests pour vérifier l'état des composants principaux de l'appareil.
                      {autoTestRunning && ' Tests en cours d\'exécution...'}
                    </p>
                  </div>
                  <Button 
                    variant="default" 
                    disabled={autoTestRunning}
                    onClick={startAutoTests}
                  >
                    Lancer les tests
                  </Button>
                </div>
                
                {autoTestRunning && (
                  <div className="mt-4">
                    <p className="text-sm mb-2">Tests en cours...</p>
                    <Progress value={progress} className="w-full" />
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                {features.map((feature, index) => (
                  <div key={index} className="flex items-center justify-between p-2 border rounded-md">
                    <div className="flex items-center space-x-2">
                      {feature.icon}
                      <span>{feature.name}</span>
                    </div>
                    <StatusBadge status={feature.status} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      <div className="flex justify-between pt-4">
        <Button 
          variant="outline" 
          onClick={onBack}
          className="flex items-center"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
        <Button
          onClick={handleContinue}
          className="flex items-center"
        >
          Continuer
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
