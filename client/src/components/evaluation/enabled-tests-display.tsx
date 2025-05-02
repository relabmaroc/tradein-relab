import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ListChecks, Check, AlertCircle, Battery, Zap, Radio, Wifi, Mic, 
  Volume2, Smartphone, Monitor, Camera, RotateCcw, Fingerprint, 
  Phone, MapPin, Gauge, Vibrate, HelpCircle
} from "lucide-react";
import { Separator } from "@/components/ui/separator";

export interface EnabledTestItemProps {
  id: string;
  name: string;
  description: string;
  icon: string;
}

interface EnabledTestsDisplayProps {
  title?: string;
  description?: string;
  compact?: boolean;
}

export default function EnabledTestsDisplay({ 
  title = "Tests activés",
  description = "Ces tests seront effectués pendant l'évaluation",
  compact = false
}: EnabledTestsDisplayProps) {
  // Récupérer les tests activés depuis l'API
  const { data: enabledTestsData, isLoading } = useQuery<{
    tests: string[],
    testDetails: EnabledTestItemProps[]
  }>({
    queryKey: ["/api/evaluation/enabled-tests"],
  });

  // Icônes dynamiques selon le type de test
  const getIconComponent = (iconName: string) => {
    const iconMap: Record<string, JSX.Element> = {
      'battery': <Battery className="h-4 w-4" />,
      'zap': <Zap className="h-4 w-4" />,
      'radio': <Radio className="h-4 w-4" />,
      'wifi': <Wifi className="h-4 w-4" />,
      'mic': <Mic className="h-4 w-4" />,
      'volume-2': <Volume2 className="h-4 w-4" />,
      'smartphone': <Smartphone className="h-4 w-4" />,
      'monitor': <Monitor className="h-4 w-4" />,
      'camera': <Camera className="h-4 w-4" />,
      'rotate-ccw': <RotateCcw className="h-4 w-4" />,
      'fingerprint': <Fingerprint className="h-4 w-4" />,
      'phone': <Phone className="h-4 w-4" />,
      'map-pin': <MapPin className="h-4 w-4" />,
      'gauge': <Gauge className="h-4 w-4" />,
      'vibrate': <Vibrate className="h-4 w-4" />
    };
    
    return iconMap[iconName] || <HelpCircle className="h-4 w-4" />;
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center">
            <ListChecks className="mr-2 h-5 w-5" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-4">
            <div className="animate-spin h-6 w-6 border-2 border-primary rounded-full border-t-transparent"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!enabledTestsData?.tests || enabledTestsData.tests.length === 0) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-lg flex items-center">
            <AlertCircle className="mr-2 h-5 w-5 text-amber-500" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-gray-500 text-sm p-2">
            Aucun test n'a été configuré. Veuillez contacter l'administrateur.
          </div>
        </CardContent>
      </Card>
    );
  }

  // Récupérer les données de tests détaillées
  const testDetails = enabledTestsData.testDetails || [];
  
  // Version compacte (pour affichage dans les tableaux de bord)
  if (compact) {
    return (
      <Card className="w-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center">
            <ListChecks className="mr-2 h-5 w-5" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1">
            {testDetails.map((test: EnabledTestItemProps) => (
              <Badge key={test.id} variant="outline" className="flex items-center">
                <Check className="h-3 w-3 mr-1 text-green-500" />
                {test.name}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Version complète (pour l'écran d'évaluation)
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-lg flex items-center">
          <ListChecks className="mr-2 h-5 w-5" />
          {title}
        </CardTitle>
        <p className="text-sm text-gray-500">{description}</p>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {testDetails.map((test: EnabledTestItemProps) => (
            <div key={test.id} className="flex items-start space-x-3">
              <div className="bg-primary/10 p-2 rounded-full">
                {getIconComponent(test.icon)}
              </div>
              <div>
                <h4 className="font-medium">{test.name}</h4>
                <p className="text-sm text-gray-500">{test.description}</p>
                <Separator className="my-2" />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}