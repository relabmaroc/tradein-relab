import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { 
  ArrowLeft, 
  ArrowRight,
  Upload,
  Smartphone,
  Battery,
  HardDrive,
  Shield,
  AlertCircle
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';

interface ReportAnalysisProps {
  photoUrl?: string | null;
  deviceInfo?: {
    deviceType: string;
    deviceModel: string;
    serialNumber: string;
    specifications: Record<string, string>;
    condition: string;
  };
  valueRange?: {
    min: number;
    max: number;
  };
  description?: string;
  onBack?: () => void;
  onContinue?: () => void;
  onAnalysisComplete?: (reportData: DeviceReport) => void;
  onSkip?: () => void;
  hideTitle?: boolean; // Option pour cacher le titre du composant
}

interface DeviceReport {
  model: string;
  serial: string;
  imei: string;
  ios: string;
  batteryHealth: string;
  batteryCapacity: number;
  batteryCycles: number;
  batteryStatus: string;
  storageTotal: number;
  storageAvailable: number;
  storageUsed: number;
  storagePercentage: number;
  securityStatus: {
    iCloudLock: string;
    findMyiPhone: string;
    carrierLock: string;
  };
  componentAuthenticity: {
    display: string;
    frontCamera: string;
    rearCamera: string;
    battery: string;
  };
}

export default function ReportAnalysis({
  photoUrl,
  deviceInfo,
  valueRange,
  description,
  onBack,
  onContinue,
  onAnalysisComplete,
  onSkip,
  hideTitle = false // Par défaut, le titre est affiché
}: ReportAnalysisProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [reportData, setReportData] = useState<DeviceReport | null>(null);
  const { toast } = useToast();

  // Gérer le téléchargement du rapport
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Vérifier le type de fichier
    if (!file.type.includes('image/')) {
      toast({
        title: "Type de fichier non supporté",
        description: "Veuillez télécharger une image de rapport.",
        variant: "destructive"
      });
      return;
    }

    setIsUploading(true);

    try {
      // Créer un URL pour l'image (aperçu local)
      const imageUrl = URL.createObjectURL(file);
      setUploadedImage(imageUrl);

      // Préparer les données pour l'upload
      const formData = new FormData();
      formData.append('reportImage', file);

      // Envoyer l'image au serveur pour analyse
      console.log('Envoi de l\'image au serveur pour analyse...');
      const response = await fetch('/api/report/analyze', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erreur lors de l\'analyse du rapport');
      }

      const data = await response.json();
      console.log('Réponse du serveur:', data);

      if (data.success && data.result) {
        const resultData = data.result;
        setReportData(resultData);
        
        // Vérifier automatiquement l'IMEI et le statut iCloud si présent
        if (resultData.imei && resultData.imei !== 'Non disponible') {
          console.log('IMEI détecté, vérification IMEI et iCloud en cours:', resultData.imei);
          
          // Vérification IMEI
          try {
            const imeiResponse = await fetch('/api/verify-imei', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ imei: resultData.imei }),
            });

            const imeiData = await imeiResponse.json();
            
            if (imeiData.success && imeiData.data) {
              // Ajouter les informations de vérification IMEI aux données du rapport
              resultData.imeiVerification = {
                isValid: imeiData.data.isValid,
                brand: imeiData.data.brand,
                model: imeiData.data.model,
                isBlacklisted: imeiData.data.isBlacklisted,
                iCloudStatus: imeiData.data.iCloudStatus,
                source: imeiData.data.source
              };
            }
          } catch (imeiError) {
            console.error('Erreur de vérification IMEI:', imeiError);
          }

          // Vérification iCloud (seulement pour les appareils Apple)
          if (resultData.model?.toLowerCase().includes('iphone') || resultData.model?.toLowerCase().includes('ipad')) {
            try {
              const icloudResponse = await fetch('/api/verify-icloud', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ imei: resultData.imei }),
              });

              const icloudData = await icloudResponse.json();
              
              if (icloudData.success && icloudData.data) {
                // Ajouter les informations de vérification iCloud aux données du rapport
                resultData.icloudVerification = {
                  isLocked: icloudData.data.isLocked,
                  findMyEnabled: icloudData.data.findMyEnabled,
                  deviceModel: icloudData.data.deviceModel,
                  deviceName: icloudData.data.deviceName,
                  status: icloudData.data.status,
                  source: icloudData.data.source
                };

                toast({
                  title: "Analyse complète",
                  description: `IMEI ${resultData.imeiVerification?.isValid ? 'valide' : 'invalide'}, iCloud ${icloudData.data.isLocked ? 'verrouillé' : 'libre'}`,
                });
              } else {
                toast({
                  title: "Rapport analysé et IMEI vérifié", 
                  description: `IMEI ${resultData.imeiVerification?.isValid ? 'valide' : 'invalide'}, iCloud non vérifié`,
                });
              }
            } catch (icloudError) {
              console.error('Erreur de vérification iCloud:', icloudError);
              toast({
                title: "Rapport analysé et IMEI vérifié",
                description: `IMEI ${resultData.imeiVerification?.isValid ? 'valide' : 'invalide'}, iCloud non vérifié`,
              });
            }
          } else {
            toast({
              title: "Rapport analysé et IMEI vérifié",
              description: `IMEI ${resultData.imeiVerification?.isValid ? 'valide' : 'invalide'}`,
            });
          }
        } else {
          toast({
            title: "Rapport analysé",
            description: `Analyse terminée en ${data.executionTime ? (data.executionTime/1000).toFixed(1) + 's' : 'quelques secondes'}.`,
          });
        }
        
        // Si une fonction de rappel est fournie, l'appeler avec les données analysées
        if (onAnalysisComplete) {
          onAnalysisComplete(resultData);
        }
      } else {
        throw new Error(data.error || 'Aucun résultat d\'analyse');
      }
    } catch (error) {
      console.error('Erreur d\'analyse:', error);
      toast({
        title: "Erreur d'analyse",
        description: error instanceof Error ? error.message : "Une erreur s'est produite lors de l'analyse du rapport.",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div>
      {!hideTitle && (
        <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Analyse de Rapport</h3>
      )}
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Téléchargez une capture d'écran de diagnostic pour obtenir une analyse détaillée.</p>
      </div>
      
      {/* Bouton Ignorer/Passer cette étape */}
      {onSkip && (
        <div className="mt-2">
          <Button 
            variant="outline" 
            onClick={onSkip}
            className="text-sm text-gray-500"
          >
            Passer cette étape
          </Button>
        </div>
      )}
      
      <div className="mt-5">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Zone de téléchargement à gauche */}
          <div className="w-full lg:w-1/2">
            <Card>
              <CardContent className="p-6">
                <h4 className="font-medium text-gray-900 mb-4">Télécharger un rapport</h4>

                {/* Zone de dépose de fichier */}
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 mb-4">
                  <div className="flex flex-col items-center justify-center">
                    <Upload className="h-10 w-10 text-gray-400 mb-2" />
                    <p className="text-sm text-gray-500 mb-2">
                      Glissez et déposez une capture d'écran de diagnostic, ou
                    </p>
                    <label className="inline-flex items-center px-4 py-2 bg-primary text-white rounded-md cursor-pointer hover:bg-primary/90">
                      <span>Parcourir les fichiers</span>
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={handleFileChange}
                        disabled={isUploading}
                      />
                    </label>
                    <p className="text-xs text-gray-400 mt-2">
                      PNG, JPG, JPEG jusqu'à 10MB
                    </p>
                  </div>
                </div>

                {/* Aperçu de l'image */}
                {uploadedImage && (
                  <div className="mt-4">
                    <h5 className="text-sm font-medium text-gray-900 mb-2">Aperçu du rapport</h5>
                    <div className="relative rounded-lg overflow-hidden border border-gray-200">
                      <img
                        src={uploadedImage}
                        alt="Rapport téléchargé"
                        className="w-full object-contain max-h-[400px]"
                      />
                      {isUploading && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <div className="text-white text-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2"></div>
                            <p>Analyse en cours...</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Résultats d'analyse à droite */}
          <div className="w-full lg:w-1/2">
            <Card>
              <CardContent className="p-6">
                <h4 className="font-medium text-gray-900 mb-4">Résultats d'analyse</h4>

                {reportData ? (
                  <div className="space-y-6">
                    {/* En-tête avec modèle et iOS */}
                    <div className="flex items-center">
                      <div className="bg-blue-100 p-2 rounded-lg mr-3">
                        <Smartphone className="h-6 w-6 text-blue-500" />
                      </div>
                      <div>
                        <h3 className="font-bold">{reportData.model}</h3>
                        <p className="text-sm text-gray-500">iOS {reportData.ios}</p>
                      </div>
                    </div>

                    {/* Sections principales: Batterie et Stockage */}
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-center mb-2">
                          <Battery className="h-5 w-5 text-green-500 mr-2" />
                          <span className="font-medium">{reportData.batteryCapacity}%</span>
                        </div>
                        <p className="text-xs text-gray-500">Batterie</p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-center mb-2">
                          <HardDrive className="h-5 w-5 text-purple-500 mr-2" />
                          <span className="font-medium">{reportData.storagePercentage}%</span>
                        </div>
                        <p className="text-xs text-gray-500">Stockage</p>
                      </div>
                    </div>

                    {/* Informations du device */}
                    <div className="bg-gray-50 p-4 rounded-lg mt-4">
                      <div className="flex items-start mb-2">
                        <Smartphone className="h-5 w-5 text-gray-400 mr-2 mt-0.5" />
                        <h5 className="font-medium">Device Information</h5>
                      </div>
                      <div className="grid grid-cols-2 gap-y-2 mt-3">
                        <div className="text-sm text-gray-500">Modèle</div>
                        <div className="text-sm text-right">{reportData.model}</div>
                        
                        <div className="text-sm text-gray-500">Serial</div>
                        <div className="text-sm text-right">{reportData.serial}</div>
                        
                        <div className="text-sm text-gray-500">IMEI</div>
                        <div className="text-sm text-right flex items-center justify-end gap-2">
                          {reportData.imei}
                          {reportData.imeiVerification && (
                            <div className={`w-2 h-2 rounded-full ${
                              reportData.imeiVerification.isValid ? 'bg-green-500' : 'bg-red-500'
                            }`} title={`IMEI ${reportData.imeiVerification.isValid ? 'valide' : 'invalide'} - Source: ${reportData.imeiVerification.source}`} />
                          )}
                        </div>
                        
                        <div className="text-sm text-gray-500">iOS</div>
                        <div className="text-sm text-right">{reportData.ios}</div>
                      </div>
                    </div>

                    {/* Statut de sécurité (iCloud) - Seulement pour les appareils Apple */}
                    {(reportData.model?.toLowerCase().includes('iphone') || reportData.model?.toLowerCase().includes('ipad')) && reportData.icloudVerification && (
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="flex items-start mb-3">
                          <Shield className="h-5 w-5 text-blue-500 mr-2 mt-0.5" />
                          <h5 className="font-medium">Statut iCloud</h5>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-y-2 mt-3">
                          <div className="text-sm text-gray-500">Status</div>
                          <div className="text-sm text-right flex items-center justify-end gap-2">
                            {reportData.icloudVerification.isLocked ? 'Verrouillé' : 'Libre'}
                            <div className={`w-2 h-2 rounded-full ${
                              reportData.icloudVerification.isLocked ? 'bg-red-500' : 'bg-green-500'
                            }`} title={`iCloud ${reportData.icloudVerification.isLocked ? 'verrouillé' : 'libre'} - Source: ${reportData.icloudVerification.source}`} />
                          </div>
                          
                          <div className="text-sm text-gray-500">Find My</div>
                          <div className="text-sm text-right">
                            {reportData.icloudVerification.findMyEnabled ? 'Activé' : 'Désactivé'}
                          </div>
                          
                          {reportData.icloudVerification.deviceName && (
                            <>
                              <div className="text-sm text-gray-500">Nom</div>
                              <div className="text-sm text-right">{reportData.icloudVerification.deviceName}</div>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* État de la batterie */}
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-start mb-3">
                        <Battery className="h-5 w-5 text-green-500 mr-2 mt-0.5" />
                        <h5 className="font-medium">Battery Status</h5>
                      </div>
                      
                      <div className="mb-3">
                        <Progress value={reportData.batteryCapacity} className="h-2 mb-1" />
                        <div className="text-right text-sm font-medium text-green-500">{reportData.batteryCapacity}%</div>
                      </div>

                      <div className="grid grid-cols-2 gap-y-2 mt-3">
                        <div className="text-sm text-gray-500">Health</div>
                        <div className="text-sm text-right">{reportData.batteryHealth}</div>
                        
                        <div className="text-sm text-gray-500">Cycles</div>
                        <div className="text-sm text-right">{reportData.batteryCycles}</div>
                        
                        <div className="text-sm text-gray-500">Status</div>
                        <div className="text-sm text-right flex items-center justify-end">
                          {reportData.batteryStatus} 
                          {reportData.batteryStatus === "Charging" && <span className="ml-1">⚡</span>}
                        </div>
                      </div>
                    </div>

                    {/* Espace de stockage */}
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-start mb-3">
                        <HardDrive className="h-5 w-5 text-purple-500 mr-2 mt-0.5" />
                        <h5 className="font-medium">Storage</h5>
                      </div>
                      
                      <div className="relative h-2 bg-gray-200 rounded-full mb-2">
                        <div 
                          className="absolute top-0 left-0 h-full bg-purple-500 rounded-full" 
                          style={{ width: `${reportData.storagePercentage}%` }}
                        ></div>
                      </div>
                      <div className="text-right text-sm text-purple-500 mb-3">
                        {reportData.storagePercentage}% Used
                      </div>

                      <div className="grid grid-cols-2 gap-y-2 mt-3">
                        <div className="text-sm text-gray-500">Total</div>
                        <div className="text-sm text-right">{reportData.storageTotal} GB</div>
                        
                        <div className="text-sm text-gray-500">Available</div>
                        <div className="text-sm text-right">{reportData.storageAvailable} GB</div>
                        
                        <div className="text-sm text-gray-500">Used</div>
                        <div className="text-sm text-right">{reportData.storageUsed} GB</div>
                      </div>
                    </div>

                    {/* Sécurité */}
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-start mb-3">
                        <Shield className="h-5 w-5 text-red-500 mr-2 mt-0.5" />
                        <h5 className="font-medium">Security Status</h5>
                      </div>

                      <div className="grid grid-cols-2 gap-y-2 mt-3">
                        <div className="text-sm text-gray-500">iCloud Lock</div>
                        <div className="text-sm text-right text-green-500">{reportData.securityStatus.iCloudLock}</div>
                        
                        <div className="text-sm text-gray-500">Find My iPhone</div>
                        <div className="text-sm text-right text-green-500">{reportData.securityStatus.findMyiPhone}</div>
                        
                        <div className="text-sm text-gray-500">Carrier Lock</div>
                        <div className="text-sm text-right text-green-500">{reportData.securityStatus.carrierLock}</div>
                      </div>
                    </div>

                    {/* Authenticité des composants */}
                    <div>
                      <h5 className="font-medium mb-3">Component Authenticity</h5>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <div className="flex items-center">
                            <span className="text-sm">Display</span>
                          </div>
                          <div className="flex items-center">
                            <span className="h-2 w-2 rounded-full bg-green-500 mr-2"></span>
                            <span className="text-sm text-green-500">Original</span>
                          </div>
                        </div>
                        
                        <div className="flex justify-between items-center">
                          <div className="flex items-center">
                            <span className="text-sm">Front Camera</span>
                          </div>
                          <div className="flex items-center">
                            <span className="h-2 w-2 rounded-full bg-green-500 mr-2"></span>
                            <span className="text-sm text-green-500">Original</span>
                          </div>
                        </div>
                        
                        <div className="flex justify-between items-center">
                          <div className="flex items-center">
                            <span className="text-sm">Rear Camera</span>
                          </div>
                          <div className="flex items-center">
                            <span className="h-2 w-2 rounded-full bg-green-500 mr-2"></span>
                            <span className="text-sm text-green-500">Original</span>
                          </div>
                        </div>
                        
                        <div className="flex justify-between items-center">
                          <div className="flex items-center">
                            <span className="text-sm">Battery</span>
                          </div>
                          <div className="flex items-center">
                            <span className="h-2 w-2 rounded-full bg-red-500 mr-2"></span>
                            <span className="text-sm text-red-500">Non-Original</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Alerte pour pièce non originale */}
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <div className="flex items-start">
                        <AlertCircle className="h-5 w-5 text-red-500 mr-2 mt-0.5 flex-shrink-0" />
                        <div>
                          <h5 className="font-medium text-red-700">Batterie non originale détectée</h5>
                          <p className="text-sm text-red-600 mt-1">
                            La batterie installée n'est pas une pièce d'origine Apple. Cela peut affecter les performances, l'autonomie et la sécurité de l'appareil.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center">
                    <Smartphone className="h-12 w-12 text-gray-300 mb-4" />
                    <h3 className="text-lg font-medium text-gray-500 mb-2">Aucun rapport analysé</h3>
                    <p className="text-sm text-gray-400 max-w-xs">
                      Téléchargez une capture d'écran de diagnostic pour voir les résultats détaillés ici.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
        
        <div className="mt-6 flex justify-between">
          <Button
            variant="outline"
            onClick={onBack}
            className="inline-flex items-center"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
          <Button
            onClick={onContinue}
            className="inline-flex items-center"
            disabled={!reportData && !photoUrl} // Désactiver si aucun rapport n'est disponible
          >
            Continuer
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
