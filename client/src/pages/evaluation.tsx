import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/components/auth/auth-provider";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { ChevronLeft, ChevronRight } from "lucide-react";

import ProgressTracker from "@/components/evaluation/progress-tracker";
import PhotoCapture from "@/components/evaluation/photo-capture";
import GuidedPhotoCapture from "@/components/evaluation/guided-photo-capture";
import PhotoReport from "@/components/evaluation/photo-report-generation";
import ReportAnalysis from "@/components/evaluation/report-analysis";
import FeatureTest from "@/components/evaluation/feature-test";
import SequentialFeatureTest from "@/components/evaluation/sequential-feature-test";
import EvaluationResults from "@/components/evaluation/evaluation-results";
import DocumentGeneration from "@/components/evaluation/document-generation";
import DeviceScanAnalysis from "@/components/device-verification/device-scan-analysis";

// Define types for our evaluation flow
interface DeviceInfo {
  deviceType: string;
  deviceModel: string;
  serialNumber: string;
  specifications: Record<string, string>;
  condition: string;
}

interface ValueRange {
  min: number;
  max: number;
}

interface TradeInData {
  photoFile?: File;
  photoUrl?: string;
  ocrText?: string;
  deviceInfo?: DeviceInfo;
  valueRange?: ValueRange;
  description?: string;
  checklist?: Record<string, boolean>;
  evaluationValue?: number;
  tradeInId?: number;
  // For guided photo capture
  multiplePhotos?: { label: string; file: File; preview: string }[];
  useGuidedCapture?: boolean;
  captureMode?: 'photo' | 'sequential';
  // For diagnostic video
  diagnosticData?: {
    testResults: Array<{
      name: string;
      status: 'pending' | 'success' | 'failure';
      details?: string;
    }>;
    score?: number;
  };
}

export default function Evaluation() {
  const { isAuthenticated, openLoginModal } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [tradeInData, setTradeInData] = useState<TradeInData>({});
  const { toast } = useToast();
  const [location, setLocation] = useLocation();

  // Calculate evaluation factors (based on checklist and device info)
  const calculateValuationFactors = () => {
    if (!tradeInData.deviceInfo || !tradeInData.valueRange) return undefined;
    
    const baseValue = Math.floor((tradeInData.valueRange.min + tradeInData.valueRange.max) / 2);
    const adjustments = [];
    
    // Add RAM adjustment if specified
    if (tradeInData.deviceInfo.specifications?.RAM) {
      const ramMatch = tradeInData.deviceInfo.specifications.RAM.match(/(\d+)GB/);
      if (ramMatch && parseInt(ramMatch[1]) >= 16) {
        adjustments.push({
          factor: 'RAM upgrade (16GB+)',
          amount: 50,
          positive: true
        });
      }
    }
    
    // Add checklist-based adjustments
    if (tradeInData.checklist) {
      // Case condition adjustment
      if (tradeInData.checklist['case-good'] === false) {
        adjustments.push({
          factor: 'Case wear',
          amount: 75,
          positive: false
        });
      }
      
      // Screen condition adjustment
      if (tradeInData.checklist['screen-working'] === false) {
        adjustments.push({
          factor: 'Screen issues',
          amount: 100,
          positive: false
        });
      }
      
      // Battery condition adjustment
      if (tradeInData.checklist['holds-charge'] === false) {
        adjustments.push({
          factor: 'Battery health issues',
          amount: 50,
          positive: false
        });
      }
    }
    
    return {
      baseValue,
      adjustments
    };
  };

  // Calculate final evaluation value
  const calculateEvaluationValue = () => {
    if (!tradeInData.valueRange) return 0;
    
    const factors = calculateValuationFactors();
    if (!factors) return Math.floor((tradeInData.valueRange.min + tradeInData.valueRange.max) / 2);
    
    let value = factors.baseValue;
    
    // Apply adjustments
    factors.adjustments.forEach(adjustment => {
      if (adjustment.positive) {
        value += adjustment.amount;
      } else {
        value -= adjustment.amount;
      }
    });
    
    return value;
  };

  // Upload photo mutation
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('photo', file);
      
      const response = await fetch('/api/trade-ins/upload-photo', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to upload photo');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setTradeInData(prev => ({
        ...prev,
        photoUrl: data.photoUrl,
        ocrText: data.ocrText,
        deviceInfo: data.deviceInfo,
        valueRange: data.valueRange,
        description: data.description
      }));
      
      toast({
        title: "Photo analyzed",
        description: "We've analyzed your device photo successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: error.message || "There was an error analyzing your photo. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Create trade-in mutation
  const createTradeInMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/trade-ins', data);
      return response.json();
    },
    onSuccess: (data) => {
      setTradeInData(prev => ({
        ...prev,
        tradeInId: data.id
      }));
      
      toast({
        title: "Trade-in created",
        description: "Your trade-in has been submitted successfully.",
      });
      
      // Move to the next step (document generation)
      setCurrentStep(4);
    },
    onError: (error: Error) => {
      toast({
        title: "Submission failed",
        description: error.message || "There was an error submitting your trade-in. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Check authentication when component mounts
  useEffect(() => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to continue with the evaluation.",
      });
      openLoginModal();
    }
  }, [isAuthenticated]);

  // Handle photo capture (single photo method)
  const handlePhotoCapture = (file: File) => {
    setTradeInData(prev => ({
      ...prev,
      photoFile: file,
      useGuidedCapture: false
    }));
    
    // Upload and process the photo
    uploadMutation.mutate(file);
  };
  
  // Handle multiple photos capture
  const handleMultiplePhotoCapture = (photos: { label: string; file: File; preview: string }[]) => {
    // Détecter si c'est du mode séquentiel ou photo standard
    const isSequentialMode = photos.some(photo => 
      photo.label.includes('Test') || 
      photo.label.includes('diagnostic') || 
      photo.label.includes('connectivité')
    );
  
    setTradeInData(prev => ({
      ...prev,
      multiplePhotos: photos,
      useGuidedCapture: true,
      // Ajouter une propriété pour identifier le mode utilisé
      captureMode: isSequentialMode ? 'sequential' : 'photo'
    }));
    
    // Afficher un toast de succès
    toast({
      title: isSequentialMode ? "Tests complétés" : "Photos capturées",
      description: `${photos.length} ${isSequentialMode ? 'tests effectués' : 'photos prises'} avec succès`,
      variant: "default"
    });
    
    // Get the main photo (first one) for OCR and device detection
    if (photos.length > 0) {
      // Use the first photo (screen photo) for device detection
      uploadMutation.mutate(photos[0].file);
    }
    
    // Move to photo report generation
    setCurrentStep(1.5);
  };
  
  // Handle photo report completion
  const handlePhotoReportComplete = () => {
    // Move to regular flow
    setCurrentStep(2);
  };
  
  // Handle diagnostic video capture completion
  const handleDiagnosticComplete = (diagnosticData: any) => {
    setTradeInData(prev => ({
      ...prev,
      diagnosticData
    }));
    
    toast({
      title: "Diagnostic terminé",
      description: `Score de diagnostic: ${diagnosticData.score}/100`,
      variant: "default"
    });
    
    // Si le diagnostic est bon, ajoutez un bonus à l'évaluation
    if (diagnosticData.score && diagnosticData.score > 80) {
      setTradeInData(prev => ({
        ...prev,
        evaluationValue: (prev.evaluationValue || 0) + 50
      }));
    }
    
    // Continuez au prochain step
    setCurrentStep(tradeInData.tradeInId ? 4 : 3);
  };

  // Handle feature checklist submission
  const handleFeatureSubmit = (checklist: Record<string, boolean>) => {
    // Structurer les données de test pour l'affichage
    const testResults = [
      { name: 'État de l\'écran', status: checklist['screen-working'] ? 'success' : 'failure', details: checklist['screen-working'] ? 'Fonctionnel' : 'Défectueux' },
      { name: 'Tactile', status: checklist['touchscreen-working'] ? 'success' : 'failure', details: checklist['touchscreen-working'] ? 'Fonctionnel' : 'Défectueux' },
      { name: 'Boutons physiques', status: checklist['buttons-working'] ? 'success' : 'failure', details: checklist['buttons-working'] ? 'Fonctionnels' : 'Défectueux' },
      { name: 'État général', status: checklist['case-good'] ? 'success' : 'failure', details: checklist['case-good'] ? 'Bon état' : 'Endommagé' },
      { name: 'Caméra', status: checklist['camera-working'] ? 'success' : 'failure', details: checklist['camera-working'] ? 'Fonctionnelle' : 'Défectueuse' },
      { name: 'Batterie', status: checklist['holds-charge'] ? 'success' : 'failure', details: checklist['holds-charge'] ? 'Bonne autonomie' : 'Faible autonomie' },
      { name: 'Démarrage', status: checklist['powers-on'] ? 'success' : 'failure', details: checklist['powers-on'] ? 'Normal' : 'Problématique' }
    ];
    
    // Grouper les tests par catégorie
    const structuredTestResults = {
      "Écran": testResults.filter(t => t.name.includes('écran') || t.name.includes('Tactile')),
      "Boutons et ports": [testResults.find(t => t.name.includes('Boutons'))].filter(Boolean),
      "Caméras": [testResults.find(t => t.name.includes('Caméra'))].filter(Boolean),
      "Batterie et système": [
        testResults.find(t => t.name.includes('Batterie')),
        testResults.find(t => t.name.includes('Démarrage'))
      ].filter(Boolean),
      "État général": [testResults.find(t => t.name.includes('État général'))].filter(Boolean)
    };
    
    setTradeInData(prev => ({
      ...prev,
      checklist,
      testResults: testResults,
      structuredTestResults: structuredTestResults
    }));
    
    // Calculate evaluation value based on checklist and device info
    const evaluationValue = calculateEvaluationValue();
    
    setTradeInData(prev => ({
      ...prev,
      evaluationValue
    }));
    
    // Aller directement à l'étape d'évaluation
    setCurrentStep(3);
  };

  // Handle evaluation acceptance
  const handleAcceptOffer = () => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to accept your offer.",
      });
      openLoginModal();
      return;
    }
    
    // Submit the trade-in to the server
    const { deviceInfo, evaluationValue, checklist, photoUrl, ocrText } = tradeInData;
    
    if (!deviceInfo || !evaluationValue) {
      toast({
        title: "Missing information",
        description: "Required information is missing. Please start again.",
        variant: "destructive",
      });
      return;
    }
    
    createTradeInMutation.mutate({
      deviceType: deviceInfo.deviceType || 'unknown',
      deviceModel: deviceInfo.deviceModel || 'Unknown Device',
      serialNumber: deviceInfo.serialNumber,
      photoUrl: photoUrl,
      ocrResults: {
        text: ocrText,
        specifications: deviceInfo.specifications,
        condition: deviceInfo.condition
      },
      featureChecklist: checklist,
      evaluationValue: evaluationValue,
      status: 'pending'
    });
  };

  // Handle evaluation rejection
  const handleDeclineOffer = () => {
    toast({
      title: "Offer declined",
      description: "You have declined the trade-in offer.",
    });
    
    // Return to home page
    setLocation('/');
  };

  return (
    <div id="evaluation-page" className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-gray-900">Trade-In Evaluation</h1>
        
        {/* Progress Tracker */}
        <ProgressTracker
          currentStep={currentStep}
          totalSteps={6}
          labels={["Rapport", "Photo", "Analysis", "Features", "Valuation", "Document"]}
          onStepClick={(step) => {
            // En mode démo, on permet d'accéder directement à n'importe quelle étape
            console.log(`Navigation directe vers l'étape ${step}`);
            
            // Si l'étape 0.5 (rapport de photos) est active, on doit gérer ce cas spécial
            const adjustedStep = step >= 1 ? step : (step === 0 ? 0 : 0.5);
            
            // En mode démo, on précharge des données fictives si nécessaire pour chaque étape
            if (adjustedStep >= 1 && !tradeInData.deviceInfo) {
              setTradeInData(prev => ({
                ...prev,
                deviceInfo: {
                  deviceType: 'Apple',
                  deviceModel: 'iPhone 13 Pro',
                  serialNumber: 'DEMO12345XYZ',
                  specifications: {
                    RAM: '16GB',
                    Storage: '256GB',
                    Processor: 'A15 Bionic'
                  },
                  condition: 'Good'
                },
                valueRange: { min: 450, max: 650 },
                description: "Apple iPhone 13 Pro en très bon état général. Quelques micro-rayures sur l'écran visibles uniquement sous certains angles.",
                photoUrl: '/demo-assets/iphone-demo.svg'
              }));
            }
            
            // Si on accède à l'étape 3 (feature test) ou plus, on précharge le checklist
            if (adjustedStep >= 3 && !tradeInData.checklist) {
              const checklist = {
                'screen-working': true,
                'touchscreen-working': true,
                'buttons-working': true,
                'case-good': true,
                'camera-working': true,
                'holds-charge': true,
                'powers-on': true,
                'resets-completed': true
              };
              
              setTradeInData(prev => ({
                ...prev,
                checklist,
                evaluationValue: 545
              }));
            }
            
            // Si on accède à l'étape 4 (document), on précharge un ID fictif
            if (adjustedStep >= 4 && !tradeInData.tradeInId) {
              setTradeInData(prev => ({
                ...prev,
                tradeInId: 99999
              }));
            }
            
            setCurrentStep(adjustedStep);
          }}
        />
      </div>

      <Card className="shadow overflow-hidden">
        <CardContent className="px-4 py-5 sm:p-6">
          {/* Report Analysis */}
          {currentStep === 0 && (
            <div className="space-y-6">
              <ReportAnalysis
                onAnalysisComplete={(reportData) => {
                  console.log("Rapport analysé:", reportData);
                  
                  // Création des données de test pour l'évaluation finale
                  const testResults = [
                    { name: 'Capacité batterie', status: reportData.batteryCapacity > 80 ? 'success' : 'failure', details: `${reportData.batteryCapacity}%` },
                    { name: 'Écran original', status: reportData.componentAuthenticity?.display === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.display || 'Non vérifié' },
                    { name: 'Caméra principale', status: reportData.componentAuthenticity?.rearCamera === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.rearCamera || 'Non vérifié' },
                    { name: 'Caméra frontale', status: reportData.componentAuthenticity?.frontCamera === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.frontCamera || 'Non vérifié' },
                    { name: 'Batterie originale', status: reportData.componentAuthenticity?.battery === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.battery || 'Non vérifié' },
                    { name: 'Stockage disponible', status: reportData.storagePercentage < 90 ? 'success' : 'failure', details: `${reportData.storageAvailable}GB libre` },
                    { name: 'Verrou iCloud', status: reportData.securityStatus?.iCloudLock === 'Unlocked' ? 'success' : 'failure', details: reportData.securityStatus?.iCloudLock || 'Non vérifié' }
                  ];
                  
                  // Organisation des tests par catégorie
                  const structuredTestResults = {
                    "Batterie": [
                      testResults.find(t => t.name === 'Capacité batterie'),
                      testResults.find(t => t.name === 'Batterie originale')
                    ].filter(Boolean),
                    "Écran": [
                      testResults.find(t => t.name === 'Écran original')
                    ].filter(Boolean),
                    "Caméras": [
                      testResults.find(t => t.name === 'Caméra principale'),
                      testResults.find(t => t.name === 'Caméra frontale')
                    ].filter(Boolean),
                    "Stockage": [
                      testResults.find(t => t.name === 'Stockage disponible')
                    ].filter(Boolean),
                    "Sécurité": [
                      testResults.find(t => t.name === 'Verrou iCloud')
                    ].filter(Boolean)
                  };
                  
                  // Calcul du score global basé sur les résultats des tests
                  const successCount = testResults.filter(test => test.status === 'success').length;
                  const evaluationValue = Math.round(successCount / testResults.length * 500) + 200;
                  
                  setTradeInData(prev => ({
                    ...prev,
                    deviceInfo: {
                      deviceType: 'Apple',
                      deviceModel: reportData.model || '',
                      serialNumber: reportData.serial || '',
                      specifications: {
                        ...prev.deviceInfo?.specifications,
                        'iOS Version': reportData.ios || '',
                        'Batterie': reportData.batteryHealth || '',
                        'Stockage': `${reportData.storageTotal}GB (${reportData.storagePercentage}% utilisé)`,
                        'IMEI': reportData.imei || ''
                      },
                      condition: 'Good'
                    },
                    valueRange: { min: 350, max: 650 },
                    reportData: reportData,
                    testResults: testResults,
                    structuredTestResults: structuredTestResults,
                    evaluationValue: evaluationValue
                  }));
                }}
                onContinue={() => {
                  // Passer à l'étape de photographie de l'appareil (tests cosmétiques)
                  setCurrentStep(1);
                  
                  toast({
                    title: "Prochaine étape",
                    description: "Veuillez prendre des photos de l'appareil pour l'évaluation cosmétique",
                  });
                }}
                onSkip={() => setCurrentStep(1)}
              />
            </div>
          )}
          
          {/* Suppression du doublon Guided Photo Capture */}
          
          {/* Photo Report Generation (after guided capture) */}
          {currentStep === 1.5 && (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Récapitulatif des photos et tests</h2>
                <Button
                  onClick={handlePhotoReportComplete}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Continuer vers l'analyse
                </Button>
              </div>
              
              <PhotoReport
                photos={tradeInData.multiplePhotos || []}
                deviceInfo={{
                  manufacturer: tradeInData.deviceInfo?.deviceType,
                  model: tradeInData.deviceInfo?.deviceModel,
                  serialNumber: tradeInData.deviceInfo?.serialNumber,
                  condition: tradeInData.deviceInfo?.condition
                }}
                mode={tradeInData.captureMode || 'photo'}
                testResults={tradeInData.captureMode === 'sequential' ? 
                  tradeInData.multiplePhotos?.reduce((acc, photo, idx) => {
                    acc[photo.label] = {
                      passed: true,
                      confidence: 0.8,
                      elementName: photo.label.split(' ').pop() || 'élément'
                    };
                    return acc;
                  }, {} as Record<string, any>) : 
                  {}
                }
                tradeInId={tradeInData.tradeInId}
              />
              
              <div className="flex justify-between mt-6">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep(0)}
                  className="flex items-center"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Revenir à la capture
                </Button>
                <Button
                  onClick={handlePhotoReportComplete}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Continuer
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Étape 1: Photographie de l'appareil - Remplace 'ReportAnalysis' dupliqué */}
          {currentStep === 1 && (
            <GuidedPhotoCapture
              onBack={() => setCurrentStep(0.5)}
              onContinue={(photos) => {
                setTradeInData(prev => ({
                  ...prev,
                  multiplePhotos: photos,
                }));
                setCurrentStep(2);
              }}
              deviceType={tradeInData.deviceInfo?.deviceType}
              deviceModel={tradeInData.deviceInfo?.deviceModel}
            />
          )}

          {/* Step 3: Feature Test (Séquentiel) */}
          {currentStep === 2 && (
            <SequentialFeatureTest
              onBack={() => setCurrentStep(1)}
              onContinue={handleFeatureSubmit}
              deviceInfo={tradeInData.deviceInfo}
            />
          )}

          {/* On supprime l'étape 2.5 qui créait un doublon */}

          {/* Step 4: Evaluation */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <EvaluationResults
                deviceInfo={tradeInData.deviceInfo || {
                  deviceType: '',
                  deviceModel: '',
                  serialNumber: '',
                  specifications: {},
                  condition: ''
                }}
                evaluationValue={tradeInData.evaluationValue || 0}
                valuationFactors={calculateValuationFactors()}
                onBack={() => setCurrentStep(2)}
                onAccept={handleAcceptOffer}
                onDecline={handleDeclineOffer}
                tradeInId={tradeInData.tradeInId}
                testResults={tradeInData.testResults}
                structuredTestResults={tradeInData.structuredTestResults}
              />
              
              {/* Afficher le bouton de diagnostic si on a un trade-in ID */}
              {tradeInData.tradeInId && !tradeInData.diagnosticData && (
                <div className="mt-8 border-t pt-6">
                  <div className="text-center">
                    <h3 className="text-lg font-medium mb-2">Test de diagnostic avancé</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Améliorez votre évaluation en effectuant un test de diagnostic vidéo complet de votre appareil.
                      Cela peut augmenter la valeur de reprise proposée.
                    </p>
                    <Button 
                      variant="outline"
                      className="mt-2"
                      onClick={() => {
                        // Ouvrir le composant de diagnostic dans une modal ou directement dans la page
                        toast({
                          title: "Préparation du diagnostic",
                          description: "Veuillez patienter pendant que nous préparons l'outil de diagnostic vidéo..."
                        });
                        setCurrentStep(3.5);
                      }}
                    >
                      Commencer le diagnostic vidéo
                    </Button>
                  </div>
                </div>
              )}
              
              {/* Afficher le résultat du diagnostic s'il a été réalisé */}
              {tradeInData.diagnosticData && (
                <div className="mt-8 border-t pt-6">
                  <h3 className="text-lg font-medium mb-2">Résultats du diagnostic vidéo</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="bg-gray-50 p-4 rounded-md">
                      <div className="text-2xl font-bold text-center">
                        {tradeInData.diagnosticData.score} / 100
                      </div>
                      <div className="text-center text-sm text-gray-600">Score de diagnostic</div>
                    </div>
                    <div className="bg-gray-50 p-4 rounded-md">
                      <ul className="space-y-2">
                        {tradeInData.diagnosticData.testResults.map((test, idx) => (
                          <li key={idx} className="flex items-center text-sm">
                            {test.status === 'success' ? (
                              <span className="h-4 w-4 bg-green-500 rounded-full mr-2"></span>
                            ) : test.status === 'failure' ? (
                              <span className="h-4 w-4 bg-red-500 rounded-full mr-2"></span>
                            ) : (
                              <span className="h-4 w-4 bg-gray-300 rounded-full mr-2"></span>
                            )}
                            {test.name}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          
          {/* Diagnostic par scan d'image comme étape intermédiaire */}
          {currentStep === 3.5 && tradeInData.tradeInId && (
            <DeviceScanAnalysis
              tradeInId={tradeInData.tradeInId}
              onComplete={handleDiagnosticComplete}
            />
          )}

          {/* Step 5: Document Generation */}
          {currentStep === 4 && (
            <DocumentGeneration
              tradeInId={tradeInData.tradeInId || 0}
              deviceModel={tradeInData.deviceInfo?.deviceModel || 'Unknown Device'}
              evaluationValue={tradeInData.evaluationValue || 0}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
