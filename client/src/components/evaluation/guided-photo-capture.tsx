import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  FileText,
  RefreshCw,
  Smartphone,
  Mic,
  Wifi
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { preprocessImage } from '@/lib/ocr';

interface GuidedPhotoCaptureProps {
  onComplete: (photos: { label: string; file: File; preview: string }[]) => void;
  onBack: () => void;
}

const PHOTO_STEPS = [
  {
    id: 'screen',
    label: 'Écran Blanc',
    description: 'Prenez une photo de l\'écran blanc de l\'appareil',
    icon: <Smartphone className="h-8 w-8" />,
    instruction: 'Allumez l\'appareil et affichez un écran blanc ou la page d\'accueil'
  },
  {
    id: 'back',
    label: 'Coque Arrière',
    description: 'Prenez une photo du dos de l\'appareil',
    icon: <Smartphone className="h-8 w-8" />,
    instruction: 'Photographiez toute la face arrière pour montrer l\'état de la coque'
  },
  {
    id: 'bottom',
    label: 'Côté Bas',
    description: 'Prenez une photo du côté bas de l\'appareil',
    icon: <Smartphone className="h-8 w-8 rotate-90" />,
    instruction: 'Montrez le connecteur de charge et les haut-parleurs'
  },
  {
    id: 'left',
    label: 'Côté Gauche',
    description: 'Prenez une photo du côté gauche de l\'appareil',
    icon: <Smartphone className="h-8 w-8 -rotate-90" />,
    instruction: 'Montrez les boutons de volume'
  },
  {
    id: 'right',
    label: 'Côté Droit',
    description: 'Prenez une photo du côté droit de l\'appareil',
    icon: <Smartphone className="h-8 w-8 rotate-90" />,
    instruction: 'Montrez le bouton d\'alimentation'
  },
  {
    id: 'top',
    label: 'Côté Haut',
    description: 'Prenez une photo du côté haut de l\'appareil',
    icon: <Smartphone className="h-8 w-8 rotate-180" />,
    instruction: 'Montrez le microphone secondaire et autres éléments du haut'
  },
  {
    id: 'front-camera',
    label: 'Caméra Frontale',
    description: 'Prenez une photo de la caméra frontale',
    icon: <Camera className="h-8 w-8" />,
    instruction: 'Photographiez la caméra selfie pour vérifier son état'
  },
  {
    id: 'back-camera',
    label: 'Caméra Arrière',
    description: 'Prenez une photo des caméras arrière',
    icon: <Camera className="h-8 w-8" />,
    instruction: 'Montrez clairement toutes les caméras arrière et leur état'
  },
  {
    id: 'audio',
    label: 'État Audio',
    description: 'Prenez une photo de l\'écran montrant l\'état audio',
    icon: <Mic className="h-8 w-8" />,
    instruction: 'Affichez les réglages audio ou volume de l\'appareil'
  },
  {
    id: 'connectivity',
    label: 'État Connectivité',
    description: 'Prenez une photo de l\'écran montrant la connectivité',
    icon: <Wifi className="h-8 w-8" />,
    instruction: 'Affichez les réglages Wi-Fi, Bluetooth ou réseau mobile'
  }
];

export default function GuidedPhotoCapture({ onComplete, onBack }: GuidedPhotoCaptureProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [photos, setPhotos] = useState<{ label: string; file: File; preview: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setIsLoading(true);
      try {
        const selectedFile = e.target.files[0];
        
        // Preprocess the image (resize/compress) if it's large
        const processedFile = await preprocessImage(selectedFile);
        
        // Create a preview URL
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            const preview = event.target.result as string;
            
            // Add the photo to our collection
            const step = PHOTO_STEPS[currentStep];
            setPhotos(prev => {
              // Replace if this step already has a photo
              const existing = prev.findIndex(p => p.label === step.label);
              if (existing >= 0) {
                const newPhotos = [...prev];
                newPhotos[existing] = { label: step.label, file: processedFile, preview };
                return newPhotos;
              }
              // Otherwise add new
              return [...prev, { label: step.label, file: processedFile, preview }];
            });
            
            // Move to next step automatically if not the last step
            if (currentStep < PHOTO_STEPS.length - 1) {
              setTimeout(() => {
                setCurrentStep(currentStep + 1);
              }, 500);
            } else {
              // If last step, go to review mode
              setIsReviewMode(true);
            }
          }
        };
        reader.readAsDataURL(processedFile);
      } catch (error) {
        console.error('Error processing image:', error);
        toast({
          title: 'Erreur de traitement d\'image',
          description: 'Veuillez essayer une autre image ou réessayer.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
        // Reset file input
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    }
  };

  const getPhotoForStep = (stepIndex: number) => {
    const step = PHOTO_STEPS[stepIndex];
    return photos.find(p => p.label === step.label);
  };

  const handleRetakePhoto = (stepIndex: number) => {
    setCurrentStep(stepIndex);
    setIsReviewMode(false);
  };

  const handleCompleteProcess = () => {
    onComplete(photos);
  };

  const progress = (photos.length / PHOTO_STEPS.length) * 100;

  // Review mode - show all photos
  if (isReviewMode) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-bold text-gray-900">Récapitulatif des Photos</h3>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setIsReviewMode(false)}
          >
            Revenir à la prise de photo
          </Button>
        </div>

        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mb-4">
          <p className="text-sm text-gray-500">
            Vérifiez que toutes les photos sont claires et montrent bien les différentes parties de l'appareil.
            Vous pouvez reprendre une photo si nécessaire.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PHOTO_STEPS.map((step, index) => {
            const photo = getPhotoForStep(index);
            return (
              <Card key={step.id} className={`overflow-hidden ${!photo ? 'border-dashed border-red-300' : ''}`}>
                <CardContent className="p-0">
                  <div className="p-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      {photo ? (
                        <Check className="h-5 w-5 text-green-500" />
                      ) : (
                        <X className="h-5 w-5 text-red-500" />
                      )}
                      <span className="font-medium">{step.label}</span>
                    </div>
                    {photo && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleRetakePhoto(index)}
                        className="text-xs"
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Reprendre
                      </Button>
                    )}
                  </div>

                  <div className="h-40 bg-gray-100 flex items-center justify-center overflow-hidden">
                    {photo ? (
                      <img 
                        src={photo.preview} 
                        alt={step.label}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-4">
                        <p className="text-gray-400 text-sm">Photo manquante</p>
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="mt-2"
                          onClick={() => handleRetakePhoto(index)}
                        >
                          Prendre cette photo
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="flex justify-between mt-6">
          <Button 
            variant="outline" 
            onClick={() => setIsReviewMode(false)}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Revenir
          </Button>
          <Button
            onClick={handleCompleteProcess}
            disabled={photos.length < PHOTO_STEPS.length}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {photos.length < PHOTO_STEPS.length ? (
              'Toutes les photos sont requises'
            ) : (
              <>
                Compléter l'évaluation
                <ChevronRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  // Photo capture mode
  const currentStepData = PHOTO_STEPS[currentStep];
  const currentPhoto = getPhotoForStep(currentStep);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-2xl font-bold text-gray-900">Photographie de l'Appareil</h3>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => setIsReviewMode(true)}
          disabled={photos.length === 0}
        >
          <FileText className="h-4 w-4 mr-2" />
          Voir Récapitulatif ({photos.length}/{PHOTO_STEPS.length})
        </Button>
      </div>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mb-4">
        <div className="flex items-center space-x-3 mb-2">
          <div className="flex-shrink-0 bg-blue-100 rounded-full p-2">
            <span className="font-bold text-blue-700">{currentStep + 1}</span>
          </div>
          <div className="flex-1">
            <h4 className="font-medium">
              {currentStepData.label} ({currentStep + 1}/{PHOTO_STEPS.length})
            </h4>
            <p className="text-sm text-gray-500">{currentStepData.description}</p>
          </div>
        </div>
        <Progress value={progress} className="h-2 mb-2" />
        <p className="text-xs text-gray-500 text-right">{Math.round(progress)}% complété</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
            <div className="flex items-center mb-4">
              <div className="bg-blue-100 p-3 rounded-full text-blue-700 mr-3">
                {currentStepData.icon}
              </div>
              <div>
                <h4 className="font-medium text-lg text-gray-900">Instructions</h4>
                <p className="text-gray-600">{currentStepData.instruction}</p>
              </div>
            </div>
            
            <div className="border-t border-gray-200 pt-4 mt-4">
              <div className="bg-yellow-50 p-3 rounded-md mb-4">
                <p className="text-sm text-yellow-800">
                  <span className="font-medium">Conseil:</span> Assurez-vous que l'éclairage est bon et que l'appareil est bien visible sur la photo.
                </p>
              </div>
              
              <div 
                className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="h-10 w-10 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-600 font-medium mb-1">Cliquez pour prendre une photo</p>
                <p className="text-xs text-gray-500">ou déposez une image ici</p>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  disabled={isLoading}
                />
              </div>
            </div>
          </div>
        </div>
        
        <div>
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-2 h-full flex items-center justify-center">
            {isLoading ? (
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-2"></div>
                <p className="text-gray-500">Traitement de l'image...</p>
              </div>
            ) : currentPhoto ? (
              <div className="relative w-full h-full">
                <img
                  src={currentPhoto.preview}
                  alt={`Photo ${currentStepData.label}`}
                  className="max-w-full max-h-80 mx-auto object-contain"
                />
                <div className="absolute top-2 right-2 bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">
                  <Check className="h-3 w-3 inline mr-1" /> Photo prise
                </div>
              </div>
            ) : (
              <div className="text-center px-8 py-12">
                <div className="bg-gray-200 w-32 h-32 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Camera className="h-12 w-12 text-gray-400" />
                </div>
                <p className="text-gray-500">L'aperçu de la photo apparaîtra ici</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-between mt-6">
        <Button 
          variant="outline" 
          onClick={onBack}
        >
          <ChevronLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
        
        <div>
          {currentStep > 0 && (
            <Button 
              variant="outline" 
              onClick={() => setCurrentStep(currentStep - 1)}
              className="mr-2"
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Précédente
            </Button>
          )}
          
          {currentStep < PHOTO_STEPS.length - 1 && (
            <Button 
              variant="outline" 
              onClick={() => setCurrentStep(currentStep + 1)}
              disabled={!currentPhoto}
            >
              Suivante
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          )}
          
          {currentStep === PHOTO_STEPS.length - 1 && (
            <Button 
              onClick={() => setIsReviewMode(true)}
              disabled={!currentPhoto}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Vérifier Toutes les Photos
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}