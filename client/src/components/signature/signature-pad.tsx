import { useRef, useState, useEffect } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Undo2, Download, Save, FileCheck, RefreshCw } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface SignaturePadProps {
  onSave?: (signature: string) => void;
  defaultSignature?: string;
  title?: string;
  description?: string;
  width?: number;
  height?: number;
  readOnly?: boolean;
  className?: string;
}

/**
 * Composant pour la signature électronique
 */
export function SignaturePad({
  onSave,
  defaultSignature,
  title = "Signature électronique",
  description = "Signez ci-dessous pour confirmer les informations fournies",
  width = 500,
  height = 200,
  readOnly = false,
  className = "",
}: SignaturePadProps) {
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [isEmpty, setIsEmpty] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Initialiser avec une signature par défaut si fournie
  useEffect(() => {
    if (defaultSignature && sigCanvas.current) {
      sigCanvas.current.fromDataURL(defaultSignature);
      setIsEmpty(false);
    }
  }, [defaultSignature]);

  // Mettre à jour l'état vide/non vide après chaque trait
  const handleEnd = () => {
    if (sigCanvas.current) {
      setIsEmpty(sigCanvas.current.isEmpty());
    }
  };

  // Effacer la signature
  const clearSignature = () => {
    if (sigCanvas.current) {
      sigCanvas.current.clear();
      setIsEmpty(true);
    }
  };

  // Télécharger la signature
  const downloadSignature = () => {
    if (sigCanvas.current && !isEmpty) {
      const dataURL = sigCanvas.current.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = dataURL;
      link.download = "signature.png";
      link.click();
    } else {
      toast({
        title: "Signature vide",
        description: "Veuillez signer avant de télécharger",
        variant: "destructive",
      });
    }
  };

  // Sauvegarder la signature
  const saveSignature = () => {
    if (sigCanvas.current && !isEmpty && onSave) {
      setIsSaving(true);
      try {
        const dataURL = sigCanvas.current.toDataURL("image/png");
        onSave(dataURL);
        toast({
          title: "Signature sauvegardée",
          description: "Votre signature a été enregistrée avec succès",
        });
      } catch (error) {
        toast({
          title: "Erreur",
          description: "Une erreur est survenue lors de la sauvegarde de la signature",
          variant: "destructive",
        });
      } finally {
        setIsSaving(false);
      }
    } else if (isEmpty) {
      toast({
        title: "Signature vide",
        description: "Veuillez signer avant de sauvegarder",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="border rounded-md overflow-hidden">
          {/* Enveloppe conditionnelle autour du SignatureCanvas pour gérer le mode lecture seule */}
          <div style={{ position: 'relative' }}>
            <SignatureCanvas
              ref={sigCanvas}
              penColor="black"
              canvasProps={{
                width: width,
                height: height,
                className: "signature-canvas bg-white",
                style: { width: "100%", height: "100%" },
              }}
              onEnd={handleEnd}
              backgroundColor="white"
            />
            {/* Overlay transparent pour empêcher l'édition en mode lecture seule */}
            {readOnly && (
              <div 
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  cursor: 'not-allowed'
                }}
              />
            )}
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex justify-between">
        {!readOnly && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={clearSignature} disabled={isEmpty}>
              <Undo2 className="mr-2 h-4 w-4" />
              Effacer
            </Button>
            <Button variant="outline" onClick={downloadSignature} disabled={isEmpty}>
              <Download className="mr-2 h-4 w-4" />
              Télécharger
            </Button>
          </div>
        )}
        {onSave && !readOnly && (
          <Button onClick={saveSignature} disabled={isEmpty || isSaving}>
            {isSaving ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Sauvegarde...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Sauvegarder
              </>
            )}
          </Button>
        )}
        {readOnly && (
          <div className="flex items-center text-green-600">
            <FileCheck className="mr-2 h-4 w-4" />
            <span>Document signé</span>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}