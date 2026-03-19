import { useState, useEffect, useMemo, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/components/auth/auth-provider";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { extractIdentityInfoFromImage, IdentityExtractionResult } from "@/lib/ocr";
import { useRepairCosts } from "@/hooks/use-repair-costs";
import { useWorkingHours } from "@/hooks/use-working-hours";
import { useGradeDiscounts } from "@/hooks/use-grade-discounts";
import { useDevicePricing } from "@/hooks/use-device-pricing";
import { usePricingRules, PricingRulesUtil } from "@/hooks/use-pricing-rules";
import { useDiagnosticConfig } from "@/hooks/use-diagnostic-config";
import { 
  ChevronLeft, 
  ChevronRight,
  Battery,
  Zap,
  Radio,
  Wifi,
  Mic,
  Volume2,
  Smartphone,
  Monitor,
  Camera,
  MapPin,
  Gauge,
  Vibrate,
  Shield,
  Speaker,
  Eye,
  Wrench,
  User,
  FileText,
  Scan,
  CheckCircle,
  AlertCircle,
  Upload,
  QrCode,
  Loader2,
  Sparkles
} from "lucide-react";
import { availableTests } from "@shared/test-definitions";
import { customerInfoInsertSchema, CustomerInfoInsert } from "@shared/schema";
import { z } from "zod";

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

import ProgressTracker from "@/components/evaluation/progress-tracker";
import PhotoCapture from "@/components/evaluation/photo-capture";
import GuidedPhotoCapture from "@/components/evaluation/guided-photo-capture";
import PhotoReport from "@/components/evaluation/photo-report-generation";
import ReportAnalysis from "@/components/evaluation/report-analysis";
import { convertLabelsToIds } from "@/components/evaluation/guided-photo-capture";
import FeatureTest from "@/components/evaluation/feature-test";
import SequentialFeatureTest from "@/components/evaluation/sequential-feature-test";
import EvaluationResults from "@/components/evaluation/evaluation-results";
import DocumentGeneration from "@/components/evaluation/document-generation";
import DeviceScanAnalysis from "@/components/device-verification/device-scan-analysis";
import DeviceTestCapture from "@/components/device-verification/device-test-capture";
import { DiagnosticQRScanner } from "@/components/device-verification/diagnostic-qr-scanner";
import ContractGenerationStep from "@/components/evaluation/contract-generation-step";
import { DeviceReport } from "@/types/report";
import BrandSelectionStep from "@/components/evaluation/brand-selection-step";
import IdentificationPhotoCapture, { IdentificationData } from "@/components/evaluation/identification-photo-capture";

// Define types for our evaluation flow
interface DeviceInfo {
  deviceType: string;
  deviceModel: string;
  serialNumber: string;
  imei?: string;
  specifications: Record<string, string>;
  condition: string;
}

interface ValueRange {
  min: number;
  max: number;
}

// Type pour les résultats de test individuels
interface TestResult {
  name: string;
  status: 'pending' | 'success' | 'failure';
  details?: string;
  score?: number;
  grade?: string; // A, B, C, etc.
}

// Type pour les résultats d'analyse par partie/composant
interface PartAnalysis {
  partType: string; // 'screen', 'back', 'frame', etc.
  grade: string;
  score: number;
  defects: string[];
  scratches?: number;
  hasDirt?: boolean;
  hasProtector?: boolean;
  details?: string;
  photoUrl?: string;
}

// Type des analyses groupées par catégorie
interface CategoryAnalysis {
  category: string; // 'Cosmetic', 'Functional', 'Technical'
  score: number;
  grade: string;
  weightInPricing: number; // Pourcentage d'influence sur le prix final
  parts: PartAnalysis[];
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
  evaluationStatus?: string; // pending, validated, revision
  tradeInId?: number;
  screenCracked?: boolean;
  screenGrade?: string;
  caseGrade?: string;
  // Résultats de test et d'analyses
  testResults?: TestResult[];
  structuredTestResults?: Record<string, TestResult[]>;
  partAnalysis?: PartAnalysis[];
  categoryAnalysis?: CategoryAnalysis[];
  reportData?: any; // Données brutes du rapport diagnostic
  pricingFactors?: {
    basePrice: number;
    adjustments: Array<{
      factor: string;
      impact: number; // décote en pourcentage ou valeur absolue
      isPercentage: boolean; // true si l'impact est un pourcentage, false si c'est une valeur absolue
      description: string;
      category: string; // 'cosmetic', 'functional', 'technical', 'repair'
    }>;
    repairCosts: Array<{
      part: string;
      cost: number;
      needsReplacement: boolean;
    }>;
    finalPrice: number;
  };
  // Pour la saisie guidée des photos (inclut les résultats d'analyse)
  multiplePhotos?: { 
    label: string; 
    file: File; 
    preview: string;
    analysisResult?: {
      partType?: string;
      overall_grade?: string;
      grade?: string;
      grade_justification?: string;
      details?: string;
      defects?: string[];
      [key: string]: any;
    };
  }[];
  useGuidedCapture?: boolean;
  captureMode?: 'photo' | 'sequential';
  // Pour le diagnostic vidéo
  diagnosticData?: {
    testResults: Array<{
      name: string;
      status: 'pending' | 'success' | 'failure';
      details?: string;
    }>;
    score?: number;
  };
  securityRequirements?: Record<string, any>;
  // Informations client pour l'étape 6
  customerInfo?: CustomerInfoInsert;
  customerInfoMode?: 'manual' | 'scan';
  idDocumentPhoto?: File;
  ocrExtractionResult?: IdentityExtractionResult;
  // Tracking des étapes ignorées pour prix conditionnel
  skippedCosmeticSteps?: string[]; // ex: ['screen-off', 'back']
  skippedFunctionalTests?: string[]; // ex: ['camera', 'microphone']
  isPriceConditional?: boolean; // true si des étapes sont ignorées
  // Image du rapport uploadée pour restauration
  lastUploadedReportImage?: string | null;
  // Statuts des pièces Apple depuis l'OCR "Historique des pièces et services"
  partsHistoryStatus?: {
    battery_status: string | null;
    screen_status: string | null;
    camera_status: string | null;
  } | null;
}

export default function Evaluation() {
  const { isAuthenticated, openLoginModal } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [tradeInData, setTradeInData] = useState<TradeInData>({});
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  
  // State pour les checkboxes de l'étape 4
  const [step4Checklist, setStep4Checklist] = useState<Record<string, boolean>>({});
  
  // State pour les données de diagnostic du mode app
  const [appModeResults, setAppModeResults] = useState<Record<string, any>>({});
  
  // State pour les données du QR code de diagnostic
  const [qrDiagnosticData, setQrDiagnosticData] = useState<{
    app: string;
    device: string;
    os: string;
    date: string;
    summary: { total: number; passed: number; failed: number; skipped: number; rate: number };
    tests: Array<{ name: string; status: 'pass' | 'fail' | 'skip'; details?: string }>;
  } | null>(null);
  
  // State pour l'étape 6 - collecte d'informations client
  const [customerInfoMode, setCustomerInfoMode] = useState<'manual' | 'scan'>('manual');
  const [isOcrProcessing, setIsOcrProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<IdentityExtractionResult | null>(null);
  const [idDocumentPhoto, setIdDocumentPhoto] = useState<File | null>(null);
  
  // State et refs pour le modal caméra de capture d'identité
  const [isIdCameraOpen, setIsIdCameraOpen] = useState(false);
  const [idCameraStream, setIdCameraStream] = useState<MediaStream | null>(null);
  const idVideoRef = useRef<HTMLVideoElement>(null);
  const idCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // State pour sélection de marque (nouvelle étape avant identification)
  const [selectedBrand, setSelectedBrand] = useState<'Apple' | 'Samsung' | null>(null);

  // State pour écran incassable
  const [screenCracked, setScreenCracked] = useState(false);
  const [screenGrade, setScreenGrade] = useState('A');
  const [caseGrade, setCaseGrade] = useState('A');
  
  // State pour les étapes à refaire (mode revalidation)
  const [cosmeticStepsToRetake, setCosmeticStepsToRetake] = useState<string[]>([]);
  const [functionalTestsToRetake, setFunctionalTestsToRetake] = useState<string[]>([]);
  
  // State pour le mode de diagnostic (étape 4) - permet de choisir entre tests manuels et scan QR
  const [diagnosticModeOverride, setDiagnosticModeOverride] = useState<'manual' | 'app' | 'photo-ai'>('app');
  const [diagnosticReportPhoto, setDiagnosticReportPhoto] = useState<string | null>(null);
  const [diagnosticReportAnalysis, setDiagnosticReportAnalysis] = useState<{
    passed_tests: string[];
    failed_tests: string[];
    warning_tests: string[];
    total_tests_detected: number;
    app_name: string | null;
    analysis_confidence: string;
    notes: string;
  } | null>(null);
  const [isAnalyzingDiagnosticReport, setIsAnalyzingDiagnosticReport] = useState(false);

  // Fonctions utilitaires pour le checkbox "tout sélectionner"
  const getAllTestsCount = () => {
    if (!diagnosticConfig?.selectedTests) return 0;
    return diagnosticConfig.selectedTests.length;
  };

  const getCheckedTestsCount = () => {
    if (!diagnosticConfig?.selectedTests) return 0;
    return diagnosticConfig.selectedTests.filter(testId => step4Checklist[testId]).length;
  };

  const getSelectAllState = () => {
    const totalTests = getAllTestsCount();
    const checkedTests = getCheckedTestsCount();
    
    if (checkedTests === 0) return 'none'; // Aucun test coché
    if (checkedTests === totalTests) return 'all'; // Tous les tests cochés
    return 'partial'; // Partiellement cochés
  };

  const handleSelectAllToggle = () => {
    if (!diagnosticConfig?.selectedTests) return;
    
    const selectAllState = getSelectAllState();
    const shouldCheckAll = selectAllState !== 'all';
    
    const newChecklist: Record<string, boolean> = {};
    diagnosticConfig.selectedTests.forEach(testId => {
      newChecklist[testId] = shouldCheckAll;
    });
    
    setStep4Checklist(newChecklist);
  };
  
  // Working hours restriction check
  const { allowed: workingHoursAllowed, workingHoursStart, workingHoursEnd, unrestricted: workingHoursUnrestricted } = useWorkingHours();

  // Utilisation des hooks pour les prix, décotes et coûts de réparation
  const { getDefaultRepairCost } = useRepairCosts();
  const { getDiscountForGrade, getDefaultDiscountForGrade } = useGradeDiscounts();
  const { calculateTotalPrice, getBasePrice, isDeviceAvailable, isLoading: isPricingDataLoading } = useDevicePricing();
  
  // Hook pour les règles de pricing configurables
  const { data: pricingRules, isLoading: isPricingRulesLoading, error: pricingRulesError } = usePricingRules();
  
  const { data: validationConfig } = useQuery<{ requireAdminValidation: boolean }>({
    queryKey: ['/api/config/require-validation'],
  });

  // Hook pour récupérer les étapes du workflow activées
  const { data: workflowSteps } = useQuery<{
    stepId: string;
    stepName: string;
    stepOrder: number;
    isEnabled: boolean;
    isRequired: boolean;
  }[]>({
    queryKey: ['/api/evaluation/workflow-steps'],
  });
  
  // Mapping des étapes numériques vers les stepId du workflow
  const stepMapping: Record<number, string> = {
    0: 'security_verification',
    1: 'cosmetic_analysis',
    2: 'ai_functional_analysis',
    3: 'configurable_tests',
    4: 'evaluation_results',
    5: 'customer_information',
    6: 'contract_signature',
  };
  
  // Fonction pour vérifier si une étape est activée
  // L'API /api/evaluation/workflow-steps retourne UNIQUEMENT les étapes activées
  // Donc si l'étape n'est pas dans le tableau, elle est désactivée
  const isStepEnabled = (stepNumber: number): boolean => {
    if (!workflowSteps || workflowSteps.length === 0) return true; // Si pas encore chargé, considérer toutes les étapes comme activées
    const stepId = stepMapping[Math.floor(stepNumber)];
    if (!stepId) return true;
    // Si l'étape est trouvée dans workflowSteps, elle est activée
    // Sinon elle est désactivée
    const step = workflowSteps.find(s => s.stepId === stepId);
    return step !== undefined;
  };
  
  // Fonction pour trouver la prochaine étape activée
  const findNextEnabledStep = (fromStep: number): number => {
    let nextStep = fromStep + 1;
    while (nextStep <= 6 && !isStepEnabled(nextStep)) {
      nextStep++;
    }
    return nextStep > 6 ? 6 : nextStep;
  };
  
  // Fonction pour trouver l'étape précédente activée
  const findPrevEnabledStep = (fromStep: number): number => {
    let prevStep = fromStep - 1;
    while (prevStep >= 0 && !isStepEnabled(prevStep)) {
      prevStep--;
    }
    return prevStep < 0 ? 0 : prevStep;
  };
  
  // Gestion du paramètre continueWithId pour reprendre le flux contrat après validation admin
  const continueWithIdRef = useRef(false);
  const continueWithIdParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('continueWithId');
    return id ? parseInt(id, 10) : null;
  }, []);

  // Gestion du paramètre resumeDraft pour reprendre un trade-in en cours
  const resumeDraftRef = useRef(false);
  const resumeDraftId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('resumeDraft');
    return id ? parseInt(id, 10) : null;
  }, []);

  const { data: continueTradeIn } = useQuery({
    queryKey: [`/api/trade-ins/${continueWithIdParam}`],
    enabled: !!continueWithIdParam && !isNaN(continueWithIdParam!),
    staleTime: 0,
    refetchOnMount: true,
  });

  useEffect(() => {
    if (continueWithIdRef.current || !continueTradeIn || !continueWithIdParam) return;
    if (!workflowSteps) return;
    
    continueWithIdRef.current = true;
    const data = continueTradeIn as any;
    
    if (!data || !data.id) {
      toast({
        title: "Erreur",
        description: "Impossible de charger les données de l'estimation.",
        variant: "destructive",
      });
      setLocation('/mes-estimations');
      return;
    }

    console.log(`[Evaluation] Reprise du flux contrat pour trade-in #${data.id}`);
    
    if (data.evaluationStatus !== 'validated') {
      toast({
        title: "Estimation non validée",
        description: "Cette estimation n'a pas encore été validée par l'admin.",
        variant: "destructive",
      });
      setLocation('/mes-estimations');
      return;
    }

    if (workflowSteps.length > 0) {
      const contractEnabled = workflowSteps.some((s: any) => s.stepId === 'contract_signature');
      if (!contractEnabled) {
        toast({
          title: "Étape contrat désactivée",
          description: "L'étape de génération de contrat n'est pas activée dans le workflow.",
          variant: "destructive",
        });
        setLocation(`/trade-in/${data.id}`);
        return;
      }
    }

    setTradeInData(prev => ({
      ...prev,
      tradeInId: data.id,
      evaluationStatus: data.evaluationStatus || 'validated',
      deviceInfo: {
        deviceType: data.deviceType || 'Apple',
        deviceModel: data.deviceModel || '',
        serialNumber: data.serialNumber || '',
        storageCapacity: data.storageCapacity || '',
      },
      evaluationValue: data.evaluationValue || 0,
      customerInfo: data.customerInfo || {},
      signature: data.signature,
      documentUrl: data.documentUrl,
      skippedCosmeticSteps: data.skippedCosmeticSteps || [],
      skippedFunctionalTests: data.skippedFunctionalTests || [],
      isPriceConditional: data.isPriceConditional || false,
    }));

    setCurrentStep(4);
    toast({
      title: "Estimation validée",
      description: `Estimation #${data.id} validée - veuillez accepter ou refuser le prix proposé.`,
    });
  }, [continueTradeIn, continueWithIdParam, workflowSteps]);

  // Chargement du draft à reprendre
  const { data: draftTradeIn } = useQuery({
    queryKey: [`/api/trade-ins/${resumeDraftId}`],
    enabled: !!resumeDraftId && !isNaN(resumeDraftId!),
    staleTime: 0,
    refetchOnMount: true,
  });

  useEffect(() => {
    if (resumeDraftRef.current || !draftTradeIn || !resumeDraftId) return;
    resumeDraftRef.current = true;
    const data = draftTradeIn as any;

    if (!data?.id || data.evaluationStatus !== 'draft') {
      toast({ title: "Erreur", description: "Ce trade-in ne peut pas être repris.", variant: "destructive" });
      setLocation('/mes-estimations');
      return;
    }

    // Restaurer les données du draft
    setSelectedBrand((data.deviceType === 'Samsung' ? 'Samsung' : 'Apple') as 'Apple' | 'Samsung');
    setTradeInData(prev => ({
      ...prev,
      tradeInId: data.id,
      evaluationStatus: 'draft',
      deviceInfo: {
        deviceType: data.deviceType || 'Apple',
        deviceModel: data.deviceModel || '',
        serialNumber: data.serialNumber || '',
        imei: data.ocrResults?.specifications?.IMEI || '',
        specifications: data.ocrResults?.specifications || {},
        condition: data.ocrResults?.condition || 'Good',
      },
      photoUrl: data.photoUrl,
      ocrText: data.ocrResults?.text,
    }));

    // Déterminer l'étape à reprendre à partir de businessMeta.draftStep
    const savedStep = (data.businessMeta as any)?.draftStep ?? 1;
    setCurrentStep(savedStep);

    toast({ title: "Draft repris", description: `Reprise de l'évaluation — ${data.deviceType} ${data.deviceModel}` });
  }, [draftTradeIn, resumeDraftId]);

  // Corriger currentStep si on est sur une étape désactivée une fois les données chargées
  useEffect(() => {
    if (continueWithIdRef.current) return;
    if (workflowSteps && workflowSteps.length > 0) {
      if (!isStepEnabled(currentStep)) {
        const nextEnabled = findNextEnabledStep(currentStep - 1);
        console.log(`[Workflow] Étape ${currentStep} désactivée, redirection vers étape ${nextEnabled}`);
        setCurrentStep(nextEnabled);
      }
    }
  }, [workflowSteps, currentStep]);
  
  // Recalculer le prix quand deviceInfo, checklist ou diagnostic changent
  // Ne pas recalculer si on est en mode reprise (continueWithId) car le prix a été validé par l'admin
  useEffect(() => {
    if (continueWithIdRef.current) return;
    if (!isPricingDataLoading && tradeInData.deviceInfo) {
      const valuationFactors = calculateValuationFactors(pricingRules);
      
      if (valuationFactors) {
        const factorsChanged = 
          !tradeInData.pricingFactors ||
          tradeInData.pricingFactors.finalPrice !== valuationFactors.finalPrice ||
          tradeInData.pricingFactors.basePrice !== valuationFactors.basePrice ||
          tradeInData.pricingFactors.adjustments.length !== valuationFactors.adjustments.length;
        
        if (factorsChanged) {
          setTradeInData(prev => ({
            ...prev,
            valueRange: valuationFactors.finalPrice > 0 ? {
              min: Math.floor(valuationFactors.finalPrice * 0.8),
              max: Math.ceil(valuationFactors.finalPrice * 1.2)
            } : prev.valueRange,
            pricingFactors: valuationFactors,
            evaluationValue: valuationFactors.finalPrice
          }));
        }
      }
    }
  }, [isPricingDataLoading, tradeInData.deviceInfo, tradeInData.checklist, tradeInData.diagnosticData, getBasePrice]);
  
  // Recalculer avec batterie et rapport dès qu'ils sont disponibles
  useEffect(() => {
    if (continueWithIdRef.current) return;
    if (
      tradeInData.reportData?.batteryCapacity !== undefined &&
      tradeInData.deviceInfo?.deviceModel
    ) {
      const valuationFactors = calculateValuationFactors(pricingRules);
      
      if (valuationFactors) {
        setTradeInData(prev => ({
          ...prev,
          pricingFactors: valuationFactors,
          evaluationValue: valuationFactors.finalPrice,
          valueRange: {
            min: Math.floor(valuationFactors.finalPrice * 0.8),
            max: Math.ceil(valuationFactors.finalPrice * 1.2)
          }
        }));
      }
    }
  }, [tradeInData.reportData?.batteryCapacity, tradeInData.deviceInfo?.deviceModel, isPricingRulesLoading]);
  
  // Hook pour récupérer la configuration de diagnostic de l'admin
  const { data: diagnosticConfig, isLoading: isDiagnosticConfigLoading, error: diagnosticConfigError } = useDiagnosticConfig();
  
  // Calcul memoizé de isPriceConditional - évite les mutations d'état et les re-renders
  const isPriceConditional = useMemo(() => {
    const cosmeticSkipped = tradeInData.skippedCosmeticSteps?.length ?? 0;
    const functionalSkipped = tradeInData.skippedFunctionalTests?.length ?? 0;
    return cosmeticSkipped > 0 || functionalSkipped > 0;
  }, [tradeInData.skippedCosmeticSteps, tradeInData.skippedFunctionalTests]);
  
  // Form pour les informations client avec validation
  const customerInfoForm = useForm<CustomerInfoInsert>({
    resolver: zodResolver(customerInfoInsertSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      address: {
        line1: '',
        line2: '',
        postalCode: '',
        city: '',
        country: 'France'
      },
      idNumber: '',
      rib: '',
      orangeMoneyNumber: ''
    }
  });

  // Calcule les facteurs d'évaluation basés sur les données de l'appareil et son état
  const calculateValuationFactors = (rulesParam?: typeof pricingRules) => {
    console.log('📊 [calculateValuationFactors] DÉBUT - Données disponibles:', {
      hasDeviceInfo: !!tradeInData.deviceInfo,
      hasPartAnalysis: !!tradeInData.partAnalysis,
      partAnalysisLength: tradeInData.partAnalysis?.length,
      hasBatteryData: !!tradeInData.reportData?.batteryCapacity,
      hasChecklist: !!tradeInData.checklist,
      checklistKeys: Object.keys(tradeInData.checklist || {}).length,
      hasRules: !!rulesParam || !!pricingRules
    });
    
    if (!tradeInData.deviceInfo) {
      console.log('❌ [calculateValuationFactors] Pas de deviceInfo');
      return undefined;
    }
    
    // Utiliser le paramètre rulesParam ou la valeur globale pricingRules
    const rules = rulesParam || pricingRules;
    
    const deviceInfo = tradeInData.deviceInfo;
    
    // Déterminer la brand à partir du modèle de l'appareil
    let brand = 'Apple'; // Default to Apple
    if (deviceInfo.deviceModel?.toLowerCase().includes('samsung') || 
        deviceInfo.deviceModel?.toLowerCase().includes('galaxy')) {
      brand = 'Samsung';
    } else if (deviceInfo.deviceModel?.toLowerCase().includes('pixel') ||
               deviceInfo.deviceModel?.toLowerCase().includes('google')) {
      brand = 'Google';
    }
    
    // Calculer le prix de base en utilisant notre hook
    const basePrice = calculateTotalPrice(
      deviceInfo.deviceType,
      brand, // Utiliser la brand détectée
      deviceInfo.deviceModel,
      deviceInfo.specifications
    );
    
    // Définir la fourchette de prix si elle n'existe pas déjà
    if (!tradeInData.valueRange) {
      setTradeInData(prev => ({
        ...prev,
        valueRange: {
          min: Math.floor(basePrice * 0.8),
          max: Math.ceil(basePrice * 1.2)
        }
      }));
    }
    
    const adjustments = [];
    
    // Ajouter des ajustements basés sur la RAM si spécifiée
    if (deviceInfo.specifications?.RAM) {
      const ramMatch = deviceInfo.specifications.RAM.match(/(\d+)GB/);
      if (ramMatch && parseInt(ramMatch[1]) >= 16) {
        adjustments.push({
          factor: 'RAM étendue (16GB+)',
          impact: 50,
          isPercentage: false,
          description: 'Supplément pour mémoire vive étendue',
          category: 'technical'
        });
      }
    }
    
    // Ajouter des décotes cosmétiques basées sur les grades d'analyse cosmétique (Step 1)
    if (tradeInData.partAnalysis && tradeInData.partAnalysis.length > 0) {
      // Fallback values si rules n'est pas chargé
      const defaultCosmeticDiscounts: Record<string, { screen: number; case: number }> = {
        'A+': { screen: 0, case: 0 },
        'A': { screen: 0, case: 0 },
        'B': { screen: 5, case: 3 },
        'C': { screen: 10, case: 8 },
        'D': { screen: 15, case: 12 }
      };
      
      // Fonction pour obtenir le discount
      const getDiscount = (grade: string, type: 'screen' | 'case'): number => {
        if (grade === 'A+') return 0;
        if (rules && rules.cosmetic) {
          const cosmeticRule = rules.cosmetic.find(r => r.grade === grade);
          return cosmeticRule ? (type === 'screen' ? cosmeticRule.screenDiscount : cosmeticRule.caseDiscount) : 0;
        }
        return defaultCosmeticDiscounts[grade]?.[type] || 0;
      };
      
      // Fonction pour convertir grade à score numérique
      const gradeToScore = (grade: string): number => {
        switch (grade) {
          case 'A+': return 5;
          case 'A': return 4;
          case 'B': return 3;
          case 'C': return 2;
          case 'D': return 1;
          default: return 2;
        }
      };
      
      // Fonction pour convertir score numérique à grade
      const scoreToGrade = (score: number): string => {
        const rounded = Math.round(score);
        if (rounded >= 5) return 'A+';
        if (rounded >= 4) return 'A';
        if (rounded >= 3) return 'B';
        if (rounded >= 2) return 'C';
        return 'D';
      };
      
      // Séparer les parts par type
      const screenParts = tradeInData.partAnalysis.filter(p => p.partType === 'Écran');
      const backParts = tradeInData.partAnalysis.filter(p => p.partType === 'Dos');
      const frameParts = tradeInData.partAnalysis.filter(p => p.partType === 'Châssis');
      
      // Traiter Écran
      if (screenParts.length > 0) {
        const screenGrade = screenParts[0].grade;
        const screenDiscount = getDiscount(screenGrade, 'screen');
        if (screenDiscount > 0) {
          adjustments.push({
            factor: `Grade cosmétique Écran (${screenGrade})`,
            impact: screenDiscount,
            isPercentage: true,
            description: `Décote pour grade ${screenGrade} sur Écran`,
            category: 'cosmetic'
          });
        }
      }
      
      // Traiter Dos
      if (backParts.length > 0) {
        const backGrade = backParts[0].grade;
        const backDiscount = getDiscount(backGrade, 'case');
        if (backDiscount > 0) {
          adjustments.push({
            factor: `Grade cosmétique Dos (${backGrade})`,
            impact: backDiscount,
            isPercentage: true,
            description: `Décote pour grade ${backGrade} sur Dos`,
            category: 'cosmetic'
          });
        }
      }
      
      // Traiter Châssis - moyenne
      if (frameParts.length > 0) {
        const frameScores = frameParts.map(p => gradeToScore(p.grade));
        const averageScore = frameScores.reduce((a, b) => a + b, 0) / frameScores.length;
        const frameAverageGrade = scoreToGrade(averageScore);
        const frameDiscount = getDiscount(frameAverageGrade, 'case');
        if (frameDiscount > 0) {
          adjustments.push({
            factor: `Grade cosmétique Châssis (${frameAverageGrade})`,
            impact: frameDiscount,
            isPercentage: true,
            description: `Décote pour grade moyen ${frameAverageGrade} sur Châssis`,
            category: 'cosmetic'
          });
        }
      }
    }
    
    // Ajouter des ajustements basés sur le checklist (étapes 3 et 4)
    if (tradeInData.checklist) {
      // Condition de la coque - pas d'ajustement (cosmétique seulement, déjà couvert par Step 1)
      // case-good est pour validation, pas pour déduction prix
      
      // Condition de l'écran
      if (tradeInData.checklist['screen-working'] === false) {
        // Récupérer le coût de réparation de l'écran
        const screenRepairCost = getDefaultRepairCost('screen');
        adjustments.push({
          factor: 'Écran défectueux',
          impact: screenRepairCost,
          isPercentage: false,
          description: 'Coût de réparation de l\'écran',
          category: 'repair'
        });
      }
      
      // Condition de la batterie (Samsung - décote fixe 500 DHS si batterie faible)
      if (tradeInData.checklist['holds-charge'] === false) {
        const batteryRepairCost = rules ? PricingRulesUtil.getSamsungBatteryWeakDeduction(rules) : 500;
        adjustments.push({
          factor: 'Batterie faible',
          impact: batteryRepairCost,
          isPercentage: false,
          description: `Décote batterie faible Samsung: ${batteryRepairCost} DHS`,
          category: 'repair'
        });
      }
      
      // Condition des boutons physiques
      if (tradeInData.checklist['buttons-working'] === false) {
        const buttonsRepairCost = getDefaultRepairCost('buttons');
        adjustments.push({
          factor: 'Boutons défectueux',
          impact: buttonsRepairCost,
          isPercentage: false,
          description: 'Coût de réparation des boutons',
          category: 'repair'
        });
      }
      
      // Condition de la caméra
      if (tradeInData.checklist['camera-working'] === false) {
        const cameraRepairCost = getDefaultRepairCost('camera');
        adjustments.push({
          factor: 'Caméra défectueuse',
          impact: cameraRepairCost,
          isPercentage: false,
          description: 'Coût de réparation de la caméra',
          category: 'repair'
        });
      }
      
      // Gestion des tests configurables de l'étape 4 (mode manuel et app)
      // Appliquer les déductions pour les tests fonctionnels échoués (step 4)
      // Les IDs des tests viennent de availableTests
      console.log('🔍 [Calcul Tests] Checklist complet:', JSON.stringify(tradeInData.checklist));
      console.log('🔍 [Calcul Tests] testToComponentMapping keys:', Object.keys(testToComponentMapping));
      
      Object.entries(tradeInData.checklist).forEach(([testId, passed]) => {
        console.log(`🔍 [Calcul Tests] Test: ${testId} = ${passed}`);
        if (passed === false) {
          // Chercher le coût de réparation pour ce test (dynamiquement)
          const repairCost = getTestRepairCost(testId);
          console.log(`🔍 [Calcul Tests] repairCost pour ${testId}:`, repairCost);
          
          if (repairCost > 0) {
            const testDef = availableTests.find(t => t.id === testId);
            const testName = testDef?.name || testId;
            
            adjustments.push({
              factor: `Réparation - ${testName}`,
              impact: repairCost,
              isPercentage: false,
              description: `Test fonctionnel échoué: ${testName}`,
              category: 'functional'
            });
            
            console.log(`✅ [Tests Fonctionnels] Test échoué: ${testName}, Coût: ${repairCost} DHS`);
          } else {
            console.log(`❌ [Tests Fonctionnels] Pas de coût trouvé pour: ${testId}`);
          }
        }
      });
    }
    
    // Ajout d'ajustements techniques basés sur les données diagnostiques
    if (tradeInData.diagnosticData?.score) {
      const diagnosticScore = tradeInData.diagnosticData.score;
      if (diagnosticScore > 80) {
        adjustments.push({
          factor: 'Diagnostic excellent',
          impact: -3, // Bonus (impact négatif = augmentation)
          isPercentage: true,
          description: 'Bonus pour excellent diagnostic vidéo',
          category: 'technical'
        });
      } else if (diagnosticScore < 60) {
        adjustments.push({
          factor: 'Diagnostic faible',
          impact: 8,
          isPercentage: true,
          description: 'Décote pour diagnostic vidéo faible',
          category: 'technical'
        });
      }
    }
    
    // ========== AJOUT DÉCOTE BATTERIE DEPUIS RAPPORT STEP 1 ==========
    if (tradeInData.reportData?.batteryCapacity !== undefined) {
      const batteryCapacity = tradeInData.reportData.batteryCapacity;
      const batteryDiscountRate = rules ? PricingRulesUtil.getBatteryDiscountRate(rules) : 0.7;
      // Décote de 100% jusqu'à 80% (0.7% par % manquant), plafonné à 80%
      const missingBattery = 100 - batteryCapacity;
      const cappedMissingBattery = Math.min(20, missingBattery); // Plafonner à 20% manquant (= 80% de batterie)
      
      console.log('🔋 [Calcul Batterie] Capacité:', batteryCapacity + '%');
      console.log('🔋 [Calcul Batterie] Taux de décote (par % manquant):', batteryDiscountRate + '%');
      console.log('🔋 [Calcul Batterie] Manquant (avant plafond):', missingBattery + '%');
      console.log('🔋 [Calcul Batterie] Manquant (après plafond à 80%):', cappedMissingBattery + '%');
      
      if (cappedMissingBattery > 0) {
        const discountPercentage = cappedMissingBattery * batteryDiscountRate;
        console.log('🔋 [Calcul Batterie] Décote totale:', discountPercentage.toFixed(2) + '%');
        
        adjustments.push({
          factor: 'Décote batterie',
          impact: discountPercentage,
          isPercentage: true,
          description: `Batterie à ${batteryCapacity}% (${cappedMissingBattery}% manquant × ${batteryDiscountRate}% = ${discountPercentage.toFixed(2)}%)`,
          category: 'technical'
        });
      }
    }
    // ====================================================================
    
    // ========== DÉCOTES HISTORIQUE DES PIÈCES (OCR Apple) ==========
    if (tradeInData.partsHistoryStatus) {
      const { battery_status, screen_status, camera_status } = tradeInData.partsHistoryStatus;

      // Batterie changée → si pas de données batterie déjà, appliquer décote comme si 80%
      if (battery_status === 'Changed' || battery_status === 'Unknown') {
        if (tradeInData.reportData?.batteryCapacity === undefined) {
          const batteryDiscountRate = rules ? PricingRulesUtil.getBatteryDiscountRate(rules) : 0.7;
          const assumedMissing = 20; // 100 - 80
          const discountPercentage = assumedMissing * batteryDiscountRate;
          adjustments.push({
            factor: 'Batterie non originale',
            impact: discountPercentage,
            isPercentage: true,
            description: `Batterie remplacée (${battery_status}) — santé supposée à 80% (${assumedMissing}% manquant × ${batteryDiscountRate}% = ${discountPercentage.toFixed(2)}%)`,
            category: 'technical'
          });
        }
      }

      // Écran changé → coût de remplacement écran
      if (screen_status === 'Changed' || screen_status === 'Unknown') {
        const screenRepairCost = rules
          ? PricingRulesUtil.getRepairCost(rules, 'screen')
          : getRepairCostSync('screen', tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
        if (screenRepairCost > 0) {
          adjustments.push({
            factor: 'Écran non original',
            impact: screenRepairCost,
            isPercentage: false,
            description: `Écran remplacé (${screen_status}) — déduction coût remplacement écran`,
            category: 'repair'
          });
        }
      }

      // Caméra changée → coût de remplacement caméra
      if (camera_status === 'Changed' || camera_status === 'Unknown') {
        const cameraRepairCost = rules
          ? PricingRulesUtil.getRepairCost(rules, 'camera')
          : getRepairCostSync('camera', tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
        if (cameraRepairCost > 0) {
          adjustments.push({
            factor: 'Caméra non originale',
            impact: cameraRepairCost,
            isPercentage: false,
            description: `Caméra remplacée (${camera_status}) — déduction coût remplacement caméra`,
            category: 'repair'
          });
        }
      }
    }
    // ====================================================================

    // Calculer le prix final après ajustements
    console.log('💰 [Calcul Prix] Prix de base:', basePrice, 'DHS');
    console.log('📊 [Calcul Prix] Nombre d\'ajustements:', adjustments.length);
    
    let finalPrice = basePrice;
    adjustments.forEach((adjustment, idx) => {
      let deduction = 0;
      if (adjustment.isPercentage) {
        deduction = (basePrice * adjustment.impact) / 100;
        console.log(`  ${idx + 1}. ${adjustment.factor}: -${adjustment.impact.toFixed(2)}% = -${deduction.toFixed(0)} DHS`);
      } else {
        deduction = adjustment.impact;
        console.log(`  ${idx + 1}. ${adjustment.factor}: -${deduction.toFixed(0)} DHS`);
      }
      finalPrice -= deduction;
    });
    
    console.log('💰 [Calcul Prix] Prix AVANT arrondi:', finalPrice.toFixed(0), 'DHS');
    
    // S'assurer que le prix ne descend pas en dessous de 0
    finalPrice = Math.max(0, finalPrice);
    
    // Arrondir le prix final à la dizaine la plus proche
    finalPrice = Math.round(finalPrice / 10) * 10;
    
    console.log('💰 [Calcul Prix] PRIX FINAL (après arrondi):', finalPrice, 'DHS');
    console.log('========================================');
    
    return {
      basePrice,
      adjustments,
      repairCosts: adjustments
        .filter(adj => adj.category === 'repair')
        .map(adj => ({
          part: adj.factor,
          cost: adj.impact,
          needsReplacement: true
        })),
      finalPrice
    };
  };

  /**
   * Organise les résultats d'analyse en catégories structurées
   * @returns Données d'analyse organisées par catégorie
   */
  const organizeAnalysisData = () => {
    // Structure pour contenir les données organisées
    const categorizedData: CategoryAnalysis[] = [
      {
        category: 'Cosmétique',
        score: 0,
        grade: 'N/A',
        weightInPricing: 0.3, // 30% d'influence sur le prix
        parts: []
      },
      {
        category: 'Fonctionnel',
        score: 0,
        grade: 'N/A',
        weightInPricing: 0.4, // 40% d'influence sur le prix
        parts: []
      },
      {
        category: 'Technique',
        score: 0,
        grade: 'N/A',
        weightInPricing: 0.3, // 30% d'influence sur le prix
        parts: []
      }
    ];

    // 1. Organiser les analyses cosmétiques (partAnalysis)
    if (tradeInData.partAnalysis && tradeInData.partAnalysis.length > 0) {
      const cosmeticCategory = categorizedData.find(cat => cat.category === 'Cosmétique');
      if (cosmeticCategory) {
        cosmeticCategory.parts = [...tradeInData.partAnalysis];
        
        // Calculer le score moyen et attribuer un grade
        const avgScore = cosmeticCategory.parts.reduce((sum, part) => sum + part.score, 0) / cosmeticCategory.parts.length;
        cosmeticCategory.score = Math.round(avgScore);
        cosmeticCategory.grade = getGradeFromScore(avgScore);
      }
    }
    
    // 2. Organiser les analyses fonctionnelles (testResults)
    if (tradeInData.testResults && tradeInData.testResults.length > 0) {
      const functionalCategory = categorizedData.find(cat => cat.category === 'Fonctionnel');
      
      if (functionalCategory) {
        // Convertir les testResults en format PartAnalysis pour uniformité
        functionalCategory.parts = tradeInData.testResults.map(test => ({
          partType: test.name,
          grade: test.status === 'success' ? 'A' : (test.status === 'failure' ? 'E' : 'C'),
          score: test.status === 'success' ? 100 : (test.status === 'failure' ? 0 : 50),
          defects: test.status === 'failure' ? [test.details || 'Défectueux'] : [],
          details: test.details || ''
        }));
        
        // Calculer le score moyen et attribuer un grade
        const successCount = tradeInData.testResults.filter(test => test.status === 'success').length;
        const functionalScore = (successCount / tradeInData.testResults.length) * 100;
        functionalCategory.score = Math.round(functionalScore);
        functionalCategory.grade = getGradeFromScore(functionalScore);
      }
    }
    
    // 3. Organiser les analyses techniques (reportData)
    if (tradeInData.reportData) {
      const technicalCategory = categorizedData.find(cat => cat.category === 'Technique');
      const reportData = tradeInData.reportData;
      
      // Créer des analyses techniques à partir des données du rapport
      const technicalParts: PartAnalysis[] = [];
      
      // Batterie
      if (reportData.batteryCapacity !== undefined) {
        technicalParts.push({
          partType: 'Batterie',
          grade: getGradeFromScore(reportData.batteryCapacity),
          score: reportData.batteryCapacity,
          defects: reportData.batteryCapacity < 80 ? [`Capacité réduite (${reportData.batteryCapacity}%)`] : [],
          details: `Capacité: ${reportData.batteryCapacity}%, Cycles: ${reportData.batteryCycles || 'N/A'}`
        });
      }
      
      // Composants authentiques
      if (reportData.componentAuthenticity) {
        const auth = reportData.componentAuthenticity;
        
        // Écran (chercher "ecran" en français ou "display" en anglais)
        const screenAuth = auth.ecran || auth.display;
        if (screenAuth) {
          technicalParts.push({
            partType: 'Écran original',
            grade: screenAuth === 'Original' ? 'A' : 'E',
            score: screenAuth === 'Original' ? 100 : 0,
            defects: screenAuth !== 'Original' ? ['Composant non original'] : [],
            details: `État: ${screenAuth}`
          });
        }
        
        // Caméra frontale (chercher "cameraAvant" en français ou "frontCamera" en anglais)
        const frontCameraAuth = auth.cameraAvant || auth.frontCamera;
        if (frontCameraAuth) {
          technicalParts.push({
            partType: 'Caméra frontale',
            grade: frontCameraAuth === 'Original' ? 'A' : 'E',
            score: frontCameraAuth === 'Original' ? 100 : 0,
            defects: frontCameraAuth !== 'Original' ? ['Composant non original'] : [],
            details: `État: ${frontCameraAuth}`
          });
        }
        
        // Caméra arrière (chercher "cameraArriere" en français ou "rearCamera" en anglais)
        const rearCameraAuth = auth.cameraArriere || auth.rearCamera;
        if (rearCameraAuth) {
          technicalParts.push({
            partType: 'Caméra arrière',
            grade: rearCameraAuth === 'Original' ? 'A' : 'E',
            score: rearCameraAuth === 'Original' ? 100 : 0,
            defects: rearCameraAuth !== 'Original' ? ['Composant non original'] : [],
            details: `État: ${rearCameraAuth}`
          });
        }
        
        // Batterie (chercher "batterie" en français ou "battery" en anglais)
        const batteryAuth = auth.batterie || auth.battery;
        if (batteryAuth) {
          technicalParts.push({
            partType: 'Batterie originale',
            grade: batteryAuth === 'Original' ? 'A' : 'E',
            score: batteryAuth === 'Original' ? 100 : 0,
            defects: batteryAuth !== 'Original' ? ['Composant non original'] : [],
            details: `État: ${batteryAuth}`
          });
        }
      }
      
      // Sécurité
      if (reportData.securityStatus) {
        const sec = reportData.securityStatus;
        
        technicalParts.push({
          partType: 'Sécurité iCloud',
          grade: sec.iCloudLock === 'Unlocked' ? 'A' : 'E',
          score: sec.iCloudLock === 'Unlocked' ? 100 : 0,
          defects: sec.iCloudLock !== 'Unlocked' ? ['Appareil verrouillé'] : [],
          details: `État: ${sec.iCloudLock}`
        });
        
        technicalParts.push({
          partType: 'Find My iPhone',
          grade: sec.findMyiPhone === 'Disabled' ? 'A' : 'C',
          score: sec.findMyiPhone === 'Disabled' ? 100 : 50,
          defects: sec.findMyiPhone !== 'Disabled' ? ['Service activé'] : [],
          details: `État: ${sec.findMyiPhone}`
        });
      }
      
      // Stockage
      if (reportData.storagePercentage !== undefined) {
        const storageScore = 100 - reportData.storagePercentage;
        technicalParts.push({
          partType: 'Espace disponible',
          grade: getGradeFromScore(storageScore),
          score: storageScore,
          defects: storageScore < 60 ? ['Stockage très utilisé'] : [],
          details: `${reportData.storageAvailable}GB libres sur ${reportData.storageTotal}GB`
        });
      }
      
      // Ajouter les analyses techniques à la catégorie
      if (technicalCategory) {
        technicalCategory.parts = technicalParts;
        
        // Calculer le score moyen et attribuer un grade
        const avgScore = technicalParts.reduce((sum, part) => sum + part.score, 0) / technicalParts.length;
        technicalCategory.score = Math.round(avgScore);
        technicalCategory.grade = getGradeFromScore(avgScore);
      }
    }
    
    return categorizedData;
  };
  
  /**
   * Convertit un score numérique en grade alphabétique
   */
  const getGradeFromScore = (score: number): string => {
    if (score >= 97) return 'A+';
    if (score >= 93) return 'A';
    if (score >= 90) return 'A-';
    if (score >= 87) return 'B+';
    if (score >= 83) return 'B';
    if (score >= 80) return 'B-';
    if (score >= 77) return 'C+';
    if (score >= 73) return 'C';
    if (score >= 70) return 'C-';
    if (score >= 67) return 'D+';
    if (score >= 63) return 'D';
    if (score >= 60) return 'D-';
    return 'E';
  };

  /**
   * Calcule le prix en fonction des analyses structurées
   * Utilise le modèle de décote avec un prix de base maximal
   */
  const calculateEvaluationValue = () => {
    if (!tradeInData.deviceInfo) return 0;
    
    // Déterminer la marque
    let brand = 'Apple';
    if (tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('samsung') || 
        tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('galaxy')) {
      brand = 'Samsung';
    } else if (tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('pixel') ||
               tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('google')) {
      brand = 'Google';
    }
    
    // Vérifier la disponibilité de l'appareil
    const deviceAvailable = isDeviceAvailable(
      tradeInData.deviceInfo.deviceType,
      brand,
      tradeInData.deviceInfo.deviceModel
    );
    
    if (!deviceAvailable) {
      // Appareil non disponible pour la reprise
      setTradeInData(prev => ({
        ...prev,
        evaluationValue: 0,
        isEligible: false,
        ineligibilityReason: 'Cet appareil n\'est pas disponible pour la reprise. Veuillez consulter notre catalogue des modèles acceptés.'
      }));
      return 0;
    }
    
    // Obtenir les données d'analyse organisées
    const categoryAnalyses = organizeAnalysisData();
    const technicalCategory = categoryAnalyses.find(cat => cat.category === 'Technique');
    
    // Obtenir le prix de base maximal pour l'appareil en utilisant le hook
    const deviceInfo = tradeInData.deviceInfo;
    
    // Calculer le prix de base en utilisant le hook (brand déjà déterminé plus haut)
    const basePrice = calculateTotalPrice(
      deviceInfo.deviceType,
      brand,
      deviceInfo.deviceModel,
      deviceInfo.specifications
    );
    
    let finalPrice = basePrice;
    
    // Liste des décotes à appliquer
    const adjustments: Array<{
      factor: string;
      impact: number;
      isPercentage: boolean;
      description: string;
      category: string;
    }> = [];
    
    // Liste des coûts de réparation
    const repairCosts: Array<{
      part: string;
      cost: number;
      needsReplacement: boolean;
    }> = [];
    
    // Tracker les composants qui ont déjà un coût de réparation (pour éviter double décote)
    const componentsWithRepairCost = new Set<string>();
    
    // 1. Vérifier s'il y a des défauts spécifiques qui nécessitent des coûts de réparation cosmétique
    // Si coût de réparation requis = pas de décote cosmétique (un seul impact)
    // categoryAnalyses déjà déclaré au début pour vérifier iCloud
    const cosmeticCategory = categoryAnalyses.find(cat => cat.category === 'Cosmétique');
    if (cosmeticCategory?.parts) {
      cosmeticCategory.parts.forEach(part => {
        // Utiliser le seuil configurable pour l'écran
        const screenThreshold = pricingRules ? PricingRulesUtil.getRepairThreshold(pricingRules, 'Écran') : 60;
        if (part.partType === 'screen' && part.score < screenThreshold) {
          // L'écran est gravement endommagé et nécessite un remplacement
          const screenRepairCost = pricingRules ? PricingRulesUtil.getRepairCost(pricingRules, 'screen') : getRepairCostSync('screen', tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
          
          repairCosts.push({
            part: 'Écran',
            cost: screenRepairCost,
            needsReplacement: true
          });
          
          adjustments.push({
            factor: 'Écran endommagé',
            impact: screenRepairCost,
            isPercentage: false,
            description: 'Coût de remplacement de l\'écran',
            category: 'repair'
          });
          
          finalPrice -= screenRepairCost;
          componentsWithRepairCost.add('screen');
        }
        
        // Utiliser le seuil configurable pour le dos
        const backThreshold = pricingRules ? PricingRulesUtil.getRepairThreshold(pricingRules, 'Dos') : 70;
        if (part.partType === 'back' && part.score < backThreshold) {
          // Le dos de l'appareil est endommagé
          const backRepairCost = pricingRules ? PricingRulesUtil.getRepairCost(pricingRules, 'back_glass') : getRepairCostSync('back', tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
          
          repairCosts.push({
            part: 'Coque arrière',
            cost: backRepairCost,
            needsReplacement: true
          });
          
          adjustments.push({
            factor: 'Coque arrière endommagée',
            impact: backRepairCost,
            isPercentage: false,
            description: 'Coût de remplacement de la coque arrière',
            category: 'repair'
          });
          
          finalPrice -= backRepairCost;
          componentsWithRepairCost.add('back');
        }
      });
    }
    
    // 1b. Appliquer décotes cosmétiques uniquement si PAS de réparation requise
    if (cosmeticCategory && cosmeticCategory.parts) {
      cosmeticCategory.parts.forEach(part => {
        let partType: 'screen' | 'back' | undefined;
        let partName = '';
        
        if (part.partType.toLowerCase().includes('screen') || part.partType.toLowerCase().includes('écran')) {
          partType = 'screen';
          partName = 'Écran';
        } else if (part.partType.toLowerCase().includes('back') || part.partType.toLowerCase().includes('coque') || part.partType.toLowerCase().includes('dos')) {
          partType = 'back';
          partName = 'Coque';
        }
        
        // Ne pas appliquer décote cosmétique si réparation déjà appliquée
        if (partType && !componentsWithRepairCost.has(partType)) {
          const decote = getDiscountForGrade(part.grade, partType);
          
          if (decote > 0) {
            const decoteValue = (basePrice * decote) / 100;
            finalPrice -= decoteValue;
            
            adjustments.push({
              factor: `Grade ${partName} ${part.grade}`,
              impact: decote,
              isPercentage: true,
              description: `Décote de ${decote}% pour l'état cosmétique du ${partName.toLowerCase()}`,
              category: 'cosmetic'
            });
          }
        }
      });
    }
    
    // 2. Appliquer les coûts de réparation pour les problèmes fonctionnels
    const functionalCategory = categoryAnalyses.find(cat => cat.category === 'Fonctionnel');
    if (functionalCategory?.parts) {
      // Vérifier les défauts spécifiques des fonctionnalités qui nécessitent réparation
      functionalCategory.parts.forEach(part => {
        if (part.score < 50) {
          let componentType = '';
          let componentName = '';
          let originalPartType = '';
          
          // Déterminer le type de composant
          if (part.partType.includes('Caméra')) {
            componentType = 'camera';
            componentName = part.partType;
            originalPartType = 'Caméra originale';
          } else if (part.partType.includes('Batterie')) {
            componentType = 'battery';
            componentName = 'Batterie';
            originalPartType = 'Batterie originale';
          } else if (part.partType.includes('Bouton') || part.partType.includes('Port')) {
            componentType = 'button';
            componentName = part.partType;
          }
          
          if (componentType) {
            const repairCost = getRepairCostSync(componentType, tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
            
            if (repairCost > 0) {
              repairCosts.push({
                part: componentName,
                cost: repairCost,
                needsReplacement: true
              });
              
              // Appliquer directement le coût de réparation
              finalPrice -= repairCost;
              
              adjustments.push({
                factor: `${componentName} défectueux`,
                impact: repairCost,
                isPercentage: false,
                description: `Coût de réparation de ${componentName}`,
                category: 'repair'
              });
            }
          }
        }
      });
    }
    
    // 3. Appliquer les décotes techniques
    if (technicalCategory) {
      // Vérifier iCloud - info pour le contrat (pas d'impact sur le prix)
      const securityPart = technicalCategory.parts.find(part => part.partType === 'Sécurité iCloud');
      if (securityPart) {
        if (securityPart.score < 50) {
          // iCloud est lié - information pour le contrat
          adjustments.push({
            factor: 'iCloud lié - Désactivation requise',
            impact: 0,
            isPercentage: false,
            description: 'iCloud est actuellement lié à l\'appareil. Une preuve de désactivation sera requise pour finaliser le contrat.',
            category: 'contract_requirement'
          });
          
          // Marquer pour le contrat
          setTradeInData(prev => ({
            ...prev,
            contractRequirements: {
              iCloudDisableRequired: true,
              iCloudCurrentStatus: 'ACTIVE',
              requiredForContractSigning: true
            }
          }));
        } else {
          // iCloud n'est pas lié
          adjustments.push({
            factor: 'iCloud non lié',
            impact: 0,
            isPercentage: false,
            description: 'iCloud n\'est pas lié à l\'appareil',
            category: 'contract_requirement'
          });
        }
      }
      
      // Batterie - Si non-originale, ajouter coût de réparation (une seule fois)
      const batteryOriginalPart = technicalCategory.parts.find(part => part.partType === 'Batterie originale');
      const batteryIsOriginal = batteryOriginalPart && batteryOriginalPart.score >= 50; // score >= 50 = batterie originale selon test
      
      if (!batteryIsOriginal && batteryOriginalPart && !componentsWithRepairCost.has('battery')) {
        // Batterie non-originale = considérer qu'elle doit être remplacée
        const batteryRepairCost = getRepairCostSync('battery', tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
        
        if (batteryRepairCost > 0) {
          repairCosts.push({
            part: 'Batterie',
            cost: batteryRepairCost,
            needsReplacement: true
          });
          
          finalPrice -= batteryRepairCost;
          componentsWithRepairCost.add('battery');
          
          adjustments.push({
            factor: 'Batterie non-originale',
            impact: batteryRepairCost,
            isPercentage: false,
            description: 'Batterie non-originale → coût de remplacement',
            category: 'technical'
          });
        }
      } else if (batteryIsOriginal) {
        adjustments.push({
          factor: 'Batterie originale',
          impact: 0,
          isPercentage: true,
          description: `Batterie originale confirmée - aucun coût supplémentaire`,
          category: 'technical'
        });
      }
      
      // Composants non originaux (écran, caméra, etc.) - Si non-original = ajouter coût réparation
      technicalCategory.parts.forEach(part => {
        if (part.partType.includes('original') && part.partType !== 'Batterie originale' && part.score < 50) {
          // Composant non original = considérer qu'il doit être remplacé
          const componentName = part.partType.replace(' original', '');
          let repairType = '';
          
          // Mapper le nom du composant au type de réparation
          if (componentName.toLowerCase().includes('écran')) {
            repairType = 'screen';
          } else if (componentName.toLowerCase().includes('caméra')) {
            repairType = 'camera';
          } else if (componentName.toLowerCase().includes('coque')) {
            repairType = 'back';
          }
          
          // Ne pas ajouter de coût si ce composant a déjà un coût de réparation (éviter double décote)
          if (repairType && !componentsWithRepairCost.has(repairType)) {
            const repairCost = getRepairCostSync(repairType, tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
            
            if (repairCost > 0) {
              repairCosts.push({
                part: componentName,
                cost: repairCost,
                needsReplacement: true
              });
              
              finalPrice -= repairCost;
              
              adjustments.push({
                factor: `${componentName} non-original`,
                impact: repairCost,
                isPercentage: false,
                description: `Composant non-original → coût de remplacement`,
                category: 'technical'
              });
              
              componentsWithRepairCost.add(repairType);
            }
          }
        }
      });
    }
    
    // Aucun prix minimum - juste s'assurer que le prix ne soit pas négatif
    finalPrice = Math.max(0, finalPrice);
    
    // Arrondi configurable ou par défaut à 10€
    if (pricingRules && pricingRules.roundingInterval) {
      finalPrice = Math.round(finalPrice / pricingRules.roundingInterval) * pricingRules.roundingInterval;
    } else {
      // Arrondi par défaut à la dizaine
      finalPrice = Math.round(finalPrice / 10) * 10;
    }
    
    // Mettre à jour les facteurs de prix
    const pricingFactors = {
      basePrice: basePrice,
      adjustments: adjustments,
      repairCosts: repairCosts,
      finalPrice: finalPrice
    };
    
    // Stocker les facteurs de prix dans les données
    setTradeInData(prev => ({
      ...prev,
      pricingFactors,
      evaluationValue: finalPrice
    }));
    
    return finalPrice;
  };
  
  /**
   * Récupère le coût de réparation pour un composant spécifique 
   * depuis l'API des coûts de réparation
   * Retourne 0 si pas trouvé - aucune valeur hardcodée
   */
  const getRepairCost = async (componentType: string, deviceType?: string, deviceModel?: string): Promise<number> => {
    try {
      // Récupérer les coûts de réparation depuis l'API
      const response = await apiRequest('GET', '/api/admin/pricing/repairs');
      const repairCosts = await response.json();
      
      // Rechercher le coût correspondant au type d'appareil et au type de composant
      const matchingRepair = repairCosts.find((repair: any) => {
        return (
          (!deviceType || repair.deviceType === deviceType || repair.deviceType === 'All') &&
          (!deviceModel || repair.deviceModel === deviceModel || repair.deviceModel === 'All') &&
          repair.repairType.toLowerCase().includes(componentType.toLowerCase())
        );
      });
      
      if (matchingRepair) {
        return matchingRepair.cost;
      }
      
      // AUCUNE valeur hardcodée - retourner 0 si pas dans la DB
      // L'admin DOIT uploader les CSV pour avoir des coûts de réparation
      return 0;
      
    } catch (error) {
      console.error('Erreur lors de la récupération des coûts de réparation:', error);
      // En cas d'erreur, retourner 0 au lieu de fallback hardcodé
      return 0;
    }
  };
  
  /**
   * Version synchrone pour le calcul immédiat
   * Utilise le hook getDefaultRepairCost pour obtenir les valeurs
   */
  const getRepairCostSync = (componentType: string, deviceType?: string, deviceModel?: string): number => {
    // Utiliser notre hook pour obtenir le coût de réparation
    return getDefaultRepairCost(componentType);
  };

  /**
   * Calcule et retourne les facteurs de pricing détaillés
   * Cette fonction réutilise la logique de calculateEvaluationValue
   * mais retourne l'objet complet au lieu de juste le prix final
   */
  const calculatePricingFactors = (rulesParam?: typeof pricingRules) => {
    const rules = rulesParam || pricingRules;
    console.log('💰 [calculatePricingFactors] Calcul des facteurs de pricing...');
    
    if (!tradeInData.deviceInfo) {
      console.log('❌ [calculatePricingFactors] Pas d\'informations sur l\'appareil');
      return {
        basePrice: 0,
        adjustments: [{
          factor: 'Erreur de calcul',
          impact: 0,
          isPercentage: false,
          description: 'Informations sur l\'appareil manquantes',
          category: 'error'
        }],
        repairCosts: [],
        finalPrice: 0
      };
    }
    
    // Déterminer la marque
    let brand = 'Apple';
    if (tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('samsung') || 
        tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('galaxy')) {
      brand = 'Samsung';
    } else if (tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('pixel') ||
               tradeInData.deviceInfo.deviceModel?.toLowerCase().includes('google')) {
      brand = 'Google';
    }
    
    console.log('📱 [calculatePricingFactors] Appareil:', {
      deviceType: tradeInData.deviceInfo.deviceType,
      brand: brand,
      deviceModel: tradeInData.deviceInfo.deviceModel,
      specifications: tradeInData.deviceInfo.specifications
    });
    
    // Vérifier la disponibilité de l'appareil
    const deviceAvailable = isDeviceAvailable(
      tradeInData.deviceInfo.deviceType,
      brand,
      tradeInData.deviceInfo.deviceModel
    );
    
    console.log('🔍 [calculatePricingFactors] Appareil disponible?', deviceAvailable);
    
    if (!deviceAvailable) {
      console.log('❌ [calculatePricingFactors] Appareil NON disponible dans la base de données');
      return {
        basePrice: 0,
        adjustments: [{
          factor: 'Appareil non disponible',
          impact: 0,
          isPercentage: false,
          description: `L'appareil ${tradeInData.deviceInfo.deviceModel || 'inconnu'} n'est pas dans notre catalogue de prix. Veuillez contacter l'administrateur pour ajouter ce modèle via CSV.`,
          category: 'error'
        }],
        repairCosts: [],
        finalPrice: 0
      };
    }
    
    // Obtenir les données d'analyse organisées
    const categoryAnalyses = organizeAnalysisData();
    
    // Obtenir le prix de base (brand déjà déterminé plus haut)
    const deviceInfo = tradeInData.deviceInfo;
    
    const basePrice = calculateTotalPrice(
      deviceInfo.deviceType,
      brand,
      deviceInfo.deviceModel,
      deviceInfo.specifications
    );
    
    console.log('💵 [calculatePricingFactors] Prix de base calculé:', basePrice, 'DHS');
    
    // Si le prix de base est 0, ajouter une explication dans les ajustements
    if (basePrice === 0) {
      console.log('⚠️ [calculatePricingFactors] PRIX DE BASE = 0! Retour avec message d\'erreur');
      return {
        basePrice: 0,
        adjustments: [{
          factor: 'Prix de base introuvable',
          impact: 0,
          isPercentage: false,
          description: `Aucun prix trouvé pour ${brand} ${deviceInfo.deviceModel}. Vérifiez que ce modèle existe dans le catalogue de prix uploadé par l'admin.`,
          category: 'error'
        }],
        repairCosts: [],
        finalPrice: 0
      };
    }
    
    let finalPrice = basePrice;
    const adjustments: Array<{
      factor: string;
      impact: number;
      isPercentage: boolean;
      description: string;
      category: string;
    }> = [];
    
    const repairCosts: Array<{
      part: string;
      cost: number;
      needsReplacement: boolean;
    }> = [];
    
    const componentsWithRepairCost = new Set<string>();
    
    // 1. Vérifier les défauts cosmétiques qui nécessitent réparation
    const cosmeticCategory = categoryAnalyses.find(cat => cat.category === 'Cosmétique');
    if (cosmeticCategory?.parts) {
      cosmeticCategory.parts.forEach(part => {
        const screenThreshold = rules ? PricingRulesUtil.getRepairThreshold(rules, 'Écran') : 60;
        if (part.partType === 'screen' && part.score < screenThreshold) {
          const screenRepairCost = rules ? PricingRulesUtil.getRepairCost(rules, 'screen') : getRepairCostSync('screen', deviceInfo?.deviceType, deviceInfo?.deviceModel);
          
          repairCosts.push({
            part: 'Écran',
            cost: screenRepairCost,
            needsReplacement: true
          });
          
          adjustments.push({
            factor: 'Écran endommagé',
            impact: screenRepairCost,
            isPercentage: false,
            description: 'Coût de remplacement de l\'écran',
            category: 'repair'
          });
          
          finalPrice -= screenRepairCost;
          componentsWithRepairCost.add('screen');
        }
        
        const backThreshold = rules ? PricingRulesUtil.getRepairThreshold(rules, 'Dos') : 70;
        if (part.partType === 'back' && part.score < backThreshold) {
          const backRepairCost = rules ? PricingRulesUtil.getRepairCost(rules, 'back_glass') : getRepairCostSync('back', deviceInfo?.deviceType, deviceInfo?.deviceModel);
          
          repairCosts.push({
            part: 'Coque arrière',
            cost: backRepairCost,
            needsReplacement: true
          });
          
          adjustments.push({
            factor: 'Coque arrière endommagée',
            impact: backRepairCost,
            isPercentage: false,
            description: 'Coût de remplacement de la coque arrière',
            category: 'repair'
          });
          
          finalPrice -= backRepairCost;
          componentsWithRepairCost.add('back');
        }
      });
    }
    
    // 2. Appliquer décotes cosmétiques si pas de réparation
    if (cosmeticCategory?.parts) {
      cosmeticCategory.parts.forEach(part => {
        let partType: 'screen' | 'back' | undefined;
        let partName = '';
        
        if (part.partType.toLowerCase().includes('screen') || part.partType.toLowerCase().includes('écran')) {
          partType = 'screen';
          partName = 'Écran';
        } else if (part.partType.toLowerCase().includes('back') || part.partType.toLowerCase().includes('coque') || part.partType.toLowerCase().includes('dos')) {
          partType = 'back';
          partName = 'Coque';
        }
        
        if (partType && !componentsWithRepairCost.has(partType)) {
          const decote = getDiscountForGrade(part.grade, partType);
          
          if (decote > 0) {
            const decoteValue = (basePrice * decote) / 100;
            finalPrice -= decoteValue;
            
            adjustments.push({
              factor: `Grade ${partName} ${part.grade}`,
              impact: decote,
              isPercentage: true,
              description: `Décote de ${decote}% pour l'état cosmétique du ${partName.toLowerCase()}`,
              category: 'cosmetic'
            });
          }
        }
      });
    }
    
    // 3. Coûts de réparation fonctionnels
    const functionalCategory = categoryAnalyses.find(cat => cat.category === 'Fonctionnel');
    if (functionalCategory?.parts) {
      functionalCategory.parts.forEach(part => {
        if (part.score < 50) {
          let componentType = '';
          let componentName = '';
          
          if (part.partType.includes('Caméra')) {
            componentType = 'camera';
            componentName = part.partType;
          } else if (part.partType.includes('Batterie')) {
            componentType = 'battery';
            componentName = 'Batterie';
          } else if (part.partType.includes('Bouton') || part.partType.includes('Port')) {
            componentType = 'button';
            componentName = part.partType;
          }
          
          if (componentType) {
            const repairCost = getRepairCostSync(componentType, deviceInfo?.deviceType, deviceInfo?.deviceModel);
            
            if (repairCost > 0) {
              repairCosts.push({
                part: componentName,
                cost: repairCost,
                needsReplacement: true
              });
              
              finalPrice -= repairCost;
              
              adjustments.push({
                factor: `${componentName} défectueux`,
                impact: repairCost,
                isPercentage: false,
                description: `Coût de réparation de ${componentName}`,
                category: 'repair'
              });
            }
          }
        }
      });
    }
    
    // 4. Arrondir le prix final
    finalPrice = Math.max(0, finalPrice);
    if (rules?.roundingInterval) {
      finalPrice = Math.round(finalPrice / rules.roundingInterval) * rules.roundingInterval;
    } else {
      finalPrice = Math.round(finalPrice / 10) * 10;
    }
    
    return {
      basePrice,
      adjustments,
      repairCosts,
      finalPrice
    };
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

  // Create trade-in mutation - redirige vers le tableau de bord
  const createTradeInMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/trade-ins', data);
      return response.json();
    },
    onSuccess: async (data) => {
      setTradeInData(prev => ({
        ...prev,
        tradeInId: data.id,
        evaluationStatus: data.evaluationStatus || 'pending'
      }));
      
      // Upload cosmetic photos if available
      if (tradeInData.multiplePhotos && tradeInData.multiplePhotos.length > 0) {
        try {
          const { compressImage } = await import('@/lib/image-analyzer');
          const formData = new FormData();
          const metadata: Array<{ label: string; grade?: string; analysisResult?: any }> = [];
          
          for (let i = 0; i < tradeInData.multiplePhotos.length; i++) {
            const photo = tradeInData.multiplePhotos[i];
            
            // Compress the photo
            const { blob, metadata: compressionMeta } = await compressImage(photo.file, {
              maxDimension: 1200,
              quality: 0.7,
              format: 'jpeg'
            });
            
            formData.append('photos', blob, `photo-${i}.jpg`);
            formData.append(`originalSize_${i}`, compressionMeta.originalSize.toString());
            
            metadata.push({
              label: photo.label,
              grade: photo.analysisResult?.overall_grade || photo.analysisResult?.grade,
              analysisResult: photo.analysisResult
            });
          }
          
          formData.append('metadata', JSON.stringify(metadata));
          formData.append('screenGrade', screenGrade || '');
          formData.append('caseGrade', caseGrade || '');
          
          await fetch(`/api/trade-ins/${data.id}/cosmetic-photos`, {
            method: 'POST',
            body: formData,
            credentials: 'include'
          });
          
          console.log('[Evaluation] Cosmetic photos uploaded successfully');
        } catch (err) {
          console.error('[Evaluation] Error uploading cosmetic photos:', err);
        }
      }
      
      queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
      
      const requiresValidation = validationConfig?.requireAdminValidation ?? true;
      if (requiresValidation && data.evaluationStatus === 'pending') {
        toast({
          title: "Estimation soumise",
          description: "Votre estimation est en attente de validation par un administrateur.",
        });
      } else {
        toast({
          title: "✅ Offre acceptée !",
          description: "Passage aux informations client...",
        });
        setCurrentStep(5);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur lors de la création",
        description: error.message || "Erreur lors de la création de votre reprise. Veuillez réessayer.",
        variant: "destructive",
      });
    }
  });
  
  // Mutation pour créer un draft dès l'identification terminée
  const createDraftMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/trade-ins', data);
      return response.json();
    },
    onSuccess: (data) => {
      setTradeInData(prev => ({ ...prev, tradeInId: data.id, evaluationStatus: 'draft' }));
      queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
      console.log('[Draft] Trade-in draft créé #', data.id);
      // Sauvegarder l'étape actuelle dans le draft juste créé
      apiRequest('PATCH', `/api/trade-ins/${data.id}/progress`, { draftStep: currentStep })
        .catch(() => {});
    },
    onError: (error: Error) => {
      console.warn('[Draft] Impossible de créer le draft:', error.message);
    }
  });

  // Mutation pour sauvegarder la progression à chaque étape
  const saveProgressMutation = useMutation({
    mutationFn: async (data: any) => {
      const id = tradeInData.tradeInId;
      if (!id) return null;
      const response = await apiRequest('PATCH', `/api/trade-ins/${id}/progress`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
    },
    onError: (error: Error) => {
      console.warn('[Progress] Erreur sauvegarde progression:', error.message);
    }
  });

  // Mutation pour mettre à jour les informations client
  const updateCustomerInfoMutation = useMutation({
    mutationFn: async (data: CustomerInfoInsert) => {
      if (!tradeInData.tradeInId) {
        throw new Error('No trade-in ID available');
      }
      const response = await apiRequest('PATCH', `/api/trade-ins/${tradeInData.tradeInId}/customer-info`, data);
      return response.json();
    },
    onSuccess: (result) => {
      console.log('Customer info updated successfully:', result);
      
      toast({
        title: "✓ Informations enregistrées",
        description: "Vos informations ont été enregistrées avec succès. Passage à l'étape contrat.",
      });
      
      // Invalider le cache pour actualiser les données
      queryClient.invalidateQueries({ queryKey: ['trade-ins', tradeInData.tradeInId] });
      
      // Passer à l'étape 7 (contrat et signature)
      setCurrentStep(6);
    },
    onError: (error: Error) => {
      console.error('Error updating customer info:', error);
      toast({
        title: "Erreur lors de l'enregistrement",
        description: error.message || "Erreur lors de l'enregistrement de vos informations. Veuillez réessayer.",
        variant: "destructive",
      });
    },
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
    // Move to next enabled step (skip disabled steps like ai_functional_analysis)
    const nextStep = findNextEnabledStep(1);
    setCurrentStep(nextStep);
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
    
    // Le workflow à 4 étapes est maintenant terminé
    toast({
      title: "Évaluation complète !",
      description: "Toutes les étapes d'évaluation ont été complétées avec succès."
    });
  };

  // Handle feature checklist submission
  const handleFeatureSubmit = (checklist: Record<string, boolean>, skippedTests?: string[]) => {
    // Structurer les données de test pour l'affichage
    const testResults: TestResult[] = [
      { name: 'État de l\'écran', status: checklist['screen-working'] ? 'success' : 'failure', details: checklist['screen-working'] ? 'Fonctionnel' : 'Défectueux' },
      { name: 'Tactile', status: checklist['touchscreen-working'] ? 'success' : 'failure', details: checklist['touchscreen-working'] ? 'Fonctionnel' : 'Défectueux' },
      { name: 'Boutons physiques', status: checklist['buttons-working'] ? 'success' : 'failure', details: checklist['buttons-working'] ? 'Fonctionnels' : 'Défectueux' },
      { name: 'État général', status: checklist['case-good'] ? 'success' : 'failure', details: checklist['case-good'] ? 'Bon état' : 'Endommagé' },
      { name: 'Caméra', status: checklist['camera-working'] ? 'success' : 'failure', details: checklist['camera-working'] ? 'Fonctionnelle' : 'Défectueuse' },
      { name: 'Batterie', status: checklist['holds-charge'] ? 'success' : 'failure', details: checklist['holds-charge'] ? 'Bonne autonomie' : 'Faible autonomie' },
      { name: 'Démarrage', status: checklist['powers-on'] ? 'success' : 'failure', details: checklist['powers-on'] ? 'Normal' : 'Problématique' }
    ];
    
    // Grouper les tests par catégorie
    const structuredTestResults: Record<string, TestResult[]> = {
      "Écran": testResults.filter(t => t.name.includes('écran') || t.name.includes('Tactile')),
      "Boutons et ports": [testResults.find(t => t.name.includes('Boutons'))].filter((t): t is TestResult => t !== undefined),
      "Caméras": [testResults.find(t => t.name.includes('Caméra'))].filter((t): t is TestResult => t !== undefined),
      "Batterie et système": [
        testResults.find(t => t.name.includes('Batterie')),
        testResults.find(t => t.name.includes('Démarrage'))
      ].filter((t): t is TestResult => t !== undefined),
      "État général": [testResults.find(t => t.name.includes('État général'))].filter((t): t is TestResult => t !== undefined)
    };
    
    // En mode revalidation, fusionner les résultats et retourner à l'étape 5
    if (functionalTestsToRetake.length > 0) {
      // Fusionner les nouveaux résultats avec les existants
      const existingChecklist = tradeInData.checklist || {};
      const mergedChecklist = { ...existingChecklist, ...checklist };
      
      // Retirer les tests qui ont été refaits des skippedFunctionalTests
      const remainingSkipped = (tradeInData.skippedFunctionalTests || []).filter(
        test => !functionalTestsToRetake.includes(test)
      );
      
      setTradeInData(prev => ({
        ...prev,
        checklist: mergedChecklist,
        testResults: testResults,
        structuredTestResults: structuredTestResults,
        skippedFunctionalTests: remainingSkipped,
      }));
      
      // Réinitialiser le mode revalidation
      setFunctionalTestsToRetake([]);
      
      // Retourner aux résultats (étape 5 = currentStep 4)
      setCurrentStep(4);
      return;
    }
    
    // Mode normal
    setTradeInData(prev => ({
      ...prev,
      checklist,
      testResults: testResults,
      structuredTestResults: structuredTestResults,
      skippedFunctionalTests: skippedTests || [],
    }));
    
    // Calculate evaluation value based on checklist and device info
    const evaluationValue = calculateEvaluationValue();
    
    setTradeInData(prev => ({
      ...prev,
      evaluationValue
    }));
    
    // Aller à la prochaine étape activée (peut sauter configurable_tests si désactivé)
    const nextStep = findNextEnabledStep(2);
    setCurrentStep(nextStep);
  };

  /**
   * Re-vérifie le statut iCloud après que le client l'ait désactivé
   */
  const handleReVerifyiCloud = async () => {
    if (!tradeInData.deviceInfo?.serialNumber && !tradeInData.deviceInfo?.imei) {
      toast({
        title: "Erreur",
        description: "Impossible de vérifier iCloud : aucun identifiant d'appareil disponible",
        variant: "destructive"
      });
      return;
    }

    try {
      toast({
        title: "Vérification en cours...",
        description: "Nous vérifions si iCloud a été désactivé"
      });

      // Appeler l'API de vérification iCloud
      const identifier = tradeInData.deviceInfo?.imei || tradeInData.deviceInfo?.serialNumber;
      const response = await apiRequest('POST', '/api/check-icloud-status', {
        identifier: identifier,
        type: tradeInData.deviceInfo?.imei ? 'imei' : 'serial'
      });

      const result = await response.json();

      if (result.success && !result.isLocked) {
        // iCloud a été désactivé avec succès
        setTradeInData(prev => ({
          ...prev,
          securityRequirements: {
            ...prev.securityRequirements,
            iCloudDisableRequired: false,
            iCloudCurrentStatus: 'DISABLED',
            clientActionRequired: false
          }
        }));

        toast({
          title: "✅ iCloud désactivé !",
          description: "Parfait ! iCloud a été désactivé. Vous pouvez maintenant finaliser votre reprise."
        });

        // Recalculer l'évaluation sans la pénalité iCloud
        calculateEvaluationValue();

      } else {
        // iCloud est toujours actif
        toast({
          title: "⚠️ iCloud toujours actif",
          description: "iCloud semble encore être activé. Veuillez vérifier que vous avez bien désactivé 'Localiser mon iPhone' dans les réglages.",
          variant: "destructive"
        });
      }

    } catch (error) {
      console.error('Erreur lors de la vérification iCloud:', error);
      toast({
        title: "Erreur de vérification",
        description: "Impossible de vérifier le statut iCloud. Veuillez réessayer dans quelques instants.",
        variant: "destructive"
      });
    }
  };

  // Mapper les tests aux composants de réparation (sans coûts hardcodés)
  const testToComponentMapping: Record<string, string> = {
    // Tests matériel/électronique
    battery: 'battery',
    touchscreen: 'screen',
    display: 'screen',
    cameras: 'camera',
    flash: 'camera',
    vibration: 'button',
    // Tests connectivité
    usb: 'button',
    network: 'button',
    wifi: 'button',
    // Tests multimédia
    microphone: 'button',
    speaker: 'button',
    // Tests capteurs
    rotation: 'button',
    gps: 'button',
    proximity: 'button',
    // Tests visuels/inspections
    'glass-check': 'screen',
    'speaker-holes': 'button',
    'camera-dust': 'camera',
    'screws-check': 'button',
  };

  // Fonction pour obtenir le coût de réparation dynamiquement pour un test
  const getTestRepairCost = (testId: string): number => {
    const componentType = testToComponentMapping[testId];
    if (!componentType) return 0;
    return getDefaultRepairCost(componentType);
  };

  // Handle step 4 completion - finalize evaluation
  const handleStep4Complete = () => {
    const mergedChecklist = { ...step4Checklist, ...appModeResults };
    
    // Persister les données de l'étape 4 vers tradeInData.checklist
    // IMPORTANT: Cela déclenche le recalcul des prix dans calculatePricingFactors
    setTradeInData(prev => ({
      ...prev,
      checklist: { ...prev.checklist, ...mergedChecklist }
    }));
    
    // Naviguer vers les résultats d'évaluation (étape 5)
    setCurrentStep(4);
    
    // Afficher les tests échoués
    const failedTests: { name: string; cost: number }[] = [];
    let totalRepairCost = 0;
    
    Object.entries(mergedChecklist).forEach(([testId, isPassed]) => {
      if (!isPassed) {
        const repairCost = getTestRepairCost(testId);
        if (repairCost > 0) {
          const testName = availableTests.find(t => t.id === testId)?.name || testId;
          failedTests.push({ name: testName, cost: repairCost });
          totalRepairCost += repairCost;
        }
      }
    });
    
    toast({
      title: "Évaluation terminée !",
      description: failedTests.length > 0 
        ? `${failedTests.length} test(s) échoué(s) - Prix ajusté de -${totalRepairCost} DHS`
        : "Toutes les étapes d'évaluation ont été complétées avec succès."
    });

    // Sauvegarder les tests fonctionnels dans le draft
    if (tradeInData.tradeInId) {
      saveProgressMutation.mutate({
        featureChecklist: mergedChecklist,
        draftStep: 4,
      });
    }
  };
  
  // Handle app mode diagnostic completion
  const handleAppModeComplete = (results: Record<string, any>) => {
    // Convertir les résultats de diagnostic en checklist format
    const checklist: Record<string, boolean> = {};
    
    if (results.testResults && Array.isArray(results.testResults)) {
      results.testResults.forEach((test: any) => {
        checklist[test.name?.toLowerCase().replace(/\s+/g, '-')] = test.status === 'success';
      });
    }
    
    setAppModeResults(checklist);
    
    toast({
      title: "Tests de diagnostic terminés",
      description: "Les tests avec l'application de diagnostic ont été complétés."
    });
  };

  // Handle evaluation acceptance - maintenant navigue vers l'étape 6 pour collecter les infos client
  const handleAcceptOffer = () => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to accept your offer.",
      });
      openLoginModal();
      return;
    }
    
    const { deviceInfo, evaluationValue, checklist, photoUrl, ocrText } = tradeInData;
    
    if (!deviceInfo || !evaluationValue) {
      toast({
        title: "Missing information",
        description: "Required information is missing. Please start again.",
        variant: "destructive",
      });
      return;
    }
    
    // Si un draft existe déjà, on le finalise (PATCH progress) au lieu de créer un nouveau
    if (tradeInData.tradeInId && tradeInData.tradeInId !== 99999) {
      if (tradeInData.evaluationStatus === 'draft') {
        // Finaliser le draft : mettre à jour toutes les données + passer en "pending"
        apiRequest('PATCH', `/api/trade-ins/${tradeInData.tradeInId}/progress`, {
          featureChecklist: checklist,
          evaluationValue: evaluationValue,
          pricingFactors: tradeInData.pricingFactors,
          evaluationStatus: 'pending',
          screenCracked: screenCracked,
          screenGrade: screenGrade,
          caseGrade: caseGrade,
          draftStep: 5,
        }).then(() => {
          setTradeInData(prev => ({ ...prev, evaluationStatus: 'pending' }));
          queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
          toast({ title: "✅ Offre acceptée !", description: "Passage aux informations client..." });
          setCurrentStep(5);
        }).catch((err) => {
          console.error('[AcceptOffer] Erreur finalisation draft:', err);
          toast({ title: "Erreur", description: "Impossible de finaliser l'estimation.", variant: "destructive" });
        });
        return;
      }
      toast({ title: "✅ Offre acceptée !", description: "Passage aux informations client..." });
      setCurrentStep(5);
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
      pricingFactors: tradeInData.pricingFactors,
      status: 'pending',
      screenCracked: screenCracked,
      screenGrade: screenGrade,
      caseGrade: caseGrade
    });
  };

  // Handle evaluation rejection
  const handleDeclineOffer = async () => {
    if (!tradeInData.tradeInId) {
      toast({
        title: "Erreur",
        description: "Aucun trade-in trouvé à décliner.",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await apiRequest('PATCH', `/api/trade-ins/${tradeInData.tradeInId}`, {
        status: 'declined',
        evaluationStatus: 'rejected'
      });

      if (response.ok) {
        queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
        toast({
          title: "Offre déclinée",
          description: "Vous avez décliné l'offre de trade-in.",
        });
        
        setLocation('/dashboard');
      } else {
        throw new Error('Erreur lors de la déclinaison');
      }
    } catch (error) {
      console.error('[DeclineOffer] Error declining trade-in:', error);
      toast({
        title: "Erreur",
        description: "Impossible de décliner l'offre. Veuillez réessayer.",
        variant: "destructive",
      });
    }
  };
  
  // Fonctions pour le modal caméra de capture d'identité
  const openIdCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      setIdCameraStream(stream);
      setIsIdCameraOpen(true);
      
      // Attacher le stream au video element après le rendu
      setTimeout(() => {
        if (idVideoRef.current) {
          idVideoRef.current.srcObject = stream;
          idVideoRef.current.play().catch(console.error);
        }
      }, 100);
    } catch (error) {
      console.error('Erreur accès caméra:', error);
      toast({
        title: "Erreur caméra",
        description: "Impossible d'accéder à la caméra. Utilisez l'option de téléchargement de fichier.",
        variant: "destructive"
      });
    }
  };
  
  const closeIdCamera = () => {
    if (idCameraStream) {
      idCameraStream.getTracks().forEach(track => track.stop());
      setIdCameraStream(null);
    }
    setIsIdCameraOpen(false);
  };
  
  const captureIdPhoto = () => {
    if (!idVideoRef.current || !idCanvasRef.current) return;
    
    const video = idVideoRef.current;
    const canvas = idCanvasRef.current;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], 'id-document.jpg', { type: 'image/jpeg' });
        closeIdCamera();
        handleIdDocumentCapture(file);
      }
    }, 'image/jpeg', 0.9);
  };
  
  // Gestion de la capture de pièce d'identité pour l'OCR avec Gemini AI
  const handleIdDocumentCapture = async (file: File) => {
    setIdDocumentPhoto(file);
    setIsOcrProcessing(true);
    setOcrResult(null);
    
    try {
      // Vérifier si un trade-in existe
      const tradeInId = tradeInData.tradeInId;
      
      if (tradeInId) {
        // Utiliser l'API serveur avec Gemini Vision AI pour une meilleure précision
        const formData = new FormData();
        formData.append('idDocument', file);
        
        const response = await fetch(`/api/trade-ins/${tradeInId}/ocr-id-document`, {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });
        
        if (!response.ok) {
          throw new Error('Erreur lors de l\'analyse du document');
        }
        
        const serverResult = await response.json();
        
        // Convertir le résultat serveur au format attendu par le composant
        const result: IdentityExtractionResult = {
          success: serverResult.success,
          rawText: serverResult.rawText || '',
          data: serverResult.data ? {
            firstName: serverResult.data.firstName || { value: '', confidence: 0 },
            lastName: serverResult.data.lastName || { value: '', confidence: 0 },
            idNumber: serverResult.data.idNumber || { value: '', confidence: 0 },
            address: {
              line1: serverResult.data.address?.line1 || { value: '', confidence: 0 },
              line2: serverResult.data.address?.line2 || { value: '', confidence: 0 },
              postalCode: serverResult.data.address?.postalCode || { value: '', confidence: 0 },
              city: serverResult.data.address?.city || { value: '', confidence: 0 },
            }
          } : undefined,
          error: serverResult.error
        };
        
        setOcrResult(result);
        
        if (result.success && result.data) {
          // Pré-remplir le formulaire avec les données extraites
          const formDataValues = {
            firstName: result.data.firstName.value || '',
            lastName: result.data.lastName.value || '',
            phone: result.data.phone?.value || '',
            address: {
              line1: result.data.address.line1.value || '',
              line2: result.data.address.line2?.value || '',
              postalCode: result.data.address.postalCode.value || '',
              city: result.data.address.city.value || '',
              country: 'France'
            },
            idNumber: result.data.idNumber.value || ''
          };
          
          customerInfoForm.reset(formDataValues);
          
          toast({
            title: "Informations extraites",
            description: `Informations détectées avec l'IA. Veuillez vérifier et corriger si nécessaire.`,
          });
        } else {
          toast({
            title: "Extraction partielle",
            description: result.error || "Certaines informations n'ont pas pu être extraites automatiquement.",
            variant: "destructive"
          });
        }
      } else {
        // Fallback: utiliser l'OCR client-side si pas de trade-in
        const result = await extractIdentityInfoFromImage(file);
        setOcrResult(result);
        
        if (result.success && result.data) {
          const formDataValues = {
            firstName: result.data.firstName.value || '',
            lastName: result.data.lastName.value || '',
            phone: (result.data as any).phone?.value || '',
            address: {
              line1: result.data.address.line1.value || '',
              line2: result.data.address.line2?.value || '',
              postalCode: result.data.address.postalCode.value || '',
              city: result.data.address.city.value || '',
              country: 'France'
            },
            idNumber: result.data.idNumber.value || ''
          };
          
          customerInfoForm.reset(formDataValues);
          
          toast({
            title: "Informations extraites",
            description: `Informations détectées avec succès. Veuillez vérifier et corriger si nécessaire.`,
          });
        } else {
          toast({
            title: "Extraction partielle",
            description: result.error || "Certaines informations n'ont pas pu être extraites automatiquement.",
            variant: "destructive"
          });
        }
      }
    } catch (error) {
      console.error('Erreur OCR:', error);
      toast({
        title: "Erreur de lecture",
        description: "Impossible de lire le document. Veuillez utiliser la saisie manuelle.",
        variant: "destructive"
      });
      // Basculer vers le mode manuel en cas d'erreur
      setCustomerInfoMode('manual');
    } finally {
      setIsOcrProcessing(false);
    }
  };
  
  // Gestion du scan du RIB via OCR
  const handleRibDocumentCapture = async (file: File) => {
    const tradeInId = tradeInData.tradeInId;
    if (!tradeInId) {
      toast({
        title: "Erreur",
        description: "Veuillez d'abord enregistrer l'évaluation avant de scanner un RIB.",
        variant: "destructive"
      });
      return;
    }

    setIsOcrProcessing(true);
    try {
      const formData = new FormData();
      formData.append('ribDocument', file);

      const response = await fetch(`/api/trade-ins/${tradeInId}/ocr-rib-document`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Erreur lors de l\'analyse du RIB');
      }

      const result = await response.json();

      const extractedRib = result.data?.rib?.value || result.rib || null;
      if (result.success && extractedRib) {
        customerInfoForm.setValue('rib', extractedRib);
        toast({
          title: "RIB détecté",
          description: `Numéro de compte extrait : ${extractedRib}. Veuillez vérifier avant de continuer.`,
        });
      } else {
        toast({
          title: "Extraction partielle",
          description: result.error || "Impossible d'extraire automatiquement le RIB. Veuillez le saisir manuellement.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Erreur OCR RIB:', error);
      toast({
        title: "Erreur de lecture",
        description: "Impossible de lire le document. Veuillez saisir le RIB manuellement.",
        variant: "destructive"
      });
    } finally {
      setIsOcrProcessing(false);
    }
  };

  // Soumission des informations client
  const handleCustomerInfoSubmit = (data: CustomerInfoInsert) => {
    console.log('Submitting customer info:', data);
    
    // Ajouter les informations OCR si disponibles
    const finalData = {
      ...data,
      ...(ocrResult && {
        ocr: {
          rawText: ocrResult.rawText,
          fieldsConfidence: ocrResult.data ? {
            firstName: ocrResult.data.firstName.confidence,
            lastName: ocrResult.data.lastName.confidence,
            idNumber: ocrResult.data.idNumber.confidence,
            postalCode: ocrResult.data.address.postalCode.confidence,
            city: ocrResult.data.address.city.confidence,
            line1: ocrResult.data.address.line1.confidence
          } : {},
          provider: 'gemini' as const,
          extractedAt: new Date().toISOString()
        }
      }),
      ...(idDocumentPhoto && customerInfoMode === 'scan' && {
        // Note: L'URL de la photo sera générée côté serveur si besoin
        // idDocPhotoUrl: 'will_be_generated_server_side'
      })
    };
    
    updateCustomerInfoMutation.mutate(finalData);
  };

  return (
    <div id="evaluation-page" className="max-w-7xl mx-auto py-4 md:py-6 px-2 sm:px-4 md:px-6 lg:px-8">
      {/* Header compact sur mobile, complet sur desktop */}
      <div className="mb-4 md:mb-8">
        {/* Header desktop uniquement */}
        <h1 className="hidden md:block text-2xl font-display font-bold text-gray-900">Trade-In Evaluation</h1>
        
        {/* Header mobile simplifié */}
        <div className="md:hidden flex items-center justify-between mb-2">
          <span className="text-lg font-bold text-gray-900">Analyse cosmétique</span>
          <span className="text-sm text-gray-500">Étape {Math.floor(currentStep) + 1} / 7</span>
        </div>
        
        {/* Progress Tracker - desktop uniquement */}
        <div className="hidden md:block">
        <ProgressTracker
          currentStep={currentStep}
          totalSteps={7}
          labels={["Vérification sécurité", "Analyse cosmétique", "Analyse fonctionnelle IA", "Tests configurables", "Résultats et offre", "Informations client", "Contrat et signature"]}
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
                  deviceModel: '', // Laisser l'utilisateur choisir
                  serialNumber: '',
                  specifications: {
                    RAM: '',
                    Storage: '',
                    Processor: ''
                  },
                  condition: 'Good'
                },
                valueRange: { min: 0, max: 0 },
                description: "",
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
            
            // Si on accède à l'étape 6 (customer info), on précharge des données fictives
            if (adjustedStep >= 5) {
              customerInfoForm.reset({
                firstName: 'Jean',
                lastName: 'Dupont', 
                address: {
                  line1: '123 Rue de la Paix',
                  line2: '',
                  postalCode: '75001',
                  city: 'Paris',
                  country: 'France'
                },
                idNumber: 'AB123456'
              });
            }
            
            setCurrentStep(adjustedStep);
          }}
        />
        </div>
      </div>

      <Card className="shadow overflow-hidden">
        <CardContent className="px-4 py-5 sm:p-6">
          {/* Étape 1: Vérification de sécurité - Analyse du rapport */}
          {/* Working hours restriction banner */}
          {!workingHoursUnrestricted && !workingHoursAllowed && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-3">
              <span className="text-red-500 text-xl mt-0.5">🕐</span>
              <div>
                <p className="font-semibold text-red-700">Diagnostics non disponibles</p>
                <p className="text-sm text-red-600 mt-1">
                  Les diagnostics sont uniquement disponibles entre{" "}
                  <strong>{workingHoursStart}</strong> et <strong>{workingHoursEnd}</strong>.
                  Veuillez réessayer pendant vos horaires de travail.
                </p>
              </div>
            </div>
          )}

          {currentStep === 0 && !selectedBrand && (
            <div className="space-y-6">
              <div className="mb-2">
                <h2 className="text-2xl font-bold text-blue-800 mb-2">🔵 Étape 1 : Identification de l'appareil</h2>
                <p className="text-blue-600">Sélectionnez la marque pour démarrer le processus d'identification guidé</p>
              </div>
              <BrandSelectionStep
                onSelect={(brand) => {
                  if (!workingHoursAllowed && !workingHoursUnrestricted) {
                    toast({
                      title: "Diagnostics non disponibles",
                      description: `Les diagnostics sont uniquement disponibles entre ${workingHoursStart} et ${workingHoursEnd}.`,
                      variant: "destructive",
                    });
                    return;
                  }
                  setSelectedBrand(brand);
                }}
              />
            </div>
          )}

          {currentStep === 0 && selectedBrand && (
            <div className="space-y-4">
              <div className="hidden md:block mb-4">
                <h2 className="text-2xl font-bold text-blue-800 mb-2">🔵 Étape 1 : Identification — {selectedBrand}</h2>
                <p className="text-blue-600">Photographiez les 4 écrans d'identification pour extraire les informations de l'appareil</p>
              </div>
              <IdentificationPhotoCapture
                brand={selectedBrand}
                onBack={() => setSelectedBrand(null)}
                onComplete={(data: IdentificationData) => {
                  console.log("📋 [Identification] Données extraites:", data);

                  const batteryHealth = data.battery_health_percentage
                    ? `${data.battery_health_percentage}%`
                    : 'Non extrait';

                  const testResults: TestResult[] = [
                    {
                      name: 'Santé batterie',
                      status: (data.battery_health_percentage ?? 0) >= 80 ? 'success' : 'failure',
                      details: batteryHealth
                    },
                    // Seulement si la photo "Historique des pièces" a été analysée (step 1)
                    ...(data.repair_history_status !== null ? [{
                      name: 'Historique réparations',
                      status: data.repair_history_status === 'Original' ? 'success' as const : 'failure' as const,
                      details: data.repair_history_status
                    }] : []),
                    ...(data.imei_number ? [{
                      name: 'IMEI',
                      status: 'success' as const,
                      details: data.imei_number
                    }] : []),
                    ...(data.knox_status ? [{
                      name: 'Knox',
                      status: data.knox_status === 'Normal' ? 'success' as const : 'failure' as const,
                      details: data.knox_status
                    }] : []),
                    ...(data.root_status ? [{
                      name: 'Root',
                      status: data.root_status === 'Not Rooted' ? 'success' as const : 'failure' as const,
                      details: data.root_status
                    }] : [])
                  ];

                  const structuredTestResults: Record<string, TestResult[]> = {
                    "Batterie": testResults.filter(t => t.name === 'Santé batterie'),
                    "Sécurité": testResults.filter(t => ['Historique réparations', 'Knox', 'Root'].includes(t.name)),
                    "Identité": testResults.filter(t => t.name === 'IMEI')
                  };

                  const deviceInfoData = {
                    deviceType: data.brand,
                    deviceModel: data.device_model || '',
                    serialNumber: data.serial_number || '',
                    imei: data.imei_number || '',
                    specifications: {
                      'Modèle': data.device_model || '',
                      'Capacité': data.storage_capacity || '',
                      'Numéro de série': data.serial_number || '',
                      'IMEI': data.imei_number || '',
                      'Batterie': batteryHealth,
                      ...(data.repair_history_status !== null ? { 'Réparations': data.repair_history_status } : {}),
                      ...(data.android_version ? { 'Android': data.android_version } : {}),
                      ...(data.knox_status ? { 'Knox': data.knox_status } : {}),
                      ...(data.root_status ? { 'Root': data.root_status } : {})
                    },
                    condition: 'Good'
                  };

                  setTradeInData(prev => ({
                    ...prev,
                    deviceInfo: deviceInfoData,
                    testResults,
                    structuredTestResults,
                    partsHistoryStatus: {
                      battery_status: data.battery_status ?? null,
                      screen_status: data.screen_status ?? null,
                      camera_status: data.camera_status ?? null,
                    },
                    // Si la santé batterie a été extraite par OCR, l'utiliser pour le calcul de prix
                    ...(data.battery_health_percentage !== null ? {
                      reportData: {
                        ...prev.reportData,
                        batteryCapacity: data.battery_health_percentage
                      }
                    } : {})
                  }));

                  const nextStep = findNextEnabledStep(0);
                  setCurrentStep(nextStep);
                  toast({
                    title: "Identification terminée",
                    description: `${data.brand} ${data.device_model || ''} identifié. Passons à l'analyse cosmétique.`
                  });

                  // Créer le draft immédiatement si l'utilisateur est connecté et pas déjà en reprise
                  if (isAuthenticated && !tradeInData.tradeInId) {
                    createDraftMutation.mutate({
                      deviceType: data.brand || 'Apple',
                      deviceModel: data.device_model || 'Unknown',
                      serialNumber: data.serial_number || null,
                      deviceStorage: data.storage_capacity || null,
                      ocrResults: {
                        text: null,
                        specifications: deviceInfoData.specifications,
                        condition: deviceInfoData.condition
                      },
                      evaluationStatus: 'draft',
                      status: 'pending',
                    });
                  }
                }}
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

          {/* Étape 2: Analyse cosmétique - Photographie de l'appareil */}
          {currentStep === 1 && (
            <div className="space-y-4 md:space-y-6">
              {/* Titre d'étape visible uniquement sur desktop */}
              <div className="hidden md:block mb-6">
                <h2 className="text-2xl font-bold text-green-800 mb-2">🟢 Étape 2 : Analyse cosmétique</h2>
                <p className="text-green-600">Évaluation de l'état physique et esthétique de l'appareil via photos</p>
              </div>
              <GuidedPhotoCapture
              initialPhotos={tradeInData.multiplePhotos}
              onBack={() => {
                // En mode revalidation, retourner aux résultats
                if (cosmeticStepsToRetake.length > 0) {
                  setCosmeticStepsToRetake([]);
                  setCurrentStep(4); // Étape 5: Résultats
                } else {
                  setCurrentStep(0);
                }
              }}
              onContinue={(photos, skippedSteps) => {
                // En mode revalidation, on fusionne les résultats avec les photos existantes
                // et on enlève les étapes refaites des skippedCosmeticSteps
                if (cosmeticStepsToRetake.length > 0) {
                  // Fusionner les nouvelles photos avec les existantes
                  // en préservant les analysisResult des photos qui n'ont pas été refaites
                  const existingPhotos = tradeInData.multiplePhotos || [];
                  const mergedPhotos = [...existingPhotos];
                  photos.forEach(newPhoto => {
                    const existingIndex = mergedPhotos.findIndex(p => p.label === newPhoto.label);
                    if (existingIndex >= 0) {
                      // Si la nouvelle photo a un résultat d'analyse, utiliser celui-ci
                      // Sinon, préserver le résultat existant
                      mergedPhotos[existingIndex] = {
                        ...mergedPhotos[existingIndex],
                        ...newPhoto,
                        analysisResult: newPhoto.analysisResult || mergedPhotos[existingIndex].analysisResult,
                      };
                    } else {
                      mergedPhotos.push(newPhoto);
                    }
                  });
                  
                  // Retirer les étapes qui ont été refaites des skippedCosmeticSteps
                  const remainingSkipped = (tradeInData.skippedCosmeticSteps || []).filter(
                    step => !cosmeticStepsToRetake.includes(step)
                  );
                  
                  setTradeInData(prev => ({
                    ...prev,
                    multiplePhotos: mergedPhotos,
                    skippedCosmeticSteps: remainingSkipped,
                  }));
                  
                  // Réinitialiser le mode revalidation
                  setCosmeticStepsToRetake([]);
                  
                  // Retourner aux résultats (étape 5 = currentStep 4)
                  setCurrentStep(4);
                } else {
                  // Mode normal: on passe à l'étape suivante
                  setTradeInData(prev => ({
                    ...prev,
                    multiplePhotos: photos,
                    skippedCosmeticSteps: skippedSteps || [],
                  }));
                  setCurrentStep(2);

                  // Sauvegarder la progression cosmétique dans le draft
                  if (tradeInData.tradeInId) {
                    saveProgressMutation.mutate({
                      screenGrade,
                      caseGrade,
                      screenCracked,
                      draftStep: 2,
                    });

                    // Uploader les photos cosmétiques si draft déjà créé
                    (async () => {
                      try {
                        const { compressImage } = await import('@/lib/image-analyzer');
                        const formData = new FormData();
                        const metadata: Array<{ label: string; grade?: string; analysisResult?: any }> = [];
                        for (let i = 0; i < photos.length; i++) {
                          const photo = photos[i];
                          const { blob, metadata: compressionMeta } = await compressImage(photo.file, { maxDimension: 1200, quality: 0.7, format: 'jpeg' });
                          formData.append('photos', blob, `photo-${i}.jpg`);
                          formData.append(`originalSize_${i}`, compressionMeta.originalSize.toString());
                          metadata.push({ label: photo.label, grade: photo.analysisResult?.overall_grade || photo.analysisResult?.grade, analysisResult: photo.analysisResult });
                        }
                        formData.append('metadata', JSON.stringify(metadata));
                        formData.append('screenGrade', screenGrade || '');
                        formData.append('caseGrade', caseGrade || '');
                        await fetch(`/api/trade-ins/${tradeInData.tradeInId}/cosmetic-photos`, { method: 'POST', body: formData, credentials: 'include' });
                        console.log('[Draft] Photos cosmétiques uploadées');
                      } catch (err) {
                        console.warn('[Draft] Erreur upload photos cosmétiques:', err);
                      }
                    })();
                  }
                }
              }}
              deviceType={tradeInData.deviceInfo?.deviceType}
              deviceModel={tradeInData.deviceInfo?.deviceModel}
              deviceColor={tradeInData.reportData?.color}
              brand={selectedBrand || undefined}
              onPartAnalysisUpdate={(newPart) => {
                console.log('📸 [Évaluation] Nouvelle entrée cosmétique reçue:', newPart);
                setTradeInData(prev => {
                  const updated = [...(prev.partAnalysis || []), newPart as any];
                  const partTypes = updated.map((p: any) => p.partType);
                  console.log(`========================================`);
                  console.log(`📊 [PARENT] Total entries: ${updated.length}`);
                  console.log(`📊 [PARENT] Parts received: [${partTypes.join(',')}]`);
                  console.log(`📊 [PARENT] Full partAnalysis array:`, updated);
                  console.log(`========================================`);
                  return {
                    ...prev,
                    partAnalysis: updated
                  };
                });
              }}
              onSkippedStepsChange={(skippedSteps) => {
                setTradeInData(prev => ({
                  ...prev,
                  skippedCosmeticSteps: skippedSteps,
                }));
              }}
              stepsToRetake={cosmeticStepsToRetake.length > 0 ? cosmeticStepsToRetake : undefined}
              />
            </div>
          )}

          {/* Étape 3: Analyse fonctionnelle IA - Tests automatiques */}
          {currentStep === 2 && isStepEnabled(2) && (
            <div className="space-y-6">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-purple-800 mb-2">🟣 Étape 3 : Analyse fonctionnelle IA</h2>
                <p className="text-purple-600">Tests automatiques des fonctionnalités par intelligence artificielle</p>
              </div>
              <SequentialFeatureTest
              onBack={() => {
                // En mode revalidation, retourner aux résultats
                if (functionalTestsToRetake.length > 0) {
                  setFunctionalTestsToRetake([]);
                  setCurrentStep(4); // Étape 5: Résultats
                } else {
                  setCurrentStep(1);
                }
              }}
              onContinue={handleFeatureSubmit}
              deviceInfo={tradeInData.deviceInfo}
              testsToRetake={functionalTestsToRetake.length > 0 ? functionalTestsToRetake : undefined}
              />
            </div>
          )}

          {/* On supprime l'étape 2.5 qui créait un doublon */}

          {/* Étape 4: Tests configurables - Selon configuration admin */}
          {currentStep === 3 && isStepEnabled(3) && (
            <div className="space-y-6">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-orange-800 mb-2">🟠 Étape 4 : Tests configurables</h2>
                <p className="text-orange-600">Tests de diagnostic selon la configuration administrative</p>
              </div>
              
              {/* Message informatif si iCloud est activé */}
              {(tradeInData as any).contractRequirements?.iCloudDisableRequired && (
                <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-6">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-blue-800">
                        Information : iCloud détecté
                      </h3>
                      <div className="mt-2 text-sm text-blue-700">
                        <p>Votre appareil a iCloud activé. Vous pourrez accepter cette offre maintenant, mais vous devrez désactiver iCloud avant la signature finale du contrat.</p>
                        <p className="mt-1 text-xs">Étapes : Réglages → [Votre nom] → Localiser → Désactiver "Localiser mon iPhone"</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Afficher le mode de diagnostic configuré */}
              {isDiagnosticConfigLoading ? (
                <div className="text-center py-8">
                  <div className="text-gray-500">Chargement de la configuration des tests...</div>
                </div>
              ) : diagnosticConfigError ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                  <p className="text-red-800">❌ Erreur de chargement de la configuration des tests</p>
                  <p className="text-red-600 text-sm mt-1">Configuration par défaut : Tests manuels</p>
                </div>
              ) : null}
              
              {/* Sélecteur de mode de diagnostic */}
              <div className="mb-6 p-4 bg-gray-50 rounded-lg border">
                <h3 className="text-lg font-medium mb-4">Mode de diagnostic</h3>
                <RadioGroup
                  value={diagnosticModeOverride}
                  onValueChange={(value) => setDiagnosticModeOverride(value as 'manual' | 'app' | 'photo-ai')}
                  className="flex flex-col space-y-3"
                >
                  <div className="flex items-center space-x-2" data-testid="radio-photo-ai-mode">
                    <RadioGroupItem value="photo-ai" id="photo-ai-mode" />
                    <Label htmlFor="photo-ai-mode" className="flex items-center cursor-pointer">
                      <Camera className="w-4 h-4 mr-2 text-purple-600" />
                      <span className="font-medium">Analyse IA du rapport</span>
                      <span className="ml-2 text-sm text-gray-500">Photographier l'écran de résultats de l'app de diagnostic</span>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2" data-testid="radio-qr-mode">
                    <RadioGroupItem value="app" id="app-mode" />
                    <Label htmlFor="app-mode" className="flex items-center cursor-pointer">
                      <QrCode className="w-4 h-4 mr-2 text-green-600" />
                      <span className="font-medium">Scan QR Code</span>
                      <span className="ml-2 text-sm text-gray-500">Scanner le QR de l'application de diagnostic</span>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2" data-testid="radio-manual-tests-mode">
                    <RadioGroupItem value="manual" id="manual-mode" />
                    <Label htmlFor="manual-mode" className="flex items-center cursor-pointer">
                      <FileText className="w-4 h-4 mr-2 text-blue-600" />
                      <span className="font-medium">Tests manuels</span>
                      <span className="ml-2 text-sm text-gray-500">Cocher les tests effectués manuellement</span>
                    </Label>
                  </div>
                </RadioGroup>
              </div>
              
              {/* Mode configurable : Tests manuels, Analyse IA ou Application QR */}
              {diagnosticModeOverride === 'photo-ai' ? (
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-purple-800 mb-2">🤖 Analyse IA du rapport de diagnostic</h3>
                  <p className="text-purple-600 text-sm mb-4">
                    Lancez l'application de diagnostic sur le téléphone, attendez la fin des tests, puis photographiez l'écran de résultats.
                  </p>

                  {/* Zone de capture de photo */}
                  {!diagnosticReportPhoto && !diagnosticReportAnalysis && (
                    <div className="space-y-3">
                      <div className="border-2 border-dashed border-purple-300 rounded-lg p-8 text-center bg-white">
                        <Camera className="mx-auto h-12 w-12 text-purple-400 mb-3" />
                        <p className="text-purple-700 font-medium mb-1">Photographier le rapport</p>
                        <p className="text-sm text-purple-500 mb-4">L'IA identifiera automatiquement les tests échoués</p>
                        <div className="flex justify-center gap-3">
                          <label className="cursor-pointer">
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = (ev) => setDiagnosticReportPhoto(ev.target?.result as string);
                                reader.readAsDataURL(file);
                              }}
                            />
                            <span className="inline-flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm font-medium">
                              <Camera className="w-4 h-4 mr-2" />
                              Prendre une photo
                            </span>
                          </label>
                          <label className="cursor-pointer">
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = (ev) => setDiagnosticReportPhoto(ev.target?.result as string);
                                reader.readAsDataURL(file);
                              }}
                            />
                            <span className="inline-flex items-center px-4 py-2 bg-white border border-purple-300 text-purple-700 rounded-lg hover:bg-purple-50 text-sm font-medium">
                              <Upload className="w-4 h-4 mr-2" />
                              Importer depuis la galerie
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Aperçu de la photo + bouton d'analyse */}
                  {diagnosticReportPhoto && !diagnosticReportAnalysis && (
                    <div className="space-y-4">
                      <div className="relative">
                        <img
                          src={diagnosticReportPhoto}
                          alt="Rapport diagnostic"
                          className="w-full max-h-64 object-contain rounded-lg border border-purple-200"
                        />
                        <button
                          onClick={() => setDiagnosticReportPhoto(null)}
                          className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                        >✕</button>
                      </div>
                      <Button
                        onClick={async () => {
                          if (!diagnosticReportPhoto) return;
                          setIsAnalyzingDiagnosticReport(true);
                          try {
                            const blob = await fetch(diagnosticReportPhoto).then(r => r.blob());
                            const formData = new FormData();
                            formData.append('photo', blob, 'diagnostic-report.jpg');
                            const response = await fetch('/api/gemini/analyze-diagnostic-report', {
                              method: 'POST',
                              body: formData,
                            });
                            const json = await response.json();
                            if (json.success && json.data) {
                              setDiagnosticReportAnalysis(json.data);

                              // Mapper les résultats IA → IDs tests
                              const normalize = (s: string) => s.toLowerCase()
                                .replace(/[éèê]/g, 'e').replace(/[àâ]/g, 'a')
                                .replace(/[ùû]/g, 'u').replace(/[îï]/g, 'i')
                                .replace(/[ôö]/g, 'o').replace(/[-_\s]+/g, ' ').trim();

                              const testNameToId: Record<string, string> = {
                                'ecran': 'display', 'affichage': 'display', 'display': 'display',
                                'tactile': 'touchscreen', 'touch': 'touchscreen', 'ecran tactile': 'touchscreen',
                                'pixel mort': 'display', 'dead pixel': 'display',
                                'haut-parleur': 'speaker', 'haut parleur': 'speaker', 'speaker': 'speaker',
                                'microphone': 'microphone', 'micro': 'microphone',
                                'ecouteurs': 'speaker', 'casque': 'speaker', 'headphone': 'speaker',
                                'wifi': 'wifi', 'wi-fi': 'wifi', 'bluetooth': 'wifi',
                                'nfc': 'wifi',
                                'gps': 'gps',
                                'camera': 'cameras', 'caméra': 'cameras', 'cameras': 'cameras',
                                'truedepth camera': 'cameras', 'camera frontale': 'cameras',
                                'autofocus': 'cameras',
                                'flash': 'flash',
                                'batterie': 'battery', 'battery': 'battery',
                                'charge': 'usb', 'chargement': 'usb', 'port charge': 'usb',
                                'vibration': 'vibration', 'vibreur': 'vibration',
                                'gyroscope': 'rotation', 'rotation': 'rotation',
                                'capteur de proximite': 'proximity', 'proximity': 'proximity',
                                'reseau': 'network', 'reseau mobile': 'network', 'sim': 'network',
                                'boutons materiels': 'usb', 'bouton materiel': 'usb',
                                'capteur magnetique': 'rotation', 'magnetique': 'rotation',
                                'appel': 'network', 'capteur de lumiere': 'rotation',
                              };

                              const mapTestNameToId = (name: string): string | null => {
                                const norm = normalize(name);
                                if (testNameToId[norm]) return testNameToId[norm];
                                for (const [key, id] of Object.entries(testNameToId)) {
                                  if (norm.includes(key) || key.includes(norm)) return id;
                                }
                                const fromDef = availableTests.find(t =>
                                  normalize(t.name).includes(norm) || norm.includes(normalize(t.name))
                                );
                                return fromDef?.id || null;
                              };

                              const results: Record<string, boolean> = {};
                              (json.data.passed_tests || []).forEach((name: string) => {
                                const id = mapTestNameToId(name);
                                if (id) results[id] = true;
                              });
                              (json.data.failed_tests || []).forEach((name: string) => {
                                const id = mapTestNameToId(name);
                                if (id) results[id] = false;
                              });
                              (json.data.warning_tests || []).forEach((name: string) => {
                                const id = mapTestNameToId(name);
                                if (id && results[id] === undefined) results[id] = false;
                              });
                              setAppModeResults(results);

                              const failedCount = (json.data.failed_tests || []).length + (json.data.warning_tests || []).length;
                              toast({
                                title: "✅ Rapport analysé",
                                description: `${json.data.passed_tests?.length || 0} tests réussis, ${failedCount} échecs/avertissements détectés`,
                              });
                            } else {
                              toast({ title: "❌ Erreur d'analyse", description: json.error || "Impossible d'analyser l'image", variant: "destructive" });
                            }
                          } catch (err) {
                            toast({ title: "❌ Erreur réseau", description: "Impossible de contacter le serveur d'analyse", variant: "destructive" });
                          } finally {
                            setIsAnalyzingDiagnosticReport(false);
                          }
                        }}
                        disabled={isAnalyzingDiagnosticReport}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        {isAnalyzingDiagnosticReport ? (
                          <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Analyse en cours...</>
                        ) : (
                          <><Sparkles className="w-4 h-4 mr-2" />Analyser avec l'IA</>
                        )}
                      </Button>
                    </div>
                  )}

                  {/* Résultats de l'analyse IA */}
                  {diagnosticReportAnalysis && (
                    <div className="space-y-4">
                      {/* Header résumé */}
                      <div className="flex items-center justify-between p-3 bg-white rounded-lg border border-purple-200">
                        <div>
                          <p className="font-semibold text-gray-900">
                            {diagnosticReportAnalysis.app_name ? `App : ${diagnosticReportAnalysis.app_name}` : 'Rapport de diagnostic'}
                          </p>
                          <p className="text-xs text-gray-500">
                            {diagnosticReportAnalysis.total_tests_detected} tests détectés · Confiance : {diagnosticReportAnalysis.analysis_confidence}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => { setDiagnosticReportAnalysis(null); setDiagnosticReportPhoto(null); setAppModeResults({}); }}
                          className="text-gray-500"
                        >
                          Refaire
                        </Button>
                      </div>

                      {/* Tests échoués avec décotes */}
                      {diagnosticReportAnalysis.failed_tests.length > 0 && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                          <h4 className="font-semibold text-red-800 mb-3">❌ Tests échoués</h4>
                          <div className="space-y-2">
                            {diagnosticReportAnalysis.failed_tests.map((name, i) => {
                              const normalize = (s: string) => s.toLowerCase().replace(/[éèê]/g, 'e').replace(/[àâ]/g, 'a').replace(/[-_\s]+/g, ' ').trim();
                              const testId = Object.keys(appModeResults).find(id => appModeResults[id] === false);
                              const cost = (() => {
                                const norm = normalize(name);
                                const mapping: Record<string, string> = {
                                  'ecran': 'screen', 'affichage': 'screen', 'display': 'screen', 'tactile': 'screen', 'touch': 'screen', 'pixel mort': 'screen',
                                  'haut-parleur': 'button', 'speaker': 'button', 'microphone': 'button', 'micro': 'button',
                                  'camera': 'camera', 'caméra': 'camera', 'flash': 'camera', 'autofocus': 'camera',
                                  'batterie': 'battery', 'battery': 'battery',
                                };
                                for (const [key, comp] of Object.entries(mapping)) {
                                  if (norm.includes(key)) return getDefaultRepairCost(comp);
                                }
                                return 0;
                              })();
                              return (
                                <div key={i} className="flex items-center justify-between bg-white rounded p-2 border border-red-100">
                                  <span className="text-sm text-red-800 flex items-center">
                                    <span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>
                                    {name}
                                  </span>
                                  {cost > 0 && (
                                    <span className="text-sm font-medium text-red-700">-{cost} DHS</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Tests en avertissement */}
                      {diagnosticReportAnalysis.warning_tests.length > 0 && (
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                          <h4 className="font-semibold text-orange-800 mb-3">⚠️ Avertissements</h4>
                          <div className="space-y-2">
                            {diagnosticReportAnalysis.warning_tests.map((name, i) => (
                              <div key={i} className="flex items-center bg-white rounded p-2 border border-orange-100">
                                <span className="w-2 h-2 bg-orange-400 rounded-full mr-2"></span>
                                <span className="text-sm text-orange-800">{name}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Tests réussis */}
                      {diagnosticReportAnalysis.passed_tests.length > 0 && (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                          <h4 className="font-semibold text-green-800 mb-3">✅ Tests réussis ({diagnosticReportAnalysis.passed_tests.length})</h4>
                          <div className="flex flex-wrap gap-2">
                            {diagnosticReportAnalysis.passed_tests.map((name, i) => (
                              <span key={i} className="inline-flex items-center px-2 py-1 rounded-full bg-green-100 text-green-800 text-xs">
                                <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1"></span>
                                {name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Résumé prix */}
                      <div className="p-4 bg-white border border-purple-200 rounded-lg">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">Décote totale estimée :</span>
                          <span className="font-bold text-red-700">
                            -{Object.entries(appModeResults).filter(([,v]) => v === false).reduce((sum, [id]) => {
                              const comp = ({ battery:'battery', display:'screen', touchscreen:'screen', cameras:'camera', flash:'camera', speaker:'button', microphone:'button', wifi:'button', usb:'button', network:'button', gps:'button', rotation:'button', vibration:'button', proximity:'button' } as Record<string,string>)[id] || 'button';
                              return sum + getDefaultRepairCost(comp);
                            }, 0)} DHS
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex justify-between">
                        <Button variant="outline" onClick={() => setCurrentStep(2)}>
                          <ChevronLeft className="w-4 h-4 mr-2" />Retour
                        </Button>
                        <Button
                          onClick={() => { handleStep4Complete(); setCurrentStep(4); }}
                          className="bg-purple-600 hover:bg-purple-700 text-white"
                          disabled={Object.keys(appModeResults).length === 0}
                        >
                          Valider et continuer
                          <ChevronRight className="w-4 h-4 ml-2" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : diagnosticModeOverride === 'manual' ? (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-blue-800 mb-4">📋 Tests de diagnostic manuels</h3>
                  <p className="text-blue-600 mb-4">Veuillez effectuer les tests suivants et cocher ceux qui sont réussis :</p>
                  
                  {/* Afficher un message si aucun test n'est sélectionné */}
                  {!diagnosticConfig?.selectedTests || diagnosticConfig.selectedTests.length === 0 ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
                      <p className="text-amber-800">⚠️ Aucun test sélectionné dans la configuration</p>
                      <p className="text-amber-600 text-sm mt-1">Veuillez configurer les tests depuis la page "Configuration du système"</p>
                    </div>
                  ) : (
                    <>
                      {/* Checkbox "Tout sélectionner" */}
                      <div className="mb-4 p-3 bg-white border border-blue-200 rounded-lg">
                        <label className="flex items-center space-x-3 cursor-pointer">
                          <input
                            type="checkbox"
                            className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            checked={getSelectAllState() === 'all'}
                            ref={(checkbox) => {
                              if (checkbox) {
                                checkbox.indeterminate = getSelectAllState() === 'partial';
                              }
                            }}
                            onChange={handleSelectAllToggle}
                            data-testid="checkbox-select-all-tests"
                          />
                          <div className="flex-1">
                            <span className="text-sm font-medium text-gray-900">
                              {getSelectAllState() === 'all' ? 'Tout désélectionner' : 'Tout sélectionner'}
                            </span>
                            <div className="text-xs text-gray-500 mt-1">
                              {getCheckedTestsCount()} sur {getAllTestsCount()} tests sélectionnés
                            </div>
                          </div>
                        </label>
                      </div>
                      
                      <div className="grid grid-cols-1 gap-4">
                        {diagnosticConfig.selectedTests.map((testId) => {
                          // Find the full test definition
                          const testDef = availableTests.find(t => t.id === testId);
                          const testName = testDef?.name || testId;
                          const testDescription = testDef?.description || '';
                          const testIcon = testDef?.iconName ? getIcon(testDef.iconName) : null;
                          
                          return (
                            <label key={testId} className="flex items-start space-x-3 p-4 bg-white rounded-lg border hover:bg-blue-50 cursor-pointer">
                              <input
                                type="checkbox"
                                className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 mt-1"
                                checked={step4Checklist[testId] || false}
                                onChange={(e) => {
                                  setStep4Checklist(prev => ({
                                    ...prev,
                                    [testId]: e.target.checked
                                  }));
                                }}
                                data-testid={`manual-test-${testId}`}
                              />
                              <div className="flex items-start space-x-2 flex-1">
                                {testIcon && <div className="text-blue-600 mt-0.5">{testIcon}</div>}
                                <div className="flex-1">
                                  <div className="text-sm text-gray-900 font-medium">{testName}</div>
                                  {testDescription && (
                                    <div className="text-xs text-gray-500 mt-1">{testDescription}</div>
                                  )}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </>
                  )}
                  
                  <div className="mt-6 flex justify-between">
                    <Button variant="outline" onClick={() => setCurrentStep(2)} data-testid="button-back-step3">
                      <ChevronLeft className="w-4 h-4 mr-2" />
                      Retour
                    </Button>
                    
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          // Mark all tests as passed
                          const allTestsChecklist: Record<string, boolean> = {};
                          diagnosticConfig?.selectedTests?.forEach((testId) => {
                            allTestsChecklist[testId] = true;
                          });
                          setStep4Checklist(allTestsChecklist);
                          
                          // Create comprehensive structured test results - ALL tests as success
                          const completeStructuredResults: Record<string, any[]> = {
                            'Écran': [
                              { name: 'État de l\'écran', status: 'success', details: 'Aucun défaut détecté' },
                              { name: 'Tactile', status: 'success', details: 'Totalement fonctionnel' },
                              { name: 'Luminosité', status: 'success', details: 'Normale' }
                            ],
                            'Boutons et ports': [
                              { name: 'Boutons physiques', status: 'success', details: 'Tous fonctionnels' },
                              { name: 'Port de charge', status: 'success', details: 'En bon état' },
                              { name: 'Volume et silencieux', status: 'success', details: 'Fonctionnels' }
                            ],
                            'Audio et communication': [
                              { name: 'Haut-parleurs', status: 'success', details: 'Fonctionnels' },
                              { name: 'Micros', status: 'success', details: 'Fonctionnels' },
                              { name: 'Vibreur', status: 'success', details: 'Fonctionnel' }
                            ],
                            'Caméras': [
                              { name: 'Caméra principale', status: 'success', details: 'Fonctionnelle' },
                              { name: 'Caméra frontale', status: 'success', details: 'Fonctionnelle' },
                              { name: 'Flash', status: 'success', details: 'Fonctionnel' }
                            ],
                            'Batterie et système': [
                              { name: 'Batterie', status: 'success', details: 'Tous les tests réussis' },
                              { name: 'Système d\'exploitation', status: 'success', details: 'Stable' },
                              { name: 'Performances', status: 'success', details: 'Normales' }
                            ]
                          };
                          
                          // Flat list of all test results
                          const successfulTestResults = Object.values(completeStructuredResults).flat();
                          
                          // Set trade-in data to reflect all tests passing
                          setTradeInData(prev => ({
                            ...prev,
                            step4Checklist: allTestsChecklist,
                            testResults: successfulTestResults,
                            structuredTestResults: completeStructuredResults
                          }));
                          
                          // Complete and move to next step
                          handleStep4Complete();
                          setCurrentStep(4);
                        }}
                        className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                        data-testid="button-ignore-manual-tests"
                      >
                        Ignorer (tout réussi)
                      </Button>
                      
                      <Button
                        onClick={() => {
                          // Calculer les résultats finaux et passer à l'étape 4
                          handleStep4Complete();
                          setCurrentStep(4);
                        }}
                        data-testid="button-complete-manual-tests"
                      >
                        Terminer les tests
                        <ChevronRight className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-green-50 border border-green-200 rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-green-800 mb-4">📱 Tests avec application de diagnostic</h3>
                  <p className="text-green-600 mb-4">Scannez le QR code généré par l'application native de diagnostic :</p>
                  
                  <DiagnosticQRScanner 
                    onScanComplete={(data) => {
                      setQrDiagnosticData(data);
                      
                      // Convertir les données du QR en format appModeResults
                      // IMPORTANT: Utiliser les IDs des tests, pas leurs noms
                      const results: Record<string, any> = {};
                      data.tests.forEach(test => {
                        // Chercher le test dans availableTests pour obtenir l'ID réel
                        const testDef = availableTests.find(t => 
                          t.name.toLowerCase() === test.name.toLowerCase()
                        );
                        const testId = testDef?.id || test.name.toLowerCase().replace(/\s+/g, '-');
                        results[testId] = test.status === 'pass';
                        console.log(`🔍 [QR Scan] Test: "${test.name}" → ID: "${testId}" → Résultat: ${test.status}`);
                      });
                      setAppModeResults(results);
                      
                      toast({
                        title: "✅ Diagnostic importé",
                        description: `${data.summary.passed}/${data.summary.total} tests réussis (${data.summary.rate}%)`,
                      });
                    }}
                  />
                  
                  <div className="mt-6 flex justify-between">
                    <Button variant="outline" onClick={() => setCurrentStep(2)} data-testid="button-back-step3-app">
                      <ChevronLeft className="w-4 h-4 mr-2" />
                      Retour
                    </Button>
                    
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          // Mark all tests as passed
                          const allTestsResults: Record<string, any> = {};
                          availableTests.forEach((test) => {
                            allTestsResults[test.id] = true;
                          });
                          setAppModeResults(allTestsResults);
                          
                          // Create comprehensive structured test results - ALL tests as success
                          const completeStructuredResults: Record<string, any[]> = {
                            'Écran': [
                              { name: 'État de l\'écran', status: 'success', details: 'Aucun défaut détecté' },
                              { name: 'Tactile', status: 'success', details: 'Totalement fonctionnel' },
                              { name: 'Luminosité', status: 'success', details: 'Normale' }
                            ],
                            'Boutons et ports': [
                              { name: 'Boutons physiques', status: 'success', details: 'Tous fonctionnels' },
                              { name: 'Port de charge', status: 'success', details: 'En bon état' },
                              { name: 'Volume et silencieux', status: 'success', details: 'Fonctionnels' }
                            ],
                            'Audio et communication': [
                              { name: 'Haut-parleurs', status: 'success', details: 'Fonctionnels' },
                              { name: 'Micros', status: 'success', details: 'Fonctionnels' },
                              { name: 'Vibreur', status: 'success', details: 'Fonctionnel' }
                            ],
                            'Caméras': [
                              { name: 'Caméra principale', status: 'success', details: 'Fonctionnelle' },
                              { name: 'Caméra frontale', status: 'success', details: 'Fonctionnelle' },
                              { name: 'Flash', status: 'success', details: 'Fonctionnel' }
                            ],
                            'Batterie et système': [
                              { name: 'Batterie', status: 'success', details: 'Tous les tests réussis' },
                              { name: 'Système d\'exploitation', status: 'success', details: 'Stable' },
                              { name: 'Performances', status: 'success', details: 'Normales' }
                            ]
                          };
                          
                          // Flat list of all test results
                          const successfulTestResults = Object.values(completeStructuredResults).flat();
                          
                          // Set trade-in data to reflect all tests passing
                          setTradeInData(prev => ({
                            ...prev,
                            appModeResults: allTestsResults,
                            testResults: successfulTestResults,
                            structuredTestResults: completeStructuredResults
                          }));
                          
                          toast({
                            title: "✅ Tous les tests réussis",
                            description: "Tous les tests sont marqués comme fonctionnels",
                          });
                          
                          // Complete and move to next step
                          handleStep4Complete();
                          setCurrentStep(4);
                        }}
                        className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                        data-testid="button-ignore-app-tests"
                      >
                        Ignorer (tout réussi)
                      </Button>
                      
                      <Button
                        onClick={() => {
                          // Calculer les résultats finaux et passer à l'étape 4
                          handleStep4Complete();
                          setCurrentStep(4);
                        }}
                        data-testid="button-complete-app-tests"
                        disabled={Object.keys(appModeResults).length === 0}
                      >
                        Terminer les tests
                        <ChevronRight className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  </div>
                  
                  {/* Afficher le résumé si les données QR sont disponibles */}
                  {qrDiagnosticData && (
                    <div className="mt-4 p-4 bg-white border border-green-300 rounded-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-green-800">
                          📊 Résumé du Diagnostic
                        </h4>
                        <Badge variant="default" className="bg-green-600">
                          {qrDiagnosticData.summary.rate}% réussite
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="bg-gray-50 rounded p-2">
                          <div className="text-lg font-bold text-gray-900">{qrDiagnosticData.summary.total}</div>
                          <div className="text-xs text-gray-600">Total</div>
                        </div>
                        <div className="bg-green-50 rounded p-2">
                          <div className="text-lg font-bold text-green-600">{qrDiagnosticData.summary.passed}</div>
                          <div className="text-xs text-green-700">Réussis</div>
                        </div>
                        <div className="bg-red-50 rounded p-2">
                          <div className="text-lg font-bold text-red-600">{qrDiagnosticData.summary.failed}</div>
                          <div className="text-xs text-red-700">Échoués</div>
                        </div>
                        <div className="bg-orange-50 rounded p-2">
                          <div className="text-lg font-bold text-orange-600">{qrDiagnosticData.summary.skipped}</div>
                          <div className="text-xs text-orange-700">Ignorés</div>
                        </div>
                      </div>
                      
                      <div className="text-xs text-gray-600 flex items-center gap-2">
                        <Smartphone className="h-3 w-3" />
                        <span>{qrDiagnosticData.device} • {qrDiagnosticData.os}</span>
                        <span>•</span>
                        <span>{new Date(qrDiagnosticData.date).toLocaleDateString('fr-FR')}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
              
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
                        // Navigation directe vers les résultats après diagnostic avancé
                        setCurrentStep(4);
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
          
          {/* Étape intermédiaire 3.5 supprimée - navigation directe vers les résultats */}
          
          {/* Étape 5: Affichage des résultats d'évaluation et acceptation de l'offre */}
          {currentStep === 4 && tradeInData.deviceInfo && (
            <EvaluationResults
              deviceInfo={tradeInData.deviceInfo}
              evaluationValue={tradeInData.evaluationValue || 0}
              evaluationStatus={tradeInData.evaluationStatus || 'pending'}
              valuationFactors={tradeInData.pricingFactors}
              reportData={tradeInData.reportData}
              multiplePhotos={tradeInData.multiplePhotos}
              testResults={tradeInData.testResults}
              onBack={() => setCurrentStep(3)}
              onAccept={handleAcceptOffer}
              onDecline={handleDeclineOffer}
              tradeInId={tradeInData.tradeInId}
              structuredTestResults={tradeInData.structuredTestResults}
              iCloudDisableRequired={(tradeInData as any).contractRequirements?.iCloudDisableRequired}
              stepsCompleted={tradeInData.evaluationValue ? true : false}
              isPriceConditional={isPriceConditional}
              skippedCosmeticSteps={tradeInData.skippedCosmeticSteps || []}
              skippedFunctionalTests={tradeInData.skippedFunctionalTests || []}
              onStatusChange={(newStatus, newValue) => {
                setTradeInData(prev => ({
                  ...prev,
                  evaluationStatus: newStatus,
                  evaluationValue: newValue !== undefined ? newValue : prev.evaluationValue,
                }));
              }}
              onRedoSkippedSteps={() => {
                // Guider l'utilisateur vers la première étape ignorée
                // step 1 = cosmétique (GuidedPhotoCapture), step 2 = fonctionnel (SequentialFeatureTest)
                if ((tradeInData.skippedCosmeticSteps || []).length > 0) {
                  // Convertir les labels en IDs pour GuidedPhotoCapture
                  const stepIds = convertLabelsToIds(tradeInData.skippedCosmeticSteps || []);
                  setCosmeticStepsToRetake(stepIds);
                  toast({
                    title: "Validation requise",
                    description: `${stepIds.length} étape(s) cosmétique(s) à valider`,
                  });
                  setCurrentStep(1); // Étape 2: Analyse cosmétique (GuidedPhotoCapture)
                } else if ((tradeInData.skippedFunctionalTests || []).length > 0) {
                  // Définir les tests fonctionnels à refaire (les tests utilisent déjà les bons IDs)
                  setFunctionalTestsToRetake(tradeInData.skippedFunctionalTests || []);
                  toast({
                    title: "Validation requise",
                    description: `${tradeInData.skippedFunctionalTests?.length} test(s) fonctionnel(s) à valider`,
                  });
                  setCurrentStep(2); // Étape 3: Tests fonctionnels (SequentialFeatureTest)
                }
              }}
            />
          )}
          
          {/* Étape 5: Message d'erreur si deviceInfo n'existe pas */}
          {currentStep === 4 && !tradeInData.deviceInfo && (
            <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 font-medium">⚠️ Erreur: Informations d'appareil manquantes</p>
              <p className="text-sm text-red-600 mt-2">Veuillez retourner à l'étape 1 et réanalyser votre appareil.</p>
              <Button 
                variant="outline" 
                onClick={() => setCurrentStep(0)}
                className="mt-4"
              >
                Retour à l'étape 1
              </Button>
            </div>
          )}
          
          {/* Étape 6: Collecte des informations client */}
          {currentStep === 5 && (
            <div className="bg-white p-6 rounded-lg border border-gray-200">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-blue-800 mb-2">
                  <User className="inline-block w-6 h-6 mr-2" />
                  📝 Étape 6 : Informations client
                </h2>
                <p className="text-blue-600">
                  Renseignez vos informations personnelles pour finaliser la reprise
                </p>
              </div>
              
              {/* Sélecteur de mode */}
              <div className="mb-8 p-4 bg-gray-50 rounded-lg">
                <h3 className="text-lg font-medium mb-4">Mode de saisie</h3>
                <RadioGroup
                  value={customerInfoMode}
                  onValueChange={(value) => setCustomerInfoMode(value as 'manual' | 'scan')}
                  className="flex flex-col space-y-3"
                >
                  <div className="flex items-center space-x-2" data-testid="radio-manual-mode">
                    <RadioGroupItem value="manual" id="manual" />
                    <Label htmlFor="manual" className="flex items-center cursor-pointer">
                      <FileText className="w-4 h-4 mr-2" />
                      <span className="font-medium">Saisie manuelle</span>
                      <span className="ml-2 text-sm text-gray-500">Remplir le formulaire manuellement</span>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2" data-testid="radio-scan-mode">
                    <RadioGroupItem value="scan" id="scan" />
                    <Label htmlFor="scan" className="flex items-center cursor-pointer">
                      <Scan className="w-4 h-4 mr-2" />
                      <span className="font-medium">Scan de pièce d'identité</span>
                      <span className="ml-2 text-sm text-gray-500">Prendre une photo pour extraction automatique</span>
                    </Label>
                  </div>
                </RadioGroup>
              </div>
              
              {/* Modal Caméra pour pièce d'identité */}
              {isIdCameraOpen && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                  <div className="bg-white rounded-lg max-w-2xl w-full overflow-hidden">
                    <div className="p-4 bg-blue-600 text-white flex justify-between items-center">
                      <h3 className="font-medium">Photographier votre pièce d'identité</h3>
                      <Button variant="ghost" size="sm" onClick={closeIdCamera} className="text-white hover:bg-blue-700">
                        ✕
                      </Button>
                    </div>
                    <div className="relative bg-black">
                      <video
                        ref={idVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-auto max-h-[60vh] object-contain"
                      />
                      <div className="absolute inset-0 pointer-events-none border-4 border-dashed border-white/50 m-8 rounded-lg" />
                    </div>
                    <div className="p-4 flex justify-center gap-4">
                      <Button variant="outline" onClick={closeIdCamera}>
                        Annuler
                      </Button>
                      <Button onClick={captureIdPhoto} className="bg-blue-600 hover:bg-blue-700">
                        <Camera className="w-4 h-4 mr-2" />
                        Capturer
                      </Button>
                    </div>
                  </div>
                  <canvas ref={idCanvasRef} className="hidden" />
                </div>
              )}
              
              {/* Mode Scan */}
              {customerInfoMode === 'scan' && (
                <div className="mb-8">
                  <div className="border-2 border-dashed border-blue-300 rounded-lg p-6 text-center bg-blue-50">
                    {!idDocumentPhoto ? (
                      <div>
                        <Scan className="mx-auto h-12 w-12 text-blue-400 mb-4" />
                        <h3 className="text-lg font-medium text-blue-900 mb-2">
                          Photographier votre pièce d'identité
                        </h3>
                        <p className="text-blue-600 mb-4">
                          Prenez une photo claire de votre CNI, passeport ou permis de conduire
                        </p>
                        <div className="mt-4 flex flex-col sm:flex-row gap-3 justify-center">
                          {/* Bouton Caméra - ouvre le modal getUserMedia */}
                          <Button
                            onClick={openIdCamera}
                            className="bg-blue-600 hover:bg-blue-700"
                            data-testid="button-capture-id"
                          >
                            <Camera className="w-4 h-4 mr-2" />
                            Prendre une photo
                          </Button>
                          
                          {/* Bouton Upload - fallback fichier */}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleIdDocumentCapture(file);
                              }
                            }}
                            className="hidden"
                            id="id-document-upload"
                            data-testid="input-id-upload"
                          />
                          <label
                            htmlFor="id-document-upload"
                            className="inline-flex items-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white font-medium rounded-md cursor-pointer transition-colors"
                            data-testid="button-upload-id"
                          >
                            <Upload className="w-4 h-4 mr-2" />
                            Choisir une image
                          </label>
                        </div>
                        <p className="text-xs text-gray-500 mt-3">
                          Assurez-vous que le document est bien éclairé et lisible
                        </p>
                      </div>
                    ) : (
                      <div>
                        <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-4" />
                        <h3 className="text-lg font-medium text-green-800 mb-2">
                          Document photographé
                        </h3>
                        <p className="text-green-600 mb-4">
                          {isOcrProcessing ? 'Extraction des informations en cours...' : 'Informations extraites avec succès'}
                        </p>
                        <Button
                          variant="outline"
                          onClick={openIdCamera}
                          data-testid="button-retake-photo"
                        >
                          <Camera className="w-4 h-4 mr-2" />
                          Prendre une nouvelle photo
                        </Button>
                      </div>
                    )}
                  </div>
                  
                  {/* Affichage des résultats OCR */}
                  {ocrResult && (
                    <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex items-start">
                        <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-2" />
                        <div className="flex-1">
                          <h4 className="font-medium text-yellow-800 mb-2">
                            Résultats de l'extraction automatique
                          </h4>
                          {ocrResult.success && ocrResult.data ? (
                            <div className="space-y-2 text-sm">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <span className="font-medium">Prénom :</span> {ocrResult.data.firstName.value || 'Non détecté'}
                                  <span className="ml-2 text-xs text-gray-500">({Math.round(ocrResult.data.firstName.confidence * 100)}%)</span>
                                </div>
                                <div>
                                  <span className="font-medium">Nom :</span> {ocrResult.data.lastName.value || 'Non détecté'}
                                  <span className="ml-2 text-xs text-gray-500">({Math.round(ocrResult.data.lastName.confidence * 100)}%)</span>
                                </div>
                                <div>
                                  <span className="font-medium">N° pièce :</span> {ocrResult.data.idNumber.value || 'Non détecté'}
                                  <span className="ml-2 text-xs text-gray-500">({Math.round(ocrResult.data.idNumber.confidence * 100)}%)</span>
                                </div>
                                <div>
                                  <span className="font-medium">Code postal :</span> {ocrResult.data.address.postalCode.value || 'Non détecté'}
                                  <span className="ml-2 text-xs text-gray-500">({Math.round(ocrResult.data.address.postalCode.confidence * 100)}%)</span>
                                </div>
                              </div>
                              <p className="text-yellow-700 mt-3">
                                ⚠️ Vérifiez et corrigez les informations dans le formulaire ci-dessous avant de valider.
                              </p>
                            </div>
                          ) : (
                            <p className="text-yellow-700">
                              {ocrResult.error || 'Aucune information n’a pu être extraite automatiquement.'}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              
              {/* Formulaire client (commun aux deux modes) */}
              <Form {...customerInfoForm}>
                <form onSubmit={customerInfoForm.handleSubmit(handleCustomerInfoSubmit)} className="space-y-6">
                  
                  {/* Informations personnelles */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={customerInfoForm.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Prénom *</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="Jean"
                              data-testid="input-first-name"
                              disabled={isOcrProcessing}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={customerInfoForm.control}
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nom de famille *</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="Dupont"
                              data-testid="input-last-name"
                              disabled={isOcrProcessing}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {/* Adresse */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium text-gray-900">Adresse</h3>
                    
                    <FormField
                      control={customerInfoForm.control}
                      name="address.line1"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Adresse (ligne 1) *</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="123 Rue de la Paix"
                              data-testid="input-address-line1"
                              disabled={isOcrProcessing}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={customerInfoForm.control}
                      name="address.line2"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Adresse (ligne 2)</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="Appartement, étage, etc. (optionnel)"
                              data-testid="input-address-line2"
                              disabled={isOcrProcessing}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField
                        control={customerInfoForm.control}
                        name="address.postalCode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Code postal *</FormLabel>
                            <FormControl>
                              <Input 
                                {...field} 
                                placeholder="75001"
                                maxLength={5}
                                data-testid="input-postal-code"
                                disabled={isOcrProcessing}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={customerInfoForm.control}
                        name="address.city"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Ville *</FormLabel>
                            <FormControl>
                              <Input 
                                {...field} 
                                placeholder="Paris"
                                data-testid="input-city"
                                disabled={isOcrProcessing}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={customerInfoForm.control}
                        name="address.country"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Pays *</FormLabel>
                            <FormControl>
                              <Input 
                                {...field} 
                                placeholder="France"
                                data-testid="input-country"
                                disabled={isOcrProcessing}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  {/* Numéro de pièce d'identité */}
                  <FormField
                    control={customerInfoForm.control}
                    name="idNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Numéro de pièce d'identité *</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            placeholder="AB123456 (CNI, passeport, permis)"
                            data-testid="input-id-number"
                            disabled={isOcrProcessing}
                          />
                        </FormControl>
                        <FormDescription>
                          Numéro de votre carte nationale d'identité, passeport ou permis de conduire
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {/* Téléphone du vendeur */}
                  <FormField
                    control={customerInfoForm.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Téléphone du vendeur</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? ''}
                            placeholder="06 XX XX XX XX"
                            data-testid="input-phone"
                            disabled={isOcrProcessing}
                          />
                        </FormControl>
                        <FormDescription>
                          Numéro de téléphone du vendeur (extrait automatiquement de la pièce d'identité si disponible)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {/* Modalités de paiement */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                      <Zap className="h-5 w-5 text-blue-600" />
                      Modalités de paiement
                    </h3>
                    <p className="text-sm text-gray-500">Renseignez au moins un mode de paiement pour le versement du montant de rachat.</p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={customerInfoForm.control}
                        name="rib"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>RIB (virement bancaire)</FormLabel>
                            <FormControl>
                              <div className="flex gap-2">
                                <Input
                                  {...field}
                                  value={field.value ?? ''}
                                  placeholder="MA64 0000 0000 0000 0000 0000 00"
                                  data-testid="input-rib"
                                  className="flex-1"
                                />
                                <input
                                  type="file"
                                  accept="image/*"
                                  id="rib-document-upload"
                                  className="hidden"
                                  data-testid="input-rib-upload"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleRibDocumentCapture(file);
                                    e.target.value = '';
                                  }}
                                />
                                <label
                                  htmlFor="rib-document-upload"
                                  title="Scanner le RIB par photo"
                                  className={`inline-flex items-center px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-md cursor-pointer transition-colors text-sm ${isOcrProcessing ? 'opacity-50 pointer-events-none' : ''}`}
                                  data-testid="button-scan-rib"
                                >
                                  {isOcrProcessing ? (
                                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
                                  ) : (
                                    <Scan className="h-4 w-4" />
                                  )}
                                </label>
                              </div>
                            </FormControl>
                            <FormDescription className="text-xs">
                              Cliquez sur l'icône pour scanner un document RIB
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={customerInfoForm.control}
                        name="orangeMoneyNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Numéro Orange Money</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                value={field.value ?? ''}
                                placeholder="06 XX XX XX XX"
                                data-testid="input-orange-money"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                    </div>
                  </div>

                  {/* Boutons de navigation */}
                  <div className="flex justify-between pt-6 border-t">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCurrentStep(4)}
                      data-testid="button-back-step6"
                      disabled={isOcrProcessing || updateCustomerInfoMutation.isPending}
                    >
                      <ChevronLeft className="w-4 h-4 mr-2" />
                      Retour à l'offre
                    </Button>
                    
                    <Button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                      data-testid="button-submit-customer-info"
                      disabled={isOcrProcessing || updateCustomerInfoMutation.isPending}
                    >
                      {updateCustomerInfoMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          Enregistrement...
                        </>
                      ) : (
                        <>
                          Continuer vers le contrat
                          <ChevronRight className="w-4 h-4 ml-2" />
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          )}
          
          {/* Étape 7: Génération et signature de contrat */}
          {currentStep === 6 && (
            <div className="bg-white p-6 rounded-lg border border-gray-200">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-blue-800 mb-2">
                  <FileText className="inline-block w-6 h-6 mr-2" />
                  📋 Étape 7 : Contrat et signature
                </h2>
                <p className="text-blue-600">
                  Génération et signature du contrat de rachat
                </p>
              </div>
              
              <ContractGenerationStep
                tradeInData={tradeInData}
                isPriceConditional={isPriceConditional}
                skippedCosmeticSteps={tradeInData.skippedCosmeticSteps || []}
                skippedFunctionalTests={tradeInData.skippedFunctionalTests || []}
                onRedoSkippedSteps={() => {
                  // Guider l'utilisateur vers la première étape ignorée
                  // step 1 = cosmétique (GuidedPhotoCapture), step 2 = fonctionnel (SequentialFeatureTest)
                  if ((tradeInData.skippedCosmeticSteps || []).length > 0) {
                    // Définir les étapes cosmétiques à refaire
                    setCosmeticStepsToRetake(tradeInData.skippedCosmeticSteps || []);
                    toast({
                      title: "Validation requise",
                      description: `${tradeInData.skippedCosmeticSteps?.length} étape(s) cosmétique(s) à valider`,
                    });
                    setCurrentStep(1); // Étape 2: Analyse cosmétique (GuidedPhotoCapture)
                  } else if ((tradeInData.skippedFunctionalTests || []).length > 0) {
                    // Définir les tests fonctionnels à refaire
                    setFunctionalTestsToRetake(tradeInData.skippedFunctionalTests || []);
                    toast({
                      title: "Validation requise",
                      description: `${tradeInData.skippedFunctionalTests?.length} test(s) fonctionnel(s) à valider`,
                    });
                    setCurrentStep(2); // Étape 3: Tests fonctionnels (SequentialFeatureTest)
                  }
                }}
                onComplete={() => {
                  toast({
                    title: "Processus terminé !",
                    description: "Votre trade-in a été finalisé avec succès.",
                  });
                  setLocation('/dashboard');
                }}
              />
            </div>
          )}
          
          {/* Workflow à 7 étapes - étape 7 est maintenant la dernière étape */}
        </CardContent>
      </Card>
    </div>
  );
}
