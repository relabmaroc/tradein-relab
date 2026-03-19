import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Check,
  Loader,
  RefreshCw,
  Smartphone,
  Info,
  Upload
} from 'lucide-react';
import { patchMediaDevicesAPI, forceStopAllMediaDevices } from '@/lib/chrome-camera-fix';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface IdentificationData {
  brand: 'Apple' | 'Samsung';
  device_model: string | null;
  storage_capacity: string | null;
  serial_number: string | null;
  imei_number: string | null;
  battery_health_percentage: number | null;
  repair_history_status: string | null;
  android_version?: string | null;
  knox_status?: string | null;
  root_status?: string | null;
  rawResults: Record<string, any>;
}

interface PhotoStep {
  id: string;
  label: string;
  instruction: string;
  navigationPath: string;
  partType: string;
  optional?: boolean;
}

interface CapturedPhoto {
  stepId: string;
  captureToken: number;
  file: File;
  preview: string;
  analysisResult: Record<string, any> | null;
  isAnalyzing: boolean;
  error: string | null;
}

// ─── Step definitions ──────────────────────────────────────────────────────────

const APPLE_STEPS: PhotoStep[] = [
  {
    id: 'apple-about',
    label: 'Réglages › Général › Informations',
    instruction: 'Ouvrez Réglages → Général → Informations. Photographiez l\'écran en montrant clairement le Modèle, le Numéro de série et la Capacité.',
    navigationPath: 'Réglages → Général → Informations',
    partType: 'apple-about'
  },
  {
    id: 'apple-imei',
    label: 'Écran IMEI',
    instruction: 'Faites défiler vers le bas sur le même écran Informations jusqu\'à voir l\'IMEI. Vous pouvez aussi composer *#06# sur l\'écran d\'appel pour afficher l\'IMEI.',
    navigationPath: 'Réglages → Général → Informations → IMEI',
    partType: 'apple-imei'
  },
  {
    id: 'apple-parts-history',
    label: 'Historique des pièces et services',
    instruction: 'Allez dans Réglages → Général → Informations → Historique des pièces et services. Photographiez l\'écran montrant l\'état d\'origine des composants.',
    navigationPath: 'Réglages → Général → Informations → Historique des pièces',
    partType: 'apple-parts-history',
    optional: true
  },
  {
    id: 'apple-battery',
    label: 'État de la batterie',
    instruction: 'Allez dans Réglages → Batterie → État de la batterie et recharge. Photographiez l\'écran montrant le pourcentage de capacité maximale.',
    navigationPath: 'Réglages → Batterie → État de la batterie',
    partType: 'apple-battery'
  }
];

const SAMSUNG_STEPS: PhotoStep[] = [
  {
    id: 'samsung-about',
    label: 'Paramètres › À propos du téléphone',
    instruction: 'Ouvrez Paramètres → À propos du téléphone. Photographiez l\'écran montrant clairement le Modèle, le Numéro de série et la version Android.',
    navigationPath: 'Paramètres → À propos du téléphone',
    partType: 'samsung-about'
  },
  {
    id: 'samsung-storage',
    label: 'Stockage de l\'appareil',
    instruction: 'Allez dans Paramètres → Maintenance de l\'appareil → Stockage (ou Paramètres → Stockage). Photographiez l\'écran montrant la capacité totale.',
    navigationPath: 'Paramètres → Maintenance → Stockage',
    partType: 'samsung-storage'
  },
  {
    id: 'samsung-device-status',
    label: 'Statut de l\'appareil',
    instruction: 'Allez dans Paramètres → À propos du téléphone → Statut. Photographiez l\'écran montrant le statut Knox et l\'état de sécurité.',
    navigationPath: 'Paramètres → À propos → Statut',
    partType: 'samsung-device-status'
  },
  {
    id: 'samsung-battery',
    label: 'Informations de la batterie',
    instruction: 'Allez dans Paramètres → Maintenance de l\'appareil → Batterie (ou Paramètres → Batterie). Photographiez l\'écran montrant l\'état de la batterie.',
    navigationPath: 'Paramètres → Maintenance → Batterie',
    partType: 'samsung-battery'
  }
];

// ─── Helper ────────────────────────────────────────────────────────────────────

async function analyzeIdentificationPhoto(
  file: File,
  partType: string
): Promise<Record<string, any>> {
  const formData = new FormData();
  formData.append('photo', file);
  formData.append('partType', partType);

  const response = await fetch('/api/gemini-analyze', {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || `Erreur analyse (${response.status})`);
  }

  const data = await response.json();
  return data.result || data;
}

function extractIdentificationData(
  brand: 'Apple' | 'Samsung',
  rawResults: Record<string, any>
): IdentificationData {
  const data: IdentificationData = {
    brand,
    device_model: null,
    storage_capacity: null,
    serial_number: null,
    imei_number: null,
    battery_health_percentage: null,
    repair_history_status: null,
    rawResults
  };

  if (brand === 'Apple') {
    const about = rawResults['apple-about'] || {};
    const imei = rawResults['apple-imei'] || {};
    const parts = rawResults['apple-parts-history'] || {};
    const battery = rawResults['apple-battery'] || {};

    data.device_model = about.device_model || null;
    data.storage_capacity = about.storage_capacity || null;
    data.serial_number = about.serial_number || null;
    data.imei_number = imei.imei_number || null;
    data.repair_history_status = parts.repair_history_status || null;
    const bhp = battery.battery_health_percentage;
    data.battery_health_percentage = typeof bhp === 'number' ? bhp : (bhp ? parseInt(bhp, 10) : null);
  } else {
    const about = rawResults['samsung-about'] || {};
    const storage = rawResults['samsung-storage'] || {};
    const status = rawResults['samsung-device-status'] || {};
    const battery = rawResults['samsung-battery'] || {};

    data.device_model = about.device_model || null;
    data.serial_number = about.serial_number || null;
    data.android_version = about.android_version || null;
    data.storage_capacity = storage.storage_capacity || null;
    data.knox_status = status.knox_status || null;
    data.root_status = status.root_status || null;
    const bhp = battery.battery_health_percentage;
    data.battery_health_percentage = typeof bhp === 'number' ? bhp : (bhp ? parseInt(bhp, 10) : null);
  }

  return data;
}

// ─── Component ─────────────────────────────────────────────────────────────────

interface IdentificationPhotoCaptureProps {
  brand: 'Apple' | 'Samsung';
  onComplete: (data: IdentificationData) => void;
  onBack: () => void;
}

export default function IdentificationPhotoCapture({
  brand,
  onComplete,
  onBack
}: IdentificationPhotoCaptureProps) {
  const { toast } = useToast();
  const steps = brand === 'Apple' ? APPLE_STEPS : SAMSUNG_STEPS;

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [capturedPhotos, setCapturedPhotos] = useState<Record<string, CapturedPhoto>>({});
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const capturedPhotosRef = useRef(capturedPhotos);

  const currentStep = steps[currentStepIndex];
  const capturedForCurrentStep = capturedPhotos[currentStep.id];
  // Les steps optionnels sont considérés comme "faits" même sans photo
  const allPhotosTaken = steps.every(s => !!capturedPhotos[s.id] || !!s.optional);
  const [isFinishing, setIsFinishing] = useState(false);
  const finishIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  capturedPhotosRef.current = capturedPhotos;
  const progress = Math.round((Object.keys(capturedPhotos).length / steps.length) * 100);

  // ── Camera management ──────────────────────────────────────────────────────

  const stopCamera = useCallback(() => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    setIsCameraOpen(false);
  }, [cameraStream]);

  useEffect(() => {
    return () => {
      forceStopAllMediaDevices();
      if (finishIntervalRef.current) clearInterval(finishIntervalRef.current);
    };
  }, []);

  // Auto-ouvrir la caméra à chaque nouvelle étape si pas encore de photo capturée
  useEffect(() => {
    const step = steps[currentStepIndex];
    if (step && !capturedPhotos[step.id]) {
      openCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStepIndex]);

  const openCamera = async () => {
    try {
      patchMediaDevicesAPI();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1080 }, height: { ideal: 1920 } }
      });
      setCameraStream(stream);
      setIsCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(console.error);
        }
      }, 100);
    } catch {
      toast({ title: 'Caméra inaccessible', description: 'Vérifiez les permissions caméra.', variant: 'destructive' });
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `${currentStep.id}-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const preview = URL.createObjectURL(blob);
      stopCamera();
      handlePhotoTaken(file, preview);
    }, 'image/jpeg', 0.9);
  };

  const cameraUploadRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isCameraOpen) stopCamera();
    const preview = URL.createObjectURL(file);
    handlePhotoTaken(file, preview);
    e.target.value = '';
  };

  const handlePhotoTaken = async (file: File, preview: string) => {
    const stepId = currentStep.id;
    const partType = currentStep.partType;
    const token = Date.now();

    setCapturedPhotos(prev => ({
      ...prev,
      [stepId]: { stepId, captureToken: token, file, preview, analysisResult: null, isAnalyzing: true, error: null }
    }));

    try {
      const result = await analyzeIdentificationPhoto(file, partType);
      setCapturedPhotos(prev => {
        const current = prev[stepId];
        if (!current || current.captureToken !== token) return prev;
        return { ...prev, [stepId]: { ...current, analysisResult: result, isAnalyzing: false } };
      });
      toast({ title: 'Photo analysée', description: `${currentStep.label} extrait avec succès.` });
    } catch (err: any) {
      setCapturedPhotos(prev => {
        const current = prev[stepId];
        if (!current || current.captureToken !== token) return prev;
        return { ...prev, [stepId]: { ...current, isAnalyzing: false, error: err.message || 'Erreur analyse' } };
      });
      toast({ title: 'Erreur d\'analyse', description: err.message, variant: 'destructive' });
    }
  };

  const handleRetake = (stepId: string) => {
    setCapturedPhotos(prev => {
      const updated = { ...prev };
      delete updated[stepId];
      return updated;
    });
    const stepIndex = steps.findIndex(s => s.id === stepId);
    if (stepIndex >= 0) setCurrentStepIndex(stepIndex);
  };

  const handleFinish = async () => {
    const hasPending = steps.some(s => capturedPhotosRef.current[s.id]?.isAnalyzing);
    if (hasPending) {
      setIsFinishing(true);
      toast({ title: 'Finalisation', description: 'Attente de la fin des analyses en cours...' });
      const maxWait = 90_000;
      const start = Date.now();
      const timedOut = await new Promise<boolean>((resolve) => {
        finishIntervalRef.current = setInterval(() => {
          const stillPending = steps.some(s => capturedPhotosRef.current[s.id]?.isAnalyzing);
          if (!stillPending) {
            clearInterval(finishIntervalRef.current!);
            finishIntervalRef.current = null;
            resolve(false);
          } else if (Date.now() - start > maxWait) {
            clearInterval(finishIntervalRef.current!);
            finishIntervalRef.current = null;
            resolve(true);
          }
        }, 500);
      });
      setIsFinishing(false);
      if (timedOut) {
        toast({ title: 'Délai dépassé', description: 'Certaines analyses n\'ont pas pu se terminer. Les données disponibles seront utilisées.', variant: 'destructive' });
      }
    }
    const latest = capturedPhotosRef.current;
    const rawResults: Record<string, any> = {};
    steps.forEach(s => {
      rawResults[s.partType] = latest[s.id]?.analysisResult || {};
    });
    const identificationData = extractIdentificationData(brand, rawResults);
    onComplete(identificationData);
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-3 mb-1">
          <h2 className="text-xl font-bold text-blue-800">
            Identification — {brand}
          </h2>
          <Badge variant="outline" className="text-blue-600 border-blue-300">
            Photo {currentStepIndex + 1} / {steps.length}
          </Badge>
        </div>
        <p className="text-sm text-gray-500">
          Photographiez les 4 écrans d'identification avant l'analyse cosmétique.
        </p>
        <Progress value={progress} className="mt-3 h-2" />
      </div>

      {/* Step navigator */}
      <div className="flex gap-2 flex-wrap">
        {steps.map((step, idx) => {
          const photo = capturedPhotos[step.id];
          const isDone = photo?.analysisResult !== null && photo?.analysisResult !== undefined;
          const hasError = photo?.error !== null && photo?.error !== undefined;
          const isCurrent = idx === currentStepIndex;
          return (
            <button
              key={step.id}
              onClick={() => setCurrentStepIndex(idx)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                isCurrent
                  ? 'bg-blue-600 text-white border-blue-600'
                  : isDone
                  ? 'bg-green-100 text-green-700 border-green-300'
                  : hasError
                  ? 'bg-red-50 text-red-600 border-red-300'
                  : 'bg-gray-50 text-gray-500 border-gray-200'
              }`}
            >
              {isDone ? <Check className="h-3 w-3" /> : <span>{idx + 1}</span>}
              <span className="hidden sm:inline">{step.label.split('›').pop()?.trim()}</span>
            </button>
          );
        })}
      </div>

      {/* Camera view or photo preview */}
      {isCameraOpen ? (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div
              className="relative bg-black rounded overflow-hidden mx-auto w-full"
              style={{ aspectRatio: '4/3', maxHeight: '150vh' }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover block bg-black"
              />
              <canvas ref={canvasRef} className="hidden" />
              <div className="absolute inset-0 border-2 border-dashed border-white opacity-50 m-6 pointer-events-none rounded-2xl" />
              <div className="absolute bottom-3 left-3 right-3 bg-black/50 text-white text-xs text-center py-1.5 px-2 rounded-lg">
                Cadrez l'écran au centre du cadre
              </div>
            </div>
            <div className="flex gap-2 p-3">
              <Button
                variant="outline"
                size="default"
                onClick={stopCamera}
                className="px-3"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <input ref={cameraUploadRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
              <Button
                variant="outline"
                size="default"
                className="px-3"
                onClick={() => cameraUploadRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
              </Button>
              <Button
                size="default"
                onClick={capturePhoto}
                className="flex-1 bg-blue-600 hover:bg-blue-700"
              >
                <Camera className="h-4 w-4 mr-2" />
                Capturer
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {/* Instructions card */}
          <Card>
            <CardContent className="pt-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-blue-50">
                  <Smartphone className="h-5 w-5 text-blue-600" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-gray-900">{currentStep.label}</p>
                    {currentStep.optional && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                        Optionnel
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-blue-600 mt-0.5">{currentStep.navigationPath}</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex gap-2">
                <Info className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800">{currentStep.instruction}</p>
              </div>

              {currentStep.optional && !capturedForCurrentStep && (
                <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-500">
                  Ce menu n'est pas disponible sur tous les appareils. S'il est absent, utilisez le bouton <strong>Ignorer</strong> ci-dessous.
                </div>
              )}

              {/* Capture buttons */}
              {!capturedForCurrentStep ? (
                <div className="flex flex-col gap-3 pt-2">
                  <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={openCamera}>
                    <Camera className="h-4 w-4 mr-2" /> Prendre la photo
                  </Button>
                  <label className="w-full">
                    <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                    <Button variant="outline" className="w-full cursor-pointer" asChild>
                      <span><Upload className="h-4 w-4 mr-2" /> Importer une image</span>
                    </Button>
                  </label>
                </div>
              ) : (
                <div className="space-y-3">
                  {capturedForCurrentStep.isAnalyzing ? (
                    <div className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg">
                      <Loader className="h-4 w-4 text-blue-600 animate-spin" />
                      <p className="text-sm text-blue-700">Analyse en cours...</p>
                    </div>
                  ) : capturedForCurrentStep.error ? (
                    <div className="flex items-center gap-2 p-2 bg-red-50 rounded-lg">
                      <Info className="h-4 w-4 text-red-500" />
                      <p className="text-sm text-red-600">{capturedForCurrentStep.error}</p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 p-2 bg-green-50 rounded-lg">
                      <Check className="h-4 w-4 text-green-600" />
                      <p className="text-sm text-green-700 font-medium">Données extraites</p>
                    </div>
                  )}
                  <div className="flex gap-2 flex-wrap">
                    <Button variant="outline" size="sm" onClick={() => handleRetake(currentStep.id)} disabled={isFinishing}>
                      <RefreshCw className="h-4 w-4 mr-2" /> Reprendre
                    </Button>
                    {currentStepIndex < steps.length - 1 ? (
                      <Button size="sm" onClick={() => setCurrentStepIndex(i => i + 1)} disabled={isFinishing}>
                        Étape suivante
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={handleFinish}
                        disabled={!allPhotosTaken || isFinishing}
                      >
                        {isFinishing ? (
                          <><Loader className="h-4 w-4 mr-1 animate-spin" /> Finalisation...</>
                        ) : (
                          <><Check className="h-4 w-4 mr-1" /> Terminer</>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Preview card */}
          <Card>
            <CardContent className="pt-5">
              {capturedForCurrentStep?.preview ? (
                <div className="space-y-3">
                  <img
                    src={capturedForCurrentStep.preview}
                    alt="Aperçu"
                    className="w-full rounded-lg object-contain max-h-64 border bg-gray-50"
                  />
                  {capturedForCurrentStep.analysisResult && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Données extraites</p>
                      <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-700 space-y-1 max-h-40 overflow-y-auto">
                        {Object.entries(capturedForCurrentStep.analysisResult)
                          .filter(([k]) => !['imageUrl', 'executionTime', 'partType', 'notes', 'extraction_confidence'].includes(k))
                          .map(([key, val]) => (
                            <div key={key} className="flex gap-2">
                              <span className="font-medium text-gray-500 min-w-0 shrink-0">{key}:</span>
                              <span className="text-gray-800 truncate">
                                {Array.isArray(val) ? val.join(', ') : String(val ?? '—')}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-64 text-gray-300">
                  <Camera className="h-16 w-16 mb-3" />
                  <p className="text-sm">Photo à prendre</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* All photos summary */}
      {Object.keys(capturedPhotos).length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Photos prises</p>
          <div className="grid grid-cols-4 gap-2">
            {steps.map((step, idx) => {
              const photo = capturedPhotos[step.id];
              return (
                <div
                  key={step.id}
                  className={`relative rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                    idx === currentStepIndex ? 'border-blue-500' : photo?.analysisResult ? 'border-green-400' : 'border-gray-200'
                  }`}
                  onClick={() => setCurrentStepIndex(idx)}
                >
                  {photo?.preview ? (
                    <>
                      <img src={photo.preview} alt={step.label} className="w-full aspect-square object-cover" />
                      {photo.analysisResult && (
                        <div className="absolute top-1 right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                      {photo.isAnalyzing && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <Loader className="h-5 w-5 text-white animate-spin" />
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="w-full aspect-square bg-gray-100 flex items-center justify-center">
                      <span className="text-gray-400 text-lg font-bold">{idx + 1}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex justify-between items-center pt-2">
        <Button variant="outline" onClick={currentStepIndex > 0 ? () => setCurrentStepIndex(i => i - 1) : onBack} disabled={isFinishing}>
          <ChevronLeft className="h-4 w-4 mr-1" />
          {currentStepIndex > 0 ? 'Étape précédente' : 'Retour marque'}
        </Button>

        <div className="flex items-center gap-2">
          {/* Bouton "Ignorer" uniquement pour les étapes optionnelles sans photo */}
          {currentStep.optional && !capturedForCurrentStep && (
            <Button
              variant="ghost"
              className="text-gray-400 hover:text-gray-600 text-sm"
              onClick={() => setCurrentStepIndex(i => i + 1)}
              disabled={isFinishing}
            >
              Ignorer
            </Button>
          )}

          {currentStepIndex < steps.length - 1 ? (
            <Button
              onClick={() => setCurrentStepIndex(i => i + 1)}
              disabled={(!capturedForCurrentStep && !currentStep.optional) || isFinishing}
            >
              Étape suivante
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={handleFinish}
              disabled={!allPhotosTaken || isFinishing}
            >
              {isFinishing ? (
                <><Loader className="h-4 w-4 mr-2 animate-spin" /> Finalisation...</>
              ) : (
                <><Check className="h-4 w-4 mr-2" /> Terminer l'identification</>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
