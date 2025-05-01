import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, Download, Printer, Share2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { downloadTradeInDocument } from '@/lib/pdf';

interface PhotoReportProps {
  photos: { label: string; file: File; preview: string }[];
  deviceInfo?: {
    manufacturer?: string;
    model?: string;
    serialNumber?: string;
    condition?: string;
  };
  mode: 'photo' | 'sequential';
  testResults?: Record<string, {
    passed: boolean;
    confidence: number;
    elementName: string;
  }>;
  tradeInId?: number;
}

const formatDate = (date: Date) => {
  return new Intl.DateTimeFormat('fr-FR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
};

export default function PhotoReport({ 
  photos, 
  deviceInfo = {}, 
  mode, 
  testResults = {},
  tradeInId
}: PhotoReportProps) {
  const { toast } = useToast();
  const timestamp = formatDate(new Date());

  const handlePrintReport = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      if (tradeInId) {
        await downloadTradeInDocument(tradeInId);
        toast({
          title: "Rapport téléchargé",
          description: "Le document PDF a été généré avec succès.",
          variant: "default"
        });
      } else {
        // Simuler le téléchargement si pas d'ID
        toast({
          title: "Génération simulée",
          description: "En mode démo, le PDF n'est pas généré.",
          variant: "default"
        });
      }
    } catch (error) {
      toast({
        title: "Erreur de génération",
        description: "Impossible de générer le document PDF.",
        variant: "destructive"
      });
    }
  };

  const handleShareReport = () => {
    // Implémentation future avec l'API Web Share si disponible
    if (navigator.share) {
      // Partage natif sur les appareils mobiles qui le supportent
      navigator.share({
        title: 'Rapport d\'évaluation',
        text: `Rapport d'évaluation de l'appareil ${deviceInfo.model || 'inconnu'}`
      })
      .then(() => {
        toast({
          title: "Rapport partagé",
          description: "Le rapport a été partagé avec succès.",
        });
      })
      .catch(error => {
        console.error('Erreur lors du partage:', error);
      });
    } else {
      // Fallback pour les navigateurs qui ne supportent pas l'API Web Share
      toast({
        title: "Partage non supporté",
        description: "Votre navigateur ne supporte pas le partage direct.",
        variant: "default"
      });
    }
  };

  return (
    <div className="space-y-6 report-container print:p-0">
      {/* En-tête du rapport */}
      <div className="mb-6 print:mb-4">
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 print:text-xl">
          Rapport d'évaluation
        </h2>
        <p className="text-sm text-gray-500 print:text-xs">
          {mode === 'photo' ? 'Rapport photographique' : 'Rapport de test séquentiel'} • {timestamp}
        </p>
      </div>

      {/* Informations sur l'appareil */}
      {deviceInfo && Object.keys(deviceInfo).length > 0 && (
        <Card className="mb-6 print:border print:border-gray-200 print:shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Informations sur l'appareil</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {deviceInfo.manufacturer && (
                <div>
                  <dt className="font-medium text-gray-500">Fabricant</dt>
                  <dd>{deviceInfo.manufacturer}</dd>
                </div>
              )}
              {deviceInfo.model && (
                <div>
                  <dt className="font-medium text-gray-500">Modèle</dt>
                  <dd>{deviceInfo.model}</dd>
                </div>
              )}
              {deviceInfo.serialNumber && (
                <div>
                  <dt className="font-medium text-gray-500">Numéro de série</dt>
                  <dd className="font-mono text-xs">{deviceInfo.serialNumber}</dd>
                </div>
              )}
              {deviceInfo.condition && (
                <div>
                  <dt className="font-medium text-gray-500">État général</dt>
                  <dd>
                    <Badge variant="outline" className={
                      deviceInfo.condition === 'Excellent' ? 'bg-green-50 text-green-700 border-green-200' :
                      deviceInfo.condition === 'Bon' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      deviceInfo.condition === 'Moyen' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                      'bg-red-50 text-red-700 border-red-200'
                    }>
                      {deviceInfo.condition}
                    </Badge>
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      )}

      {/* Grille de photos */}
      <div className="mb-6">
        <h3 className="text-lg font-medium mb-3 print:text-base">
          {mode === 'photo' ? 'Photos de l\'appareil' : 'Résultats des tests séquentiels'}
        </h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-2 print:gap-2">
          {photos.map((photo, index) => (
            <Card key={index} className="overflow-hidden print:border print:border-gray-200 print:shadow-none">
              <CardContent className="p-0">
                <div className="p-2 border-b border-gray-100 bg-gray-50 flex justify-between items-center print:p-1">
                  <span className="font-medium text-sm print:text-xs">{photo.label}</span>
                  {mode === 'sequential' && testResults[photo.label] && (
                    <Badge variant="outline" className={
                      testResults[photo.label].passed 
                        ? 'bg-green-50 text-green-700 border-green-200' 
                        : 'bg-red-50 text-red-700 border-red-200'
                    }>
                      {testResults[photo.label].passed ? 'Réussi' : 'Échec'}
                    </Badge>
                  )}
                </div>
                
                <div className="h-36 sm:h-40 overflow-hidden print:h-28">
                  <img 
                    src={photo.preview} 
                    alt={photo.label}
                    className="w-full h-full object-contain"
                  />
                </div>
                
                {mode === 'sequential' && testResults[photo.label] && (
                  <div className="p-2 border-t border-gray-100 text-xs print:p-1">
                    <p className="text-gray-600">
                      {testResults[photo.label].elementName} détecté avec une confiance de 
                      {' '}{Math.round(testResults[photo.label].confidence * 100)}%
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Actions du rapport - Non visibles à l'impression */}
      <div className="flex flex-wrap gap-3 mt-6 print:hidden">
        <Button 
          variant="outline"
          size="sm"
          onClick={handlePrintReport}
          className="flex items-center"
        >
          <Printer className="h-4 w-4 mr-2" />
          Imprimer le rapport
        </Button>
        
        <Button 
          variant="outline"
          size="sm"
          onClick={handleDownloadPdf}
          className="flex items-center"
        >
          <Download className="h-4 w-4 mr-2" />
          Télécharger en PDF
        </Button>
        
        <Button 
          variant="outline"
          size="sm"
          onClick={handleShareReport}
          className="flex items-center"
        >
          <Share2 className="h-4 w-4 mr-2" />
          Partager
        </Button>
      </div>

      {/* Pied de page pour impression */}
      <div className="hidden print:block print:mt-4 print:pt-4 print:border-t print:border-gray-200">
        <p className="text-xs text-gray-400 text-center">
          Rapport généré le {timestamp} • Trade-In Evaluation Platform
        </p>
      </div>
    </div>
  );
}