import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle2, XCircle, SkipForward, Upload, AlertCircle } from 'lucide-react';

interface DiagnosticReport {
  device: string;
  date: string;
  timestamp: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    successRate: number;
  };
  tests: Array<{
    name: string;
    status: 'pass' | 'fail' | 'skip';
    icon: string;
  }>;
}

export function QRDecoderTest() {
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      setError(null);
    }
  };

  const handleDecode = async () => {
    if (!uploadedFile) {
      setError('Veuillez sélectionner une image QR');
      return;
    }

    setLoading(true);
    try {
      // Create FormData to upload file
      const formData = new FormData();
      formData.append('file', uploadedFile);

      // Upload file first
      const uploadRes = await fetch('/api/upload-temp', {
        method: 'POST',
        body: formData
      });

      if (!uploadRes.ok) {
        throw new Error('Failed to upload image');
      }

      const { path } = await uploadRes.json();

      // Decode QR from the uploaded image
      const decodeRes = await fetch('/api/qr-decode-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imagePath: path })
      });

      const data = await decodeRes.json();

      if (!data.ok) {
        throw new Error(data.error);
      }

      setReport(data.report);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (report) {
    return (
      <div className="space-y-6 p-6 max-w-4xl mx-auto">
        <Card className="border-blue-200">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-blue-100">
            <CardTitle className="text-2xl">📱 Rapport de Diagnostic</CardTitle>
            <CardDescription className="space-y-2 mt-2">
              <div className="font-semibold text-base">{report.device}</div>
              <div>{report.date}</div>
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <Button onClick={() => { setReport(null); setUploadedFile(null); }} className="mb-4">
              ← Retour
            </Button>
          </CardContent>
        </Card>

        {/* Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Résumé</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="text-center p-3 bg-muted rounded">
                <div className="text-2xl font-bold">{report.summary.total}</div>
                <div className="text-sm text-muted-foreground">Total</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded">
                <div className="text-2xl font-bold text-green-600">{report.summary.passed}</div>
                <div className="text-sm text-green-700">Réussis ✅</div>
              </div>
              <div className="text-center p-3 bg-red-50 rounded">
                <div className="text-2xl font-bold text-red-600">{report.summary.failed}</div>
                <div className="text-sm text-red-700">Échoués ❌</div>
              </div>
              <div className="text-center p-3 bg-orange-50 rounded">
                <div className="text-2xl font-bold text-orange-600">{report.summary.skipped}</div>
                <div className="text-sm text-orange-700">Sautés ⏭️</div>
              </div>
              <div className="text-center p-3 bg-blue-50 rounded">
                <div className="text-2xl font-bold text-blue-600">{report.summary.successRate}%</div>
                <div className="text-sm text-blue-700">Taux réussite</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tests */}
        <Card>
          <CardHeader>
            <CardTitle>Détail des Tests ({report.tests.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {report.tests.map((test, idx) => (
                <div key={idx} className="flex items-center gap-3 p-3 bg-muted rounded">
                  <span className="text-xl">{test.icon}</span>
                  <span className="flex-1">{test.name}</span>
                  <span className={`text-xs px-2 py-1 rounded ${
                    test.status === 'pass' ? 'bg-green-100 text-green-700' :
                    test.status === 'fail' ? 'bg-red-100 text-red-700' :
                    'bg-orange-100 text-orange-700'
                  }`}>
                    {test.status}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-6 w-6" />
            Décodeur QR Diagnostic
          </CardTitle>
          <CardDescription>
            Uploadez une image contenant un QR code généré par l'application iOS Device Diagnostics
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="border-2 border-dashed rounded-lg p-6 text-center">
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
              id="qr-file"
            />
            <label htmlFor="qr-file" className="cursor-pointer">
              <div className="text-muted-foreground">
                {uploadedFile ? (
                  <div>
                    <div className="text-green-600 font-semibold">{uploadedFile.name}</div>
                    <div className="text-sm mt-1">Cliquez pour changer l'image</div>
                  </div>
                ) : (
                  <div>
                    <div className="text-lg font-semibold mb-2">📷 Sélectionnez une image</div>
                    <div className="text-sm">Cliquez ou glissez-déposez votre QR code</div>
                  </div>
                )}
              </div>
            </label>
          </div>

          <Button
            onClick={handleDecode}
            disabled={!uploadedFile || loading}
            size="lg"
            className="w-full"
          >
            {loading ? 'Décodage en cours...' : 'Décoder le QR Code'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
