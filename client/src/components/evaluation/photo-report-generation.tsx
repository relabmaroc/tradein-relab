import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Download, FileText, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Link } from 'wouter';

interface PhotoReportGenerationProps {
  photos: { label: string; file: File; preview: string }[];
  deviceInfo?: {
    deviceType: string;
    deviceModel: string;
    serialNumber?: string;
  };
  onBack: () => void;
  onComplete: () => void;
}

export default function PhotoReportGeneration({
  photos,
  deviceInfo,
  onBack,
  onComplete
}: PhotoReportGenerationProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    try {
      // Here you would normally send the photos to the server to generate a PDF
      // For now, we'll simulate a delay and success
      
      // Create a FormData object to send to the server
      const formData = new FormData();
      
      // Add device info
      formData.append('deviceType', deviceInfo?.deviceType || 'Smartphone');
      formData.append('deviceModel', deviceInfo?.deviceModel || 'Appareil inconnu');
      formData.append('serialNumber', deviceInfo?.serialNumber || 'Non spécifié');
      
      // Add all photos with their labels
      photos.forEach((photo, index) => {
        formData.append(`photo_${index}`, photo.file);
        formData.append(`photoLabel_${index}`, photo.label);
      });
      
      // Simulate server request delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // In a real implementation, you would:
      // 1. Send formData to server
      // 2. Wait for server to generate PDF
      // 3. Receive PDF blob or URL from server
      // 4. Trigger download
      
      toast({
        title: "Rapport généré avec succès",
        description: "Votre rapport de diagnostic a été généré et téléchargé.",
      });
      
      // For now, we'll just complete the flow
      onComplete();
    } catch (error) {
      console.error("Error generating report:", error);
      toast({
        title: "Erreur de génération",
        description: "Une erreur est survenue lors de la génération du rapport. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <h3 className="text-2xl font-bold text-gray-900">Génération du Rapport Photo</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Votre série de photos a été complétée. Vous pouvez maintenant générer un rapport PDF complet.</p>
      </div>
      
      <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
        <div className="text-center mb-6">
          <div className="bg-blue-100 inline-flex items-center justify-center rounded-full p-3 mb-3">
            <FileText className="h-8 w-8 text-blue-600" />
          </div>
          <h4 className="text-xl font-bold text-gray-900">Rapport de Diagnostic Photo</h4>
          <p className="text-gray-500 mt-1">
            {deviceInfo?.deviceModel || 'Appareil'} • {photos.length} photos
          </p>
        </div>
        
        <div className="bg-white rounded-lg p-5 border border-gray-200 mb-6">
          <h5 className="font-medium text-gray-900 mb-3">Le rapport PDF contiendra :</h5>
          <ul className="space-y-2">
            <li className="flex items-start">
              <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
              <span>
                <span className="font-medium">Informations de l'appareil :</span>
                <br />
                <span className="text-sm text-gray-600">
                  Type : {deviceInfo?.deviceType || 'Non spécifié'}<br />
                  Modèle : {deviceInfo?.deviceModel || 'Non spécifié'}<br />
                  {deviceInfo?.serialNumber && `N° de série : ${deviceInfo.serialNumber}`}
                </span>
              </span>
            </li>
            <li className="flex items-start">
              <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
              <span>
                <span className="font-medium">Toutes les photos prises :</span>
                <br />
                <span className="text-sm text-gray-600">
                  {photos.map(p => p.label).join(', ')}
                </span>
              </span>
            </li>
            <li className="flex items-start">
              <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
              <span>
                <span className="font-medium">Date et heure de l'évaluation</span>
              </span>
            </li>
          </ul>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {photos.slice(0, 4).map((photo, index) => (
            <div key={index} className="aspect-square bg-white rounded border border-gray-200 overflow-hidden">
              <img
                src={photo.preview}
                alt={photo.label}
                className="w-full h-full object-cover"
              />
            </div>
          ))}
          {photos.length > 4 && (
            <div className="col-span-2 md:col-span-4 text-center text-sm text-gray-500 mt-1">
              + {photos.length - 4} autres photos
            </div>
          )}
        </div>
        
        <div className="text-center">
          <Button
            onClick={handleGenerateReport}
            disabled={isGenerating}
            className="bg-blue-600 hover:bg-blue-700 inline-flex items-center px-6"
            size="lg"
          >
            {isGenerating ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Génération en cours...
              </>
            ) : (
              <>
                <Download className="h-5 w-5 mr-2" />
                Générer et Télécharger le PDF
              </>
            )}
          </Button>
        </div>
      </div>
      
      <div className="flex justify-between mt-6">
        <Button 
          variant="outline" 
          onClick={onBack}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retourner aux Photos
        </Button>
        
        <Button
          variant="ghost"
          onClick={onComplete}
        >
          Terminer sans générer de rapport
        </Button>
      </div>
    </div>
  );
}