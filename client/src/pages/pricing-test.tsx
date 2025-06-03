import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { AlertTriangle, CheckCircle, XCircle, Calculator, Euro } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface PriceResult {
  success: boolean;
  finalPrice?: number;
  breakdown?: {
    basePrice: number;
    cosmeticDeductions: number;
    repairDeductions: number;
    totalDeductions: number;
  };
  disqualified?: boolean;
  disqualificationReason?: string;
  error?: string;
}

export default function PricingTest() {
  const [model, setModel] = useState('iPhone 13 Pro');
  const [screenGrade, setScreenGrade] = useState('B');
  const [caseGrade, setCaseGrade] = useState('B');
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [isBlacklisted, setIsBlacklisted] = useState(false);
  const [isCarrierLocked, setIsCarrierLocked] = useState(false);
  const [result, setResult] = useState<PriceResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const deviceModels = [
    'iPhone 13 Pro',
    'iPhone 13',
    'iPhone 13 mini',
    'iPhone 13 Pro Max',
    'iPhone 12',
    'iPhone 12 Pro',
    'iPhone 11',
    'iPhone 11 Pro'
  ];

  const grades = [
    { value: 'A', label: 'A - Parfait état', description: 'Aucune trace d\'usage visible' },
    { value: 'B', label: 'B - Très bon état', description: 'Traces d\'usage mineures' },
    { value: 'C', label: 'C - Bon état', description: 'Traces d\'usage visibles mais acceptables' },
    { value: 'D', label: 'D - État correct', description: 'Traces d\'usage importantes mais fonctionnel' }
  ];

  const possibleIssues = [
    'screen',
    'battery',
    'back_glass',
    'camera',
    'speaker'
  ];

  const handleIssueToggle = (issue: string) => {
    setSelectedIssues(prev =>
      prev.includes(issue)
        ? prev.filter(i => i !== issue)
        : [...prev, issue]
    );
  };

  const calculatePrice = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        screenGrade,
        caseGrade,
        issues: selectedIssues.join(','),
        blacklisted: isBlacklisted.toString(),
        carrierLocked: isCarrierLocked.toString()
      });

      const response = await fetch(`/api/price/test/${encodeURIComponent(model)}?${params}`);
      const data = await response.json();
      
      setResult(data.result);
    } catch (error) {
      console.error('Erreur lors du calcul:', error);
      setResult({
        success: false,
        error: 'Erreur de connexion au serveur'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'bg-green-100 text-green-800';
      case 'B': return 'bg-blue-100 text-blue-800';
      case 'C': return 'bg-yellow-100 text-yellow-800';
      case 'D': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-gray-900">Test du Système de Calcul de Prix</h1>
        <p className="text-gray-600">
          Testez différents scénarios selon vos critères business : sécurité, cosmétique, et pannes
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Configuration Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Configuration du Test
            </CardTitle>
            <CardDescription>
              Configurez les paramètres pour tester le calcul de prix
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Device Model */}
            <div className="space-y-2">
              <Label>Modèle d'appareil</Label>
              <Select value={model} onValueChange={setModel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {deviceModels.map(deviceModel => (
                    <SelectItem key={deviceModel} value={deviceModel}>
                      {deviceModel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Security Status */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">1. Vérifications de Sécurité</Label>
              <div className="space-y-2 pl-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="blacklisted"
                    checked={isBlacklisted}
                    onCheckedChange={(checked) => setIsBlacklisted(checked === true)}
                  />
                  <Label htmlFor="blacklisted" className="text-sm">
                    IMEI blacklisté
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="carrier-locked"
                    checked={isCarrierLocked}
                    onCheckedChange={(checked) => setIsCarrierLocked(checked === true)}
                  />
                  <Label htmlFor="carrier-locked" className="text-sm">
                    Bloqué opérateur
                  </Label>
                </div>
              </div>
            </div>

            <Separator />

            {/* Cosmetic Grading */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">2. Grading Cosmétique</Label>
              
              <div className="space-y-3 pl-4">
                <div className="space-y-2">
                  <Label htmlFor="screen-grade">Grade Écran</Label>
                  <Select value={screenGrade} onValueChange={setScreenGrade}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {grades.map(grade => (
                        <SelectItem key={grade.value} value={grade.value}>
                          <div className="flex flex-col">
                            <span className="font-medium">{grade.label}</span>
                            <span className="text-xs text-gray-500">{grade.description}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="case-grade">Grade Coque</Label>
                  <Select value={caseGrade} onValueChange={setCaseGrade}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {grades.map(grade => (
                        <SelectItem key={grade.value} value={grade.value}>
                          <div className="flex flex-col">
                            <span className="font-medium">{grade.label}</span>
                            <span className="text-xs text-gray-500">{grade.description}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <Separator />

            {/* Hardware Issues */}
            <div className="space-y-3">
              <Label className="text-base font-semibold">3. Pannes Détectées</Label>
              <div className="grid grid-cols-2 gap-2 pl-4">
                {possibleIssues.map(issue => (
                  <div key={issue} className="flex items-center space-x-2">
                    <Checkbox
                      id={issue}
                      checked={selectedIssues.includes(issue)}
                      onCheckedChange={() => handleIssueToggle(issue)}
                    />
                    <Label htmlFor={issue} className="text-sm capitalize">
                      {issue.replace('_', ' ')}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <Button 
              onClick={calculatePrice} 
              className="w-full"
              disabled={isLoading}
            >
              {isLoading ? 'Calcul en cours...' : 'Calculer le Prix'}
            </Button>
          </CardContent>
        </Card>

        {/* Results Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Euro className="h-5 w-5" />
              Résultats du Calcul
            </CardTitle>
            <CardDescription>
              Prix final et détails du calcul selon vos critères
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!result && (
              <div className="text-center py-8 text-gray-500">
                Configurez les paramètres et cliquez sur "Calculer le Prix" pour voir les résultats
              </div>
            )}

            {result && (
              <div className="space-y-4">
                {/* Configuration Summary */}
                <div className="space-y-3">
                  <h3 className="font-semibold">Configuration Testée</h3>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{model}</Badge>
                    <Badge className={getGradeColor(screenGrade)}>
                      Écran: {screenGrade}
                    </Badge>
                    <Badge className={getGradeColor(caseGrade)}>
                      Coque: {caseGrade}
                    </Badge>
                    {selectedIssues.map(issue => (
                      <Badge key={issue} variant="destructive">
                        {issue.replace('_', ' ')}
                      </Badge>
                    ))}
                    {isBlacklisted && (
                      <Badge variant="destructive">Blacklisté</Badge>
                    )}
                    {isCarrierLocked && (
                      <Badge variant="destructive">Bloqué opérateur</Badge>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Results */}
                {result.disqualified ? (
                  <div className="text-center py-6 space-y-3">
                    <XCircle className="h-12 w-12 text-red-500 mx-auto" />
                    <div>
                      <h3 className="text-lg font-semibold text-red-700">Appareil Non Éligible</h3>
                      <p className="text-red-600">{result.disqualificationReason}</p>
                    </div>
                  </div>
                ) : result.error ? (
                  <div className="text-center py-6 space-y-3">
                    <AlertTriangle className="h-12 w-12 text-orange-500 mx-auto" />
                    <div>
                      <h3 className="text-lg font-semibold text-orange-700">Erreur</h3>
                      <p className="text-orange-600">{result.error}</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="text-center py-4">
                      <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
                      <div className="text-3xl font-bold text-green-700">
                        {result.finalPrice}€
                      </div>
                      <p className="text-gray-600">Prix final calculé</p>
                    </div>

                    {result.breakdown && (
                      <div className="space-y-3">
                        <h4 className="font-semibold">Détail du Calcul</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span>Prix de base</span>
                            <span className="font-medium">+{result.breakdown.basePrice}€</span>
                          </div>
                          <div className="flex justify-between text-orange-600">
                            <span>Décotes cosmétiques</span>
                            <span className="font-medium">-{result.breakdown.cosmeticDeductions}€</span>
                          </div>
                          <div className="flex justify-between text-red-600">
                            <span>Coûts de réparation</span>
                            <span className="font-medium">-{result.breakdown.repairDeductions}€</span>
                          </div>
                          <Separator />
                          <div className="flex justify-between text-red-600">
                            <span>Total des décotes</span>
                            <span className="font-medium">-{result.breakdown.totalDeductions}€</span>
                          </div>
                          <Separator />
                          <div className="flex justify-between font-bold text-lg">
                            <span>Prix final</span>
                            <span className="text-green-700">{result.finalPrice}€</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Test Scenarios */}
      <Card>
        <CardHeader>
          <CardTitle>Scénarios de Test Rapides</CardTitle>
          <CardDescription>
            Testez rapidement des configurations prédéfinies
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setModel('iPhone 13 Pro');
                setScreenGrade('A');
                setCaseGrade('A');
                setSelectedIssues([]);
                setIsBlacklisted(false);
                setIsCarrierLocked(false);
              }}
            >
              État Parfait
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setModel('iPhone 13 Pro');
                setScreenGrade('B');
                setCaseGrade('C');
                setSelectedIssues(['screen', 'battery']);
                setIsBlacklisted(false);
                setIsCarrierLocked(false);
              }}
            >
              Bon État + Pannes
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setModel('iPhone 13');
                setScreenGrade('A');
                setCaseGrade('A');
                setSelectedIssues([]);
                setIsBlacklisted(true);
                setIsCarrierLocked(false);
              }}
            >
              Blacklisté
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setModel('iPhone 13');
                setScreenGrade('D');
                setCaseGrade('D');
                setSelectedIssues(['screen', 'battery', 'camera']);
                setIsBlacklisted(false);
                setIsCarrierLocked(false);
              }}
            >
              Mauvais État
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}