import { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { QrCode, RefreshCw } from 'lucide-react';

export function DiagnosticQRGenerator() {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const generateTestData = () => {
    return {
      app: "Diagnostic App v1.0",
      device: "iPhone 14 Pro",
      os: "iOS 17.2",
      date: new Date().toISOString(),
      summary: {
        total: 12,
        passed: 10,
        failed: 1,
        skipped: 1,
        rate: 83
      },
      tests: [
        { name: "Écran tactile", status: "pass", details: "Réponse normale sur toute la surface" },
        { name: "Face ID", status: "pass", details: "Reconnaissance fonctionnelle" },
        { name: "Caméra arrière", status: "pass", details: "Toutes les lentilles opérationnelles" },
        { name: "Caméra frontale", status: "pass", details: "Qualité d'image normale" },
        { name: "Haut-parleurs", status: "pass", details: "Audio clair sans distorsion" },
        { name: "Microphone", status: "pass", details: "Enregistrement fonctionnel" },
        { name: "Wi-Fi", status: "pass", details: "Connexion stable" },
        { name: "Bluetooth", status: "pass", details: "Appairage réussi" },
        { name: "GPS", status: "pass", details: "Localisation précise" },
        { name: "Batterie", status: "fail", details: "Capacité réduite à 78%" },
        { name: "Vibration", status: "pass", details: "Moteur haptique fonctionnel" },
        { name: "Port Lightning", status: "skip", details: "Non testé" }
      ]
    };
  };

  const generateQRCode = async () => {
    const testData = generateTestData();
    const dataString = JSON.stringify(testData);

    if (canvasRef.current) {
      try {
        await QRCode.toCanvas(canvasRef.current, dataString, {
          width: 300,
          margin: 2,
          color: {
            dark: '#000000',
            light: '#ffffff',
          },
        });

        const url = canvasRef.current.toDataURL();
        setQrCodeUrl(url);
      } catch (error) {
        console.error('Erreur lors de la génération du QR code:', error);
      }
    }
  };

  useEffect(() => {
    generateQRCode();
  }, []);

  return (
    <Card className="border-orange-200 bg-orange-50/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-orange-800">
          <QrCode className="h-6 w-6" />
          QR Code de Test
        </CardTitle>
        <CardDescription>
          Scannez ce QR code de démonstration pour tester le scanner
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-center p-4 bg-white rounded-lg border-2 border-orange-300">
          <canvas ref={canvasRef} />
        </div>
        
        <Button
          onClick={generateQRCode}
          variant="outline"
          className="w-full"
          data-testid="button-regenerate-qr"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Générer un nouveau QR code
        </Button>

        <div className="bg-orange-100 p-3 rounded-lg text-sm text-orange-900">
          <p className="font-medium mb-1">Pour tester :</p>
          <ol className="list-decimal list-inside space-y-1 text-xs">
            <li>Ouvrez le scanner ci-dessus</li>
            <li>Scannez ce QR code depuis un autre écran ou imprimez-le</li>
            <li>Les résultats de diagnostic devraient s'afficher</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
