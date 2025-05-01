import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FileText, Download, ArrowRight, CheckCircle, FileCheck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { downloadTradeInDocument } from '@/lib/pdf';
import { Link } from 'wouter';
import { SignaturePad } from '@/components/signature/signature-pad';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface DocumentGenerationProps {
  tradeInId: number;
  deviceModel: string;
  evaluationValue: number;
}

export default function DocumentGeneration({
  tradeInId,
  deviceModel,
  evaluationValue
}: DocumentGenerationProps) {
  const { toast } = useToast();
  const [signature, setSignature] = useState<string | null>(null);
  const [isDocumentSigned, setIsDocumentSigned] = useState(false);
  
  // Mutation pour sauvegarder la signature
  const saveSignatureMutation = useMutation({
    mutationFn: async (signatureData: string) => {
      const response = await apiRequest('PATCH', `/api/trade-ins/${tradeInId}`, {
        signature: signatureData,
        status: 'signed'
      });
      return response.json();
    },
    onSuccess: () => {
      setIsDocumentSigned(true);
      toast({
        title: "Document signé",
        description: "Votre signature a été enregistrée avec succès.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur de signature",
        description: error.message || "Une erreur est survenue lors de l'enregistrement de la signature.",
        variant: "destructive",
      });
    }
  });
  
  const handleSignatureSave = (signatureData: string) => {
    setSignature(signatureData);
    saveSignatureMutation.mutate(signatureData);
  };
  
  const handleDownload = async () => {
    try {
      await downloadTradeInDocument(tradeInId);
      toast({
        title: "Téléchargement lancé",
        description: "Votre document de reprise est en cours de téléchargement.",
      });
    } catch (error) {
      console.error("Error downloading document:", error);
      toast({
        title: "Échec du téléchargement",
        description: "Une erreur est survenue lors du téléchargement de votre document. Veuillez réessayer.",
        variant: "destructive",
      });
    }
  };

  return (
    <div>
      <h3 className="text-lg leading-6 font-medium text-gray-900">Trade-In Documentation</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Votre offre de reprise a été acceptée. Voici votre documentation officielle.</p>
      </div>
      
      <div className="mt-5">
        <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
          <div className="text-center">
            <FileText className="mx-auto h-16 w-16 text-primary-600" />
            <h4 className="mt-2 text-xl font-bold text-gray-900">Document de Reprise</h4>
            <p className="mt-1 text-sm text-gray-500">ID de reprise: TI-{String(tradeInId).padStart(6, '0')}</p>
            <p className="mt-1 text-sm text-gray-500">{deviceModel} - ${evaluationValue.toFixed(2)}</p>
            
            <div className="mt-6 inline-flex shadow-sm rounded-md">
              <Button onClick={handleDownload} className="inline-flex items-center">
                <Download className="mr-2 h-4 w-4" />
                Télécharger le PDF
              </Button>
            </div>
          </div>
          
          {/* Zone de signature électronique */}
          <div className="mt-8 border-t border-gray-200 pt-6">
            <h5 className="text-sm font-medium text-gray-900 mb-4">Signature du document:</h5>
            
            {isDocumentSigned ? (
              <div className="flex items-center justify-center bg-green-50 p-4 rounded-md border border-green-200 mb-6">
                <FileCheck className="h-6 w-6 text-green-500 mr-2" />
                <span className="text-green-700 font-medium">Document signé avec succès</span>
              </div>
            ) : (
              <div className="mb-6">
                <SignaturePad
                  title="Signature électronique"
                  description="En signant ci-dessous, vous confirmez que les informations fournies sont exactes et que vous acceptez les conditions de reprise."
                  onSave={handleSignatureSave}
                  width={500}
                  height={200}
                />
              </div>
            )}
          </div>
          
          <div className="mt-8 border-t border-gray-200 pt-6">
            <h5 className="text-sm font-medium text-gray-900">Prochaines étapes:</h5>
            <ul className="mt-2 text-sm text-gray-600 space-y-2">
              <li className="flex items-start">
                <span className="text-primary-600 font-bold mr-2">1.</span>
                <span>Apportez votre appareil et ce document signé à votre point de reprise le plus proche</span>
              </li>
              <li className="flex items-start">
                <span className="text-primary-600 font-bold mr-2">2.</span>
                <span>Notre technicien vérifiera que l'état de l'appareil correspond à votre évaluation</span>
              </li>
              <li className="flex items-start">
                <span className="text-primary-600 font-bold mr-2">3.</span>
                <span>Une fois vérifié, vous recevrez la valeur de reprise via votre mode de paiement préféré</span>
              </li>
            </ul>
          </div>
        </div>
        
        <div className="mt-6 text-right">
          <Link href="/">
            <Button className="inline-flex items-center">
              Retour à l'accueil
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
