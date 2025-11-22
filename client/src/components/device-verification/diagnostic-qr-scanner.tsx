import { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  QrCode, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Camera,
  Smartphone,
  Calendar,
  BarChart3,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface DiagnosticTest {
  name: string;
  status: 'pass' | 'fail' | 'skip';
  details?: string;
}

interface DiagnosticSummary {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  rate: number;
}

interface DiagnosticData {
  app: string;
  device: string;
  os: string;
  date: string;
  summary: DiagnosticSummary;
  tests: DiagnosticTest[];
}

// Compact format from iOS app
interface CompactDiagnosticData {
  d: string; // device
  t: number; // total tests
  p: number; // passed
  f: number; // failed
  s: number; // skipped
  r: number; // success rate
  ts: number; // timestamp
  l: string[]; // test list format: "TestName:status"
}

interface DiagnosticQRScannerProps {
  onScanComplete?: (data: DiagnosticData) => void;
}

export function DiagnosticQRScanner({ onScanComplete }: DiagnosticQRScannerProps) {
  // ============ ALL HOOKS AT THE TOP ============
  const [isScanning, setIsScanning] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [diagnosticData, setDiagnosticData] = useState<DiagnosticData | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    pass: true,
    fail: true,
    skip: false
  });
  
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerDivRef = useRef<HTMLDivElement>(null);
  const isInitializingRef = useRef(false);
  const isProcessingRef = useRef(false);

  // ============ CONVERSION FUNCTION ============
  const convertCompactFormat = (compact: CompactDiagnosticData): DiagnosticData => {
    // Parse test list: "TestName:status" format (p=pass, f=fail, s=skip)
    const statusMap: Record<string, 'pass' | 'fail' | 'skip'> = {
      'p': 'pass',
      'f': 'fail',
      's': 'skip'
    };

    const tests = compact.l.map((testStr) => {
      const [name, statusChar] = testStr.split(':');
      const status = statusMap[statusChar] || 'skip';
      return {
        name: name || 'Unknown Test',
        status,
        details: undefined
      };
    });

    return {
      app: 'iOS Device Diagnostics',
      device: compact.d,
      os: 'iOS',
      date: new Date(compact.ts * 1000).toLocaleString('fr-FR'),
      summary: {
        total: compact.t,
        passed: compact.p,
        failed: compact.f,
        skipped: compact.s,
        rate: compact.r
      },
      tests
    };
  };

  // ============ HANDLER DEFINED EARLY ============
  const handleQRCodeScanned = useCallback(async (decodedText: string) => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;

    try {
      console.log('[QR Scanner] ✅ QR Code détecté! Taille du contenu:', decodedText.length, 'caractères');

      // Stop scanner safely
      if (scannerRef.current) {
        try {
          await scannerRef.current.stop();
          scannerRef.current = null;
        } catch (e) {
          console.log('[QR Scanner] Note: Scanner already stopped -', (e as any)?.message);
          scannerRef.current = null;
        }
      }

      console.log('[QR Scanner] Parsing JSON...');
      let parsedData: any;
      
      try {
        parsedData = JSON.parse(decodedText);
      } catch (parseError) {
        console.error('[QR Scanner] ❌ JSON invalide:', parseError);
        throw new Error(`JSON invalide: ${(parseError as Error).message}`);
      }

      console.log('[QR Scanner] Données brutes:', JSON.stringify(parsedData, null, 2));

      // Check if it's compact format (from iOS app) or full format
      let diagnosticData: DiagnosticData;
      
      if (parsedData.d && parsedData.t !== undefined && parsedData.l) {
        console.log('[QR Scanner] Format compact détecté (iOS app)');
        diagnosticData = convertCompactFormat(parsedData as CompactDiagnosticData);
      } else if (parsedData.app && parsedData.device && parsedData.summary && parsedData.tests) {
        console.log('[QR Scanner] Format complet détecté');
        diagnosticData = parsedData as DiagnosticData;
      } else {
        throw new Error('Format QR non reconnu - doit contenir soit (d, t, l...) soit (app, device, summary, tests)');
      }

      console.log('[QR Scanner] ✅ QR code valide! Tests:', diagnosticData.summary.total);
      setDiagnosticData(diagnosticData);
      setIsScanning(false);
      isProcessingRef.current = false;
      
      // Call parent callback after state updates are queued
      if (onScanComplete) {
        console.log('[QR Scanner] Callback onScanComplete appelé...');
        onScanComplete(diagnosticData);
      }
    } catch (error: any) {
      console.error('[QR Scanner] ❌ Erreur:', error.message);
      setScanError(`Erreur QR: ${error.message || 'Format non reconnu'}`);
      setIsScanning(false);
      isProcessingRef.current = false;
    }
  }, [onScanComplete]);

  // ============ CLEANUP ============
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, []);

  // ============ SCANNER INITIALIZATION ============
  useEffect(() => {
    if (!isScanning) return;
    if (isInitializingRef.current) {
      console.log('[QR Scanner] Already initializing, skipping...');
      return;
    }

    const initScanner = async () => {
      try {
        isInitializingRef.current = true;
        setIsInitializing(true);
        setScanError(null);

        await new Promise(resolve => setTimeout(resolve, 100));

        if (!scannerDivRef.current) {
          throw new Error('Scanner element not found');
        }

        if (scannerRef.current) {
          console.log('[QR Scanner] Stopping existing scanner...');
          try {
            await scannerRef.current.stop();
          } catch (e) {
            console.log('[QR Scanner] Error stopping existing scanner:', e);
          }
          scannerRef.current = null;
        }

        const html5QrCode = new Html5Qrcode('qr-reader');
        scannerRef.current = html5QrCode;

        console.log('[QR Scanner] Starting camera...');
        
        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 30,
            qrbox: { width: 350, height: 350 },
            aspectRatio: 1.0
          },
          (decodedText) => {
            console.log('[QR Scanner] QR Code detected:', decodedText.substring(0, 100) + '...');
            handleQRCodeScanned(decodedText);
          },
          (errorMessage) => {
            // Ignore scanning errors (normal when no QR in view)
          }
        );
        
        console.log('[QR Scanner] Camera started successfully');

        setIsInitializing(false);
        isInitializingRef.current = false;
      } catch (error: any) {
        console.error('Error starting scanner:', error);
        let errorMessage = 'Impossible de démarrer la caméra.';
        
        if (error?.name === 'NotAllowedError') {
          errorMessage = 'Accès à la caméra refusé. Veuillez autoriser l\'accès dans les paramètres de votre navigateur.';
        } else if (error?.name === 'NotFoundError') {
          errorMessage = 'Aucune caméra détectée sur cet appareil.';
        } else if (error?.name === 'NotReadableError') {
          errorMessage = 'La caméra est déjà utilisée par une autre application.';
        } else if (error?.message) {
          errorMessage = `Erreur: ${error.message}`;
        }
        
        setScanError(errorMessage);
        setIsScanning(false);
        setIsInitializing(false);
        isInitializingRef.current = false;
      }
    };

    initScanner();

    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(console.error);
        scannerRef.current = null;
      }
      isInitializingRef.current = false;
    };
  }, [isScanning, handleQRCodeScanned]);

  // ============ HELPER FUNCTIONS ============
  const startScanning = () => {
    setScanError(null);
    setIsScanning(true);
  };

  const stopScanning = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
      } catch (error) {
        console.error('Error stopping scanner:', error);
      }
    }
    setIsScanning(false);
  };

  const toggleGroup = (status: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [status]: !prev[status]
    }));
  };

  const getTestsByStatus = (status: 'pass' | 'fail' | 'skip') => {
    return diagnosticData?.tests.filter(test => test.status === status) || [];
  };

  const getStatusIcon = (status: 'pass' | 'fail' | 'skip') => {
    switch (status) {
      case 'pass':
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'fail':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'skip':
        return <AlertCircle className="h-5 w-5 text-orange-600" />;
    }
  };

  const getStatusBadge = (status: 'pass' | 'fail' | 'skip') => {
    switch (status) {
      case 'pass':
        return <Badge variant="default" className="bg-green-600">Réussi</Badge>;
      case 'fail':
        return <Badge variant="destructive">Échoué</Badge>;
      case 'skip':
        return <Badge variant="secondary" className="bg-orange-600 text-white">Ignoré</Badge>;
    }
  };

  // ============ CONDITIONAL RENDER AFTER ALL HOOKS ============
  if (diagnosticData) {
    const passedTests = getTestsByStatus('pass');
    const failedTests = getTestsByStatus('fail');
    const skippedTests = getTestsByStatus('skip');

    return (
      <div className="space-y-6">
        {/* Header */}
        <Card className="border-primary">
          <CardHeader className="bg-gradient-to-r from-primary/10 to-primary/5">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <CardTitle className="text-2xl mb-2">Rapport de Diagnostic</CardTitle>
                <CardDescription className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4" />
                    <span className="font-medium">{diagnosticData.device}</span>
                    <span className="text-muted-foreground">•</span>
                    <span>{diagnosticData.os}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    <span>{new Date(diagnosticData.date).toLocaleString('fr-FR')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <BarChart3 className="h-3 w-3" />
                    <span>Application: {diagnosticData.app}</span>
                  </div>
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDiagnosticData(null);
                  setScanError(null);
                }}
                data-testid="button-scan-another"
              >
                <QrCode className="h-4 w-4 mr-2" />
                Scanner un autre QR
              </Button>
            </div>
          </CardHeader>
        </Card>

        {/* Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Résumé des Tests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-3xl font-bold text-primary">{diagnosticData.summary.total}</div>
                <div className="text-sm text-muted-foreground">Total</div>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-3xl font-bold text-green-600">{diagnosticData.summary.passed}</div>
                <div className="text-sm text-green-700">Réussis</div>
              </div>
              <div className="text-center p-4 bg-red-50 rounded-lg">
                <div className="text-3xl font-bold text-red-600">{diagnosticData.summary.failed}</div>
                <div className="text-sm text-red-700">Échoués</div>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <div className="text-3xl font-bold text-orange-600">{diagnosticData.summary.skipped}</div>
                <div className="text-sm text-orange-700">Ignorés</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">Taux de réussite</span>
                <span className="font-bold text-primary">{diagnosticData.summary.rate}%</span>
              </div>
              <Progress value={diagnosticData.summary.rate} className="h-3" />
            </div>

            {diagnosticData.summary.failed > 0 && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {diagnosticData.summary.failed} test(s) ont échoué. Cela peut affecter le prix de reprise.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Tests groupés par statut */}
        <Card>
          <CardHeader>
            <CardTitle>Détails des Tests</CardTitle>
            <CardDescription>
              Cliquez sur chaque catégorie pour voir les détails
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Tests réussis */}
            {passedTests.length > 0 && (
              <Collapsible
                open={expandedGroups.pass}
                onOpenChange={() => toggleGroup('pass')}
              >
                <Card className="border-green-200 bg-green-50/50">
                  <CollapsibleTrigger className="w-full" data-testid="toggle-passed-tests">
                    <CardHeader className="cursor-pointer hover:bg-green-100/50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className="h-6 w-6 text-green-600" />
                          <div className="text-left">
                            <CardTitle className="text-lg text-green-800">
                              Tests Réussis
                            </CardTitle>
                            <CardDescription className="text-green-700">
                              {passedTests.length} test(s) passé(s) avec succès
                            </CardDescription>
                          </div>
                        </div>
                        {expandedGroups.pass ? (
                          <ChevronUp className="h-5 w-5 text-green-600" />
                        ) : (
                          <ChevronDown className="h-5 w-5 text-green-600" />
                        )}
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0">
                      <div className="space-y-2">
                        {passedTests.map((test, index) => (
                          <div
                            key={`pass-${index}`}
                            className="flex items-start gap-3 p-3 bg-white rounded-lg border border-green-200"
                            data-testid={`test-passed-${index}`}
                          >
                            <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm">{test.name}</div>
                              {test.details && (
                                <div className="text-sm text-muted-foreground mt-1">
                                  {test.details}
                                </div>
                              )}
                            </div>
                            {getStatusBadge('pass')}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )}

            {/* Tests échoués */}
            {failedTests.length > 0 && (
              <Collapsible
                open={expandedGroups.fail}
                onOpenChange={() => toggleGroup('fail')}
              >
                <Card className="border-red-200 bg-red-50/50">
                  <CollapsibleTrigger className="w-full" data-testid="toggle-failed-tests">
                    <CardHeader className="cursor-pointer hover:bg-red-100/50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <XCircle className="h-6 w-6 text-red-600" />
                          <div className="text-left">
                            <CardTitle className="text-lg text-red-800">
                              Tests Échoués
                            </CardTitle>
                            <CardDescription className="text-red-700">
                              {failedTests.length} test(s) ont échoué
                            </CardDescription>
                          </div>
                        </div>
                        {expandedGroups.fail ? (
                          <ChevronUp className="h-5 w-5 text-red-600" />
                        ) : (
                          <ChevronDown className="h-5 w-5 text-red-600" />
                        )}
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0">
                      <div className="space-y-2">
                        {failedTests.map((test, index) => (
                          <div
                            key={`fail-${index}`}
                            className="flex items-start gap-3 p-3 bg-white rounded-lg border border-red-200"
                            data-testid={`test-failed-${index}`}
                          >
                            <XCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm">{test.name}</div>
                              {test.details && (
                                <div className="text-sm text-red-600 mt-1">
                                  {test.details}
                                </div>
                              )}
                            </div>
                            {getStatusBadge('fail')}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )}

            {/* Tests ignorés */}
            {skippedTests.length > 0 && (
              <Collapsible
                open={expandedGroups.skip}
                onOpenChange={() => toggleGroup('skip')}
              >
                <Card className="border-orange-200 bg-orange-50/50">
                  <CollapsibleTrigger className="w-full" data-testid="toggle-skipped-tests">
                    <CardHeader className="cursor-pointer hover:bg-orange-100/50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <AlertCircle className="h-6 w-6 text-orange-600" />
                          <div className="text-left">
                            <CardTitle className="text-lg text-orange-800">
                              Tests Ignorés
                            </CardTitle>
                            <CardDescription className="text-orange-700">
                              {skippedTests.length} test(s) ignoré(s)
                            </CardDescription>
                          </div>
                        </div>
                        {expandedGroups.skip ? (
                          <ChevronUp className="h-5 w-5 text-orange-600" />
                        ) : (
                          <ChevronDown className="h-5 w-5 text-orange-600" />
                        )}
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0">
                      <div className="space-y-2">
                        {skippedTests.map((test, index) => (
                          <div
                            key={`skip-${index}`}
                            className="flex items-start gap-3 p-3 bg-white rounded-lg border border-orange-200"
                            data-testid={`test-skipped-${index}`}
                          >
                            <AlertCircle className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm">{test.name}</div>
                              {test.details && (
                                <div className="text-sm text-muted-foreground mt-1">
                                  {test.details}
                                </div>
                              )}
                            </div>
                            {getStatusBadge('skip')}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-6 w-6" />
            Scanner le QR Code de Diagnostic
          </CardTitle>
          <CardDescription>
            Scannez le QR code généré par l'application native de diagnostic pour importer automatiquement les résultats des tests
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {scanError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{scanError}</AlertDescription>
            </Alert>
          )}

          {!isScanning && (
            <Button
              onClick={startScanning}
              size="lg"
              className="w-full"
              data-testid="button-start-scan"
            >
              <Camera className="h-5 w-5 mr-2" />
              Démarrer le scan
            </Button>
          )}

          {isScanning && (
            <div className="space-y-4">
              {isInitializing && (
                <div className="flex items-center justify-center p-4 bg-muted rounded-lg">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mr-3"></div>
                  <span className="text-sm text-muted-foreground">Initialisation de la caméra...</span>
                </div>
              )}
              <div
                id="qr-reader"
                ref={scannerDivRef}
                className="rounded-lg overflow-hidden border-2 border-primary mx-auto"
                style={{ width: '400px', height: '400px' }}
              />
              <Button
                onClick={stopScanning}
                variant="outline"
                className="w-full"
                data-testid="button-stop-scan"
              >
                Annuler le scan
              </Button>
            </div>
          )}

          <div className="bg-muted p-4 rounded-lg space-y-2">
            <h4 className="font-medium text-sm">Instructions :</h4>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Lancez l'application native de diagnostic sur le téléphone</li>
              <li>Complétez tous les tests de diagnostic</li>
              <li>Générez le QR code de résultats</li>
              <li>Cliquez sur "Démarrer le scan" ci-dessus</li>
              <li>Positionnez le QR code devant la caméra</li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
