import { useState, useEffect } from 'react';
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
  onAnalysisComplete?: (reportData: DeviceReport, imageUrl?: string) => void;
  onSkip?: () => void;
  hideTitle?: boolean; // Option pour cacher le titre du composant
  initialReportData?: DeviceReport | null; // Résultats déjà analysés à restaurer
  initialImageUrl?: string | null; // Image déjà uploadée à restaurer
}

interface DeviceReport {
  // Informations générales
  model: string;
  color: string | null;
  capacity: string | null;
  salesModel: string | null;
  salesArea: string | null;
  modelNumber: string | null;
  serial: string;
  imei: string | null;
  ios: string;
  activationDate: string | null;
  
  // État de la batterie
  batteryHealth: string;
  batteryCapacity: string; // niveau de batterie actuel (battery life) - format "87%"
  batteryCycles: number;
  batteryStatus: string;
  
  // Stockage
  storageTotal: number;
  storageAvailable: number;
  storageUsed: number;
  storagePercentage: number;
  
  // Statut de sécurité
  securityStatus: {
    iCloudLock: string;
    findMyiPhone: string;
    carrierLock: string;
  };
  
  // Authenticité des composants (Original ou Changé)
  componentAuthenticity: {
    bluetooth: string;
    cellular: string;
    wifi: string;
    serialNumber: string;
    carteMere: string;
    batterie: string;
    cameraArriere: string;
    cameraAvant: string;
    ecran: string;
  };
  
  imeiVerification?: {
    isValid: boolean;
    source: string;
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
  hideTitle = false, // Par défaut, le titre est affiché
  initialReportData = null,
  initialImageUrl = null
}: ReportAnalysisProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(initialImageUrl);
  const [reportData, setReportData] = useState<DeviceReport | null>(initialReportData);
  const { toast } = useToast();

  // Synchroniser avec les props initiales si elles changent (ex: navigation retour)
  useEffect(() => {
    if (initialReportData) {
      setReportData(initialReportData);
    }
    if (initialImageUrl) {
      setUploadedImage(initialImageUrl);
    }
  }, [initialReportData, initialImageUrl]);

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

      if (data.success && data.result && !data.result.error) {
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

          toast({
            title: "Rapport analysé et IMEI vérifié",
            description: `IMEI ${resultData.imeiVerification?.isValid ? 'valide' : 'invalide'}`,
          });
        } else {
          toast({
            title: "Rapport analysé",
            description: `Analyse terminée en ${data.executionTime ? (data.executionTime/1000).toFixed(1) + 's' : 'quelques secondes'}.`,
          });
        }
        
        // Retarder l'appel à onAnalysisComplete pour éviter la réinitialisation de la caméra
        // Le délai doit être assez long pour que le toast disparaisse complètement
        setTimeout(() => {
          if (onAnalysisComplete) {
            onAnalysisComplete(resultData, uploadedImage || undefined);
          }
        }, 1500);
      } else {
        // Gérer le cas où l'analyse a échoué
        const errorMessage = data.result?.errorMessage || data.error || 'Aucun résultat d\'analyse';
        
        if (errorMessage.includes('quota') || errorMessage.includes('Too Many Requests')) {
          // Utiliser des données de test simulées quand le quota est dépassé
          console.log('Quota dépassé, utilisation de données de test simulées...');
          
          const simulatedData = {
            model: "iPhone 14 Pro",
            color: "Deep Purple",
            capacity: "256GB",
            salesModel: "A2894",
            salesArea: "Europe",
            modelNumber: "MQ0G3F/A",
            serial: "F2GKQTXQ21",
            imei: "358240051111110",
            ios: "17.1.2",
            activationDate: "2023-10-15",
            batteryHealth: "92%",
            batteryCapacity: "87",
            batteryCycles: 156,
            batteryStatus: "Normal",
            storageTotal: 256,
            storageAvailable: 178,
            storageUsed: 78,
            storagePercentage: 30,
            securityStatus: {
              iCloudLock: "Unlocked",
              findMyiPhone: "Disabled",
              carrierLock: "Unlocked"
            },
            componentAuthenticity: {
              bluetooth: "Original",
              cellular: "Original", 
              wifi: "Original",
              serialNumber: "Original",
              carteMere: "Original",
              batterie: "Original",
              cameraArriere: "Original",
              cameraAvant: "Original",
              ecran: "Original"
            }
          };
          
          setReportData(simulatedData);
          
          toast({
            title: "Données de test utilisées",
            description: "L'API a atteint son quota. Utilisation de données simulées pour la démonstration.",
            variant: "default"
          });
          
          // Retarder l'appel à onAnalysisComplete pour éviter la réinitialisation de la caméra
          setTimeout(() => {
            if (onAnalysisComplete) {
              onAnalysisComplete(simulatedData, uploadedImage || undefined);
            }
          }, 1500);
        } else {
          throw new Error(errorMessage);
        }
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
                        
                        <div className="text-sm text-gray-500">Battery Health</div>
                        <div className="text-sm text-right">{reportData.batteryHealth}</div>
                        
                        {reportData.color && (
                          <>
                            <div className="text-sm text-gray-500">Couleur</div>
                            <div className="text-sm text-right">{reportData.color}</div>
                          </>
                        )}
                        
                        {reportData.capacity && (
                          <>
                            <div className="text-sm text-gray-500">Capacité</div>
                            <div className="text-sm text-right">{reportData.capacity}</div>
                          </>
                        )}
                        
                        {reportData.salesModel && (
                          <>
                            <div className="text-sm text-gray-500">Sales Model</div>
                            <div className="text-sm text-right">{reportData.salesModel}</div>
                          </>
                        )}
                        
                        {reportData.salesArea && (
                          <>
                            <div className="text-sm text-gray-500">Sales Area</div>
                            <div className="text-sm text-right">{reportData.salesArea}</div>
                          </>
                        )}
                        
                        {reportData.modelNumber && (
                          <>
                            <div className="text-sm text-gray-500">Model Number</div>
                            <div className="text-sm text-right">{reportData.modelNumber}</div>
                          </>
                        )}
                        
                        {reportData.activationDate && (
                          <>
                            <div className="text-sm text-gray-500">Activation Date</div>
                            <div className="text-sm text-right">{reportData.activationDate}</div>
                          </>
                        )}
                      </div>
                    </div>





                    {/* Authenticité des composants */}
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex items-start mb-3">
                        <AlertCircle className="h-5 w-5 text-amber-500 mr-2 mt-0.5" />
                        <h5 className="font-medium">Authenticité des Composants</h5>
                      </div>

                      <div className="grid grid-cols-2 gap-y-2 mt-3 text-xs">
                        <div className="text-gray-500">Écran</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.ecran === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.ecran || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">Caméra arrière</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.cameraArriere === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.cameraArriere || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">Caméra avant</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.cameraAvant === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.cameraAvant || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">Batterie</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.batterie === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.batterie || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">Bluetooth</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.bluetooth === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.bluetooth || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">WiFi</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.wifi === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.wifi || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">Cellular</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.cellular === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.cellular || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">Carte mère</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.carteMere === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.carteMere || 'Non vérifié'}
                        </div>
                        
                        <div className="text-gray-500">Serial Number</div>
                        <div className={`text-right ${reportData.componentAuthenticity?.serialNumber === 'Original' ? 'text-green-500' : 'text-red-500'}`}>
                          {reportData.componentAuthenticity?.serialNumber || 'Non vérifié'}
                        </div>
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
                        <div className="text-sm text-right text-green-500">{reportData.securityStatus?.iCloudLock || 'Non disponible'}</div>
                        
                        <div className="text-sm text-gray-500">Find My iPhone</div>
                        <div className="text-sm text-right text-green-500">{reportData.securityStatus?.findMyiPhone || 'Non disponible'}</div>
                        
                        <div className="text-sm text-gray-500">Carrier Lock</div>
                        <div className="text-sm text-right text-green-500">{reportData.securityStatus?.carrierLock || 'Non disponible'}</div>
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
            disabled={!uploadedImage && !reportData && !photoUrl} // Activer dès qu'une image est uploadée
          >
            Continuer
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
