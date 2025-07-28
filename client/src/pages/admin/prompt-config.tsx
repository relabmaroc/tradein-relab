import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { ArrowLeft, Save, Plus, X, Settings, Code, Eye, TestTube } from "lucide-react";
import { Link } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface PricingCondition {
  id: string;
  condition: string;
  discount: number;
  description: string;
}

interface PromptConfig {
  id: number;
  name: string;
  prompt: string;
  isActive: boolean;
  pricingConditions: PricingCondition[];
  gradeMapping: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_GRADE_MAPPING = {
  "A+": 0,
  "A": 5,
  "B": 15,
  "C": 30,
  "D": 50
};

export default function PromptConfig() {
  const { toast } = useToast();
  const [selectedPrompt, setSelectedPrompt] = useState<PromptConfig | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newCondition, setNewCondition] = useState({ condition: "", discount: 0, description: "" });
  const [testImage, setTestImage] = useState<File | null>(null);
  const [testResult, setTestResult] = useState<any>(null);

  // Fetch prompt configurations
  const { data: prompts, isLoading } = useQuery({
    queryKey: ['/api/admin/prompt-configs'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/admin/prompt-configs');
      return response.json();
    }
  });

  // Create or update prompt mutation
  const savePromptMutation = useMutation({
    mutationFn: async (promptData: Partial<PromptConfig>) => {
      const method = promptData.id ? 'PUT' : 'POST';
      const url = promptData.id ? `/api/admin/prompt-configs/${promptData.id}` : '/api/admin/prompt-configs';
      const response = await apiRequest(method, url, promptData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/prompt-configs'] });
      toast({
        title: "Configuration sauvegardée",
        description: "La configuration du prompt a été mise à jour avec succès",
      });
      setIsEditing(false);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de sauvegarder la configuration",
        variant: "destructive",
      });
    }
  });

  // Test prompt mutation
  const testPromptMutation = useMutation({
    mutationFn: async ({ promptId, imageFile }: { promptId: number; imageFile: File }) => {
      const formData = new FormData();
      formData.append('image', imageFile);
      
      const response = await fetch(`/api/admin/prompt-configs/${promptId}/test`, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Erreur lors du test du prompt');
      }
      
      return response.json();
    },
    onSuccess: (result) => {
      setTestResult(result);
      toast({
        title: "Test réussi",
        description: "Le prompt a été testé avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de test",
        description: error.message || "Impossible de tester le prompt",
        variant: "destructive",
      });
    }
  });

  const handleAddCondition = () => {
    if (!selectedPrompt || !newCondition.condition.trim()) return;

    const condition: PricingCondition = {
      id: Date.now().toString(),
      ...newCondition
    };

    setSelectedPrompt({
      ...selectedPrompt,
      pricingConditions: [...selectedPrompt.pricingConditions, condition]
    });

    setNewCondition({ condition: "", discount: 0, description: "" });
  };

  const handleRemoveCondition = (conditionId: string) => {
    if (!selectedPrompt) return;

    setSelectedPrompt({
      ...selectedPrompt,
      pricingConditions: selectedPrompt.pricingConditions.filter(c => c.id !== conditionId)
    });
  };

  const handleSave = () => {
    if (!selectedPrompt) return;
    savePromptMutation.mutate(selectedPrompt);
  };

  const handleTestPrompt = () => {
    if (!selectedPrompt || !testImage) return;
    testPromptMutation.mutate({ promptId: selectedPrompt.id, imageFile: testImage });
  };

  const createNewPrompt = () => {
    const newPrompt: PromptConfig = {
      id: 0,
      name: "Nouveau prompt",
      prompt: "",
      isActive: false,
      pricingConditions: [],
      gradeMapping: { ...DEFAULT_GRADE_MAPPING },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setSelectedPrompt(newPrompt);
    setIsEditing(true);
  };

  useEffect(() => {
    if (prompts && prompts.length > 0 && !selectedPrompt) {
      setSelectedPrompt(prompts.find((p: PromptConfig) => p.isActive) || prompts[0]);
    }
  }, [prompts, selectedPrompt]);

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center gap-4 mb-6">
          <Link href="/admin/dashboard" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Retour au dashboard admin
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Configuration des Prompts Google AI</h1>
            <p className="text-muted-foreground">
              Configurez les prompts d'analyse pour récupérer les conditions de prix et décotes
            </p>
          </div>
          <Button onClick={createNewPrompt} className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Nouveau prompt
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Liste des prompts */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Prompts configurés
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {prompts?.map((prompt: PromptConfig) => (
                  <div
                    key={prompt.id}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedPrompt?.id === prompt.id
                        ? 'bg-primary/10 border-primary'
                        : 'hover:bg-muted'
                    }`}
                    onClick={() => setSelectedPrompt(prompt)}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{prompt.name}</span>
                      {prompt.isActive && (
                        <Badge variant="default" className="text-xs">Actif</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {prompt.pricingConditions.length} conditions
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Configuration du prompt sélectionné */}
          <div className="lg:col-span-2">
            {selectedPrompt ? (
              <Tabs defaultValue="prompt" className="space-y-4">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="prompt" className="flex items-center gap-2">
                    <Code className="h-4 w-4" />
                    Prompt
                  </TabsTrigger>
                  <TabsTrigger value="conditions" className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Conditions
                  </TabsTrigger>
                  <TabsTrigger value="grades" className="flex items-center gap-2">
                    <Badge className="h-4 w-4" />
                    Grades
                  </TabsTrigger>
                  <TabsTrigger value="test" className="flex items-center gap-2">
                    <TestTube className="h-4 w-4" />
                    Test
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="prompt">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle>Configuration du prompt</CardTitle>
                          <CardDescription>
                            Définissez le prompt d'analyse pour Google AI
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                          {!isEditing ? (
                            <Button onClick={() => setIsEditing(true)} variant="outline">
                              <Settings className="h-4 w-4 mr-2" />
                              Modifier
                            </Button>
                          ) : (
                            <div className="flex gap-2">
                              <Button onClick={() => setIsEditing(false)} variant="outline">
                                Annuler
                              </Button>
                              <Button onClick={handleSave} disabled={savePromptMutation.isPending}>
                                <Save className="h-4 w-4 mr-2" />
                                Sauvegarder
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Nom du prompt</Label>
                        <Input
                          id="name"
                          value={selectedPrompt.name}
                          onChange={(e) => setSelectedPrompt({ ...selectedPrompt, name: e.target.value })}
                          disabled={!isEditing}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="prompt">Contenu du prompt</Label>
                        <Textarea
                          id="prompt"
                          value={selectedPrompt.prompt}
                          onChange={(e) => setSelectedPrompt({ ...selectedPrompt, prompt: e.target.value })}
                          disabled={!isEditing}
                          rows={15}
                          className="font-mono text-sm"
                          placeholder="Écrivez votre prompt d'analyse ici..."
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <Label htmlFor="active">Prompt actif</Label>
                        <Select
                          value={selectedPrompt.isActive ? "true" : "false"}
                          onValueChange={(value) => setSelectedPrompt({ ...selectedPrompt, isActive: value === "true" })}
                          disabled={!isEditing}
                        >
                          <SelectTrigger className="w-32">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="true">Oui</SelectItem>
                            <SelectItem value="false">Non</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="conditions">
                  <Card>
                    <CardHeader>
                      <CardTitle>Conditions de prix et décotes</CardTitle>
                      <CardDescription>
                        Définissez les conditions qui influencent le prix final
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Ajouter une nouvelle condition */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 p-4 border rounded-lg">
                        <Input
                          placeholder="Condition (ex: Écran fissuré)"
                          value={newCondition.condition}
                          onChange={(e) => setNewCondition({ ...newCondition, condition: e.target.value })}
                        />
                        <Input
                          type="number"
                          placeholder="Décote (%)"
                          value={newCondition.discount}
                          onChange={(e) => setNewCondition({ ...newCondition, discount: Number(e.target.value) })}
                        />
                        <Input
                          placeholder="Description"
                          value={newCondition.description}
                          onChange={(e) => setNewCondition({ ...newCondition, description: e.target.value })}
                        />
                        <Button onClick={handleAddCondition} className="flex items-center gap-2">
                          <Plus className="h-4 w-4" />
                          Ajouter
                        </Button>
                      </div>

                      {/* Liste des conditions existantes */}
                      <div className="space-y-2">
                        {selectedPrompt.pricingConditions.map((condition) => (
                          <div key={condition.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex-1">
                              <div className="font-medium">{condition.condition}</div>
                              <div className="text-sm text-muted-foreground">
                                Décote: {condition.discount}% - {condition.description}
                              </div>
                            </div>
                            <Button
                              onClick={() => handleRemoveCondition(condition.id)}
                              variant="outline"
                              size="sm"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}

                        {selectedPrompt.pricingConditions.length === 0 && (
                          <div className="text-center py-8 text-muted-foreground">
                            Aucune condition configurée
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="grades">
                  <Card>
                    <CardHeader>
                      <CardTitle>Mapping des grades</CardTitle>
                      <CardDescription>
                        Configurez le pourcentage de décote pour chaque grade
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {Object.entries(selectedPrompt.gradeMapping).map(([grade, discount]) => (
                        <div key={grade} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            <Badge variant={grade === 'A+' ? 'default' : grade === 'D' ? 'destructive' : 'secondary'}>
                              Grade {grade}
                            </Badge>
                            <span className="text-sm text-muted-foreground">
                              {grade === 'A+' && 'État parfait'}
                              {grade === 'A' && 'Très bon état'}
                              {grade === 'B' && 'Bon état'}
                              {grade === 'C' && 'État correct'}
                              {grade === 'D' && 'Mauvais état'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              value={discount}
                              onChange={(e) => setSelectedPrompt({
                                ...selectedPrompt,
                                gradeMapping: {
                                  ...selectedPrompt.gradeMapping,
                                  [grade]: Number(e.target.value)
                                }
                              })}
                              disabled={!isEditing}
                              className="w-20"
                            />
                            <span className="text-sm">%</span>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="test">
                  <Card>
                    <CardHeader>
                      <CardTitle>Test du prompt</CardTitle>
                      <CardDescription>
                        Testez votre prompt avec une image d'exemple
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="test-image">Image de test</Label>
                        <Input
                          id="test-image"
                          type="file"
                          accept="image/*"
                          onChange={(e) => setTestImage(e.target.files?.[0] || null)}
                        />
                      </div>

                      <Button
                        onClick={handleTestPrompt}
                        disabled={!testImage || testPromptMutation.isPending}
                        className="w-full"
                      >
                        {testPromptMutation.isPending ? (
                          <>
                            <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                            Test en cours...
                          </>
                        ) : (
                          <>
                            <TestTube className="h-4 w-4 mr-2" />
                            Tester le prompt
                          </>
                        )}
                      </Button>

                      {testResult && (
                        <div className="space-y-4">
                          <Alert>
                            <Eye className="h-4 w-4" />
                            <AlertDescription>
                              Résultat du test pour le prompt "{selectedPrompt.name}"
                            </AlertDescription>
                          </Alert>
                          
                          <div className="bg-muted p-4 rounded-lg">
                            <pre className="text-sm overflow-auto">
                              {JSON.stringify(testResult, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            ) : (
              <Card>
                <CardContent className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <Settings className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">Sélectionnez un prompt à configurer</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}