import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/components/auth/auth-provider";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

import ProgressTracker from "@/components/evaluation/progress-tracker";
import PhotoCapture from "@/components/evaluation/photo-capture";
import GuidedPhotoCapture from "@/components/evaluation/guided-photo-capture";
import PhotoReportGeneration from "@/components/evaluation/photo-report-generation";
import ReportAnalysis from "@/components/evaluation/report-analysis";
import FeatureTest from "@/components/evaluation/feature-test";
import EvaluationResults from "@/components/evaluation/evaluation-results";
import DocumentGeneration from "@/components/evaluation/document-generation";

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
    setTradeInData(prev => ({
      ...prev,
      multiplePhotos: photos,
      useGuidedCapture: true
    }));
    
    // Get the main photo (first one) for OCR and device detection
    if (photos.length > 0) {
      // Use the first photo (screen photo) for device detection
      uploadMutation.mutate(photos[0].file);
    }
    
    // Move to photo report generation
    setCurrentStep(0.5);
  };
  
  // Handle photo report completion
  const handlePhotoReportComplete = () => {
    // Move to regular flow
    setCurrentStep(1);
  };

  // Handle feature checklist submission
  const handleFeatureSubmit = (checklist: Record<string, boolean>) => {
    setTradeInData(prev => ({
      ...prev,
      checklist
    }));
    
    // Calculate evaluation value based on checklist and device info
    const evaluationValue = calculateEvaluationValue();
    
    setTradeInData(prev => ({
      ...prev,
      evaluationValue
    }));
    
    // Move to next step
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
          totalSteps={5}
          labels={["Photo", "Analysis", "Features", "Valuation", "Document"]}
        />
      </div>

      <Card className="shadow overflow-hidden">
        <CardContent className="px-4 py-5 sm:p-6">
          {/* Step 1: Photo Capture Options */}
          {currentStep === 0 && (
            <div>
              <h3 className="text-xl font-bold text-gray-900 mb-4">Choisissez votre méthode de capture</h3>
              
              <div className="grid md:grid-cols-2 gap-6">
                <div 
                  className="border border-gray-200 rounded-lg p-5 hover:border-blue-400 hover:bg-blue-50 transition-colors cursor-pointer"
                  onClick={() => setCurrentStep(0.1)}
                >
                  <h4 className="text-lg font-medium mb-2">Photo unique</h4>
                  <p className="text-gray-500 mb-4">Prenez une seule photo de votre appareil pour une évaluation rapide.</p>
                  <div className="bg-blue-100 p-3 rounded-lg text-sm">
                    Recommandé pour une estimation rapide
                  </div>
                </div>
                
                <div 
                  className="border border-blue-400 rounded-lg p-5 bg-blue-50 shadow-sm hover:shadow-md transition-all cursor-pointer"
                  onClick={() => setCurrentStep(0.2)}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="text-lg font-medium">Guide photo complet</h4>
                    <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">Recommandé</span>
                  </div>
                  <p className="text-gray-500 mb-4">Suivez un guide détaillé pour prendre 10 photos de votre appareil, permettant une évaluation précise.</p>
                  <div className="bg-blue-100 p-3 rounded-lg text-sm">
                    Recommandé pour une évaluation complète et précise
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {/* Option 1: Standard Photo Capture */}
          {currentStep === 0.1 && (
            <PhotoCapture
              onPhotoCapture={handlePhotoCapture}
              onContinue={() => setCurrentStep(1)}
            />
          )}
          
          {/* Option 2: Guided Photo Capture */}
          {currentStep === 0.2 && (
            <GuidedPhotoCapture
              onComplete={handleMultiplePhotoCapture}
              onBack={() => setCurrentStep(0)}
            />
          )}
          
          {/* Photo Report Generation (after guided capture) */}
          {currentStep === 0.5 && (
            <PhotoReportGeneration
              photos={tradeInData.multiplePhotos || []}
              deviceInfo={tradeInData.deviceInfo}
              onBack={() => setCurrentStep(0.2)}
              onComplete={handlePhotoReportComplete}
            />
          )}

          {/* Step 2: Report Analysis */}
          {currentStep === 1 && (
            <ReportAnalysis
              photoUrl={tradeInData.photoUrl || null}
              deviceInfo={tradeInData.deviceInfo || {
                deviceType: '',
                deviceModel: '',
                serialNumber: '',
                specifications: {},
                condition: ''
              }}
              valueRange={tradeInData.valueRange || { min: 0, max: 0 }}
              description={tradeInData.description || ''}
              onBack={() => setCurrentStep(tradeInData.useGuidedCapture ? 0.5 : 0.1)}
              onContinue={() => setCurrentStep(2)}
            />
          )}

          {/* Step 3: Feature Test */}
          {currentStep === 2 && (
            <FeatureTest
              onBack={() => setCurrentStep(1)}
              onContinue={handleFeatureSubmit}
            />
          )}

          {/* Step 4: Evaluation */}
          {currentStep === 3 && (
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
