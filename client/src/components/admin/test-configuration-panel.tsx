import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import {
  CheckCircle,
  Battery,
  Zap,
  Smartphone,
  Radio,
  Wifi,
  Mic,
  Volume2,
  Monitor,
  Camera,
  MapPin,
  Gauge,
  Vibrate,
  Settings,
  Save,
  Info,
  Shield,
  Upload,
  ClipboardCheck,
  Wrench,
  Eye,
  Speaker,
} from "lucide-react";
import { availableTests, testCategories, TestDefinition, TestCategory } from "@shared/test-definitions";

// Helper function to convert iconName to JSX Icon
const getIcon = (iconName: string) => {
  const iconMap: Record<string, any> = {
    Battery,
    Zap,
    Radio,
    Wifi,
    Mic,
    Volume2,
    Smartphone,
    Monitor,
    Camera,
    Gauge,
    MapPin,
    Vibrate,
    Shield,
    Speaker,
    Eye,
    Wrench,
  };
  const IconComponent = iconMap[iconName];
  return IconComponent ? <IconComponent className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />;
};

// Helper function to get icons for categories
const getCategoryIcon = (iconName: string) => {
  const iconMap: Record<string, any> = {
    Smartphone,
    Wifi,
    Camera,
    Gauge,
  };
  const IconComponent = iconMap[iconName];
  return IconComponent ? <IconComponent className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />;
};

export default function TestConfigurationPanel() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("configured");
  
  // État pour les tests sélectionnés
  const [selectedTests, setSelectedTests] = useState<string[]>(
    availableTests.filter(test => test.defaultEnabled).map(test => test.id)
  );
  
  // État pour le mode de diagnostic (étape 4)
  const [diagnosticMode, setDiagnosticMode] = useState<'manual' | 'app'>('manual');
  
  // État pour la validation admin
  const [requireAdminValidation, setRequireAdminValidation] = useState<boolean>(false);
  
  // Requête pour charger la configuration actuelle
  const { data: configData, isLoading } = useQuery<{
    selectedTests: string[]
    diagnosticMode?: 'manual' | 'app'
  }>({
    queryKey: ["/api/admin/test-configuration"],
  });
  
  // Requête pour charger la configuration de validation admin
  const { data: validationConfig } = useQuery<{ requireAdminValidation: boolean }>({
    queryKey: ["/api/config/require-validation"],
  });
  
  // Met à jour l'état local lorsque les données sont chargées
  useEffect(() => {
    if (configData) {
      if (configData.selectedTests) {
        setSelectedTests(configData.selectedTests);
      }
      if (configData.diagnosticMode) {
        setDiagnosticMode(configData.diagnosticMode);
      }
    }
  }, [configData]);
  
  // Met à jour l'état de validation admin
  useEffect(() => {
    if (validationConfig) {
      setRequireAdminValidation(validationConfig.requireAdminValidation);
    }
  }, [validationConfig]);
  
  // Mutation pour sauvegarder la configuration
  const saveConfigMutation = useMutation({
    mutationFn: async (config: { testIds: string[], diagnosticMode: 'manual' | 'app' }) => {
      const response = await apiRequest("POST", "/api/admin/test-configuration", config);
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Configuration sauvegardée",
        description: "La configuration des tests a été mise à jour avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/test-configuration"] });
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder la configuration des tests.",
        variant: "destructive",
      });
    },
  });
  
  // Mutation pour sauvegarder la validation admin
  const saveValidationMutation = useMutation({
    mutationFn: async (require: boolean) => {
      const response = await apiRequest("PATCH", "/api/config/require-validation", { requireAdminValidation: require });
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Configuration mise à jour",
        description: "La validation admin a été configurée avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/config/require-validation"] });
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour la configuration de validation.",
        variant: "destructive",
      });
    },
  });
  
  // Gérer le changement du switch de validation admin
  const handleValidationToggle = (checked: boolean) => {
    setRequireAdminValidation(checked);
    saveValidationMutation.mutate(checked);
  };
  
  // Gérer le changement de sélection des tests
  const handleTestSelection = (testId: string, isSelected: boolean) => {
    if (isSelected) {
      setSelectedTests(prev => [...prev, testId]);
    } else {
      setSelectedTests(prev => prev.filter(id => id !== testId));
    }
  };
  
  // Sauvegarder la configuration
  const saveConfiguration = () => {
    saveConfigMutation.mutate({ testIds: selectedTests, diagnosticMode });
  };
  
  // Sélectionner tous les tests d'une catégorie
  const selectAllInCategory = (categoryId: string, select: boolean) => {
    const testsInCategory = availableTests
      .filter(test => test.category === categoryId)
      .map(test => test.id);
    
    if (select) {
      // Ajouter tous les tests de la catégorie
      setSelectedTests(prev => Array.from(new Set([...prev, ...testsInCategory])));
    } else {
      // Retirer tous les tests de la catégorie
      setSelectedTests(prev => prev.filter(id => !testsInCategory.includes(id)));
    }
  };
  
  // Vérifier si tous les tests d'une catégorie sont sélectionnés
  const areAllCategoryTestsSelected = (categoryId: string) => {
    const categoryTests = availableTests.filter(test => test.category === categoryId);
    return categoryTests.every(test => selectedTests.includes(test.id));
  };
  
  // Vérifier si certains tests d'une catégorie sont sélectionnés
  const areSomeCategoryTestsSelected = (categoryId: string) => {
    const categoryTests = availableTests.filter(test => test.category === categoryId);
    return categoryTests.some(test => selectedTests.includes(test.id)) && 
           !categoryTests.every(test => selectedTests.includes(test.id));
  };
  
  return (
    <div className="space-y-6">
      {/* Configuration de la validation admin */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Validation manuelle des estimations</CardTitle>
              <CardDescription>
                Contrôlez si les prix doivent être validés par un admin avant d'être affichés aux clients
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3 flex-1">
              <Shield className="h-5 w-5 text-primary" />
              <div>
                <Label htmlFor="require-validation" className="font-medium cursor-pointer">
                  Validation admin obligatoire
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Si activé, les clients ne verront pas les prix tant qu'un admin ne les aura pas validés
                </p>
              </div>
            </div>
            <Switch
              id="require-validation"
              checked={requireAdminValidation}
              onCheckedChange={handleValidationToggle}
              disabled={saveValidationMutation.isPending}
              data-testid="switch-require-validation"
            />
          </div>
          
          {requireAdminValidation && (
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex gap-2">
                <Info className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-medium text-blue-800 mb-1">Workflow de validation activé</h3>
                  <p className="text-sm text-blue-700">
                    Les estimations passeront par ces étapes : <strong>Client soumet</strong> → <strong>Admin valide ou demande révision</strong> → <strong>Client voit le prix</strong>
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Configuration de l'étape 4 : Tests configurables */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Étape 4 : Configuration des tests de diagnostic</CardTitle>
              <CardDescription>
                Choisissez le mode de diagnostic pour la dernière étape d'évaluation
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <RadioGroup value={diagnosticMode} onValueChange={(value: 'manual' | 'app') => setDiagnosticMode(value)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center space-x-2 p-4 border rounded-lg hover:bg-gray-50">
                <RadioGroupItem value="manual" id="manual" />
                <Label htmlFor="manual" className="flex-1 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <ClipboardCheck className="h-5 w-5 text-blue-500" />
                    <div>
                      <div className="font-medium">Tests manuels</div>
                      <div className="text-sm text-muted-foreground">Checklist interactive des composants à vérifier</div>
                    </div>
                  </div>
                </Label>
              </div>
              <div className="flex items-center space-x-2 p-4 border rounded-lg hover:bg-gray-50">
                <RadioGroupItem value="app" id="app" />
                <Label htmlFor="app" className="flex-1 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <Upload className="h-5 w-5 text-green-500" />
                    <div>
                      <div className="font-medium">Tests avec application</div>
                      <div className="text-sm text-muted-foreground">Upload des résultats d'une app de diagnostic externe</div>
                    </div>
                  </div>
                </Label>
              </div>
            </div>
          </RadioGroup>
          
          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex gap-2">
              <Info className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-medium text-yellow-800 mb-1">Mode sélectionné : {diagnosticMode === 'manual' ? 'Tests manuels' : 'Tests avec application'}</h3>
                <p className="text-sm text-yellow-700">
                  {diagnosticMode === 'manual' 
                    ? 'Les clients devront cocher une checklist des composants fonctionnels pendant l\'évaluation.'
                    : 'Les clients devront uploader une photo des résultats de diagnostic d\'une application externe.'
                  }
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Configuration des tests fonctionnels (Étape 3)</CardTitle>
              <CardDescription>
                Sélectionnez les tests IA qui seront effectués lors de l'analyse fonctionnelle
              </CardDescription>
            </div>
            <Button 
              onClick={saveConfiguration}
              disabled={saveConfigMutation.isPending}
              className="flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {saveConfigMutation.isPending ? "Sauvegarde en cours..." : "Sauvegarder la configuration"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-lg">
            <div className="flex gap-2">
              <Info className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-medium text-blue-800 mb-1">Guide de configuration</h3>
                <p className="text-sm text-blue-700">
                  Les tests sélectionnés seront proposés aux clients lors du processus d'évaluation de leurs appareils.
                  Activez uniquement les tests pertinents pour garantir une expérience fluide et efficace.
                </p>
              </div>
            </div>
          </div>
          
          <Tabs defaultValue="byCategory" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="byCategory">Par catégorie</TabsTrigger>
              <TabsTrigger value="allTests">Tous les tests</TabsTrigger>
            </TabsList>
            
            <TabsContent value="byCategory">
              <Accordion type="multiple" className="w-full">
                {testCategories.map((category) => (
                  <AccordionItem key={category.id} value={category.id}>
                    <AccordionTrigger>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          {getCategoryIcon(category.iconName)}
                        </div>
                        <span>{category.name}</span>
                        <div className="ml-2">
                          {areAllCategoryTestsSelected(category.id) ? (
                            <Badge variant="default" className="bg-green-500">Tous sélectionnés</Badge>
                          ) : areSomeCategoryTestsSelected(category.id) ? (
                            <Badge variant="outline" className="border-amber-500 text-amber-700">Partiellement sélectionnés</Badge>
                          ) : (
                            <Badge variant="outline" className="border-gray-300 text-gray-500">Non sélectionnés</Badge>
                          )}
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="pl-10 space-y-1">
                        <div className="flex items-center space-x-2 mb-4">
                          <Checkbox 
                            id={`select-all-${category.id}`}
                            checked={areAllCategoryTestsSelected(category.id)}
                            onCheckedChange={(checked) => {
                              selectAllInCategory(category.id, checked === true);
                            }}
                          />
                          <Label
                            htmlFor={`select-all-${category.id}`}
                            className="font-medium cursor-pointer"
                          >
                            Sélectionner tous les tests {category.name.toLowerCase()}
                          </Label>
                        </div>
                        
                        <Separator className="my-4" />
                        
                        {availableTests
                          .filter(test => test.category === category.id)
                          .map(test => (
                            <div key={test.id} className="flex items-center space-x-3 py-2">
                              <Checkbox 
                                id={`test-${test.id}`}
                                checked={selectedTests.includes(test.id)}
                                onCheckedChange={(checked) => {
                                  handleTestSelection(test.id, checked === true);
                                }}
                              />
                              <div className="grid gap-1.5 leading-none">
                                <Label
                                  htmlFor={`test-${test.id}`}
                                  className="font-medium cursor-pointer flex items-center gap-2"
                                >
                                  {getIcon(test.iconName)}
                                  {test.name}
                                </Label>
                                <p className="text-sm text-muted-foreground">
                                  {test.description}
                                </p>
                              </div>
                            </div>
                          ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </TabsContent>
            
            <TabsContent value="allTests">
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {availableTests.map(test => (
                    <div 
                      key={test.id} 
                      className={`border rounded-lg p-4 ${
                        selectedTests.includes(test.id) 
                          ? 'border-primary bg-primary/5' 
                          : 'border-gray-200'
                      }`}
                    >
                      <div className="flex items-start">
                        <Checkbox 
                          id={`list-test-${test.id}`}
                          checked={selectedTests.includes(test.id)}
                          onCheckedChange={(checked) => {
                            handleTestSelection(test.id, checked === true);
                          }}
                          className="mt-1"
                        />
                        <div className="ml-3">
                          <Label
                            htmlFor={`list-test-${test.id}`}
                            className="font-medium cursor-pointer flex items-center gap-2"
                          >
                            {getIcon(test.iconName)}
                            {test.name}
                          </Label>
                          <p className="text-sm text-muted-foreground mt-1">
                            {test.description}
                          </p>
                          <div className="mt-2">
                            <Badge variant="outline" className="text-xs">
                              {testCategories.find(c => c.id === test.category)?.name}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>
          </Tabs>
          
          <div className="mt-8 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium">
                {selectedTests.length} tests activés sur {availableTests.length} disponibles
              </span>
            </div>
            
            <Button 
              onClick={saveConfiguration}
              disabled={saveConfigMutation.isPending}
              className="flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {saveConfigMutation.isPending ? "Sauvegarde en cours..." : "Sauvegarder"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}