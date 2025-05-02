import { useState, useRef } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, CheckCircle, AlertCircle, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { apiRequest } from "@/lib/queryClient";

type AnalysisResult = {
  partType: string;
  score: number;
  grade: string;
  details: string;
  microScratches: number;
  normalScratches: number;
  hasDirt: boolean;
  isCracked: boolean;
  hasProtector?: boolean;
  isScreenOn?: boolean;
  defects: string[];
};

export default function TestOpenAIPage() {
  const [file, setFile] = useState<File | null>(null);
  const [partType, setPartType] = useState<string>("screen");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      
      // Créer une prévisualisation
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(selectedFile);
      
      // Réinitialiser les états
      setResult(null);
      setError(null);
    }
  };

  const handlePartTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPartType(e.target.value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Veuillez sélectionner une image à analyser");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Créer un FormData pour l'envoi de fichier
      const formData = new FormData();
      formData.append("image", file);
      formData.append("partType", partType);

      // Envoi de la requête
      const response = await fetch("/api/analyze-image", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Erreur: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      console.error("Erreur lors de l'analyse:", err);
      setError(err instanceof Error ? err.message : "Une erreur s'est produite");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setImagePreview(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const getGradeColor = (grade: string) => {
    const gradeColors: Record<string, string> = {
      "A+": "bg-emerald-500",
      "A": "bg-green-500",
      "B+": "bg-lime-500",
      "B": "bg-yellow-500",
      "C+": "bg-amber-500",
      "C": "bg-orange-500",
      "D": "bg-red-500",
      "E": "bg-red-700",
    };

    return gradeColors[grade] || "bg-gray-500";
  };

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <h1 className="text-2xl font-bold mb-6 text-center">Test du modèle OpenAI</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Section Upload */}
        <Card>
          <CardHeader>
            <CardTitle>Téléverser une image</CardTitle>
            <CardDescription>
              Sélectionnez une image à analyser avec le modèle OpenAI
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium" htmlFor="part-type">
                  Type de partie:
                </label>
                <select
                  id="part-type"
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                  value={partType}
                  onChange={handlePartTypeChange}
                >
                  <option value="screen">Écran</option>
                  <option value="back">Dos</option>
                  <option value="sideRight">Côté droit</option>
                  <option value="sideLeft">Côté gauche</option>
                  <option value="bottom">Bas</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium" htmlFor="file-upload">
                  Image:
                </label>
                <div className="flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-6 cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}>
                  <input
                    id="file-upload"
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileChange}
                  />
                  {imagePreview ? (
                    <div className="w-full">
                      <img
                        src={imagePreview}
                        alt="Aperçu"
                        className="max-h-48 mx-auto object-contain rounded"
                      />
                      <p className="text-sm text-center mt-2">{file?.name}</p>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Upload className="h-12 w-12 mx-auto text-gray-400" />
                      <p className="mt-2 text-sm text-gray-500">
                        Cliquez pour sélectionner une image
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex space-x-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={!file || isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analyse en cours...
                    </>
                  ) : (
                    "Analyser l'image"
                  )}
                </Button>
                {file && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleReset}
                    disabled={isLoading}
                    className="flex-shrink-0"
                  >
                    Réinitialiser
                  </Button>
                )}
              </div>

              {error && (
                <div className="p-3 rounded bg-red-50 text-red-600 flex items-start">
                  <AlertCircle className="h-5 w-5 mr-2 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Section Résultats */}
        <Card>
          <CardHeader>
            <CardTitle>Résultats de l'analyse</CardTitle>
            <CardDescription>
              Détails de l'analyse du modèle OpenAI
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                <p className="mt-2">Analyse en cours...</p>
                <Progress className="mt-4" value={50} />
              </div>
            ) : result ? (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-sm font-medium text-gray-500">Score</span>
                    <div className="text-3xl font-bold">{result.score}/100</div>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Grade</span>
                    <div className="flex items-center">
                      <Badge className={`text-2xl px-3 py-1 ${getGradeColor(result.grade)} text-white`}>
                        {result.grade}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-2">Détails de l'analyse</h3>
                  <p className="text-gray-700">{result.details}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-gray-50 rounded">
                    <div className="text-sm text-gray-500">Micro-rayures</div>
                    <div className="font-semibold">{result.microScratches}</div>
                  </div>
                  <div className="p-3 bg-gray-50 rounded">
                    <div className="text-sm text-gray-500">Rayures normales</div>
                    <div className="font-semibold">{result.normalScratches}</div>
                  </div>
                  <div className="p-3 bg-gray-50 rounded">
                    <div className="text-sm text-gray-500">Saleté</div>
                    <div className="font-semibold flex items-center">
                      {result.hasDirt ? (
                        <><AlertCircle className="h-4 w-4 mr-1 text-amber-500" /> Oui</>
                      ) : (
                        <><CheckCircle className="h-4 w-4 mr-1 text-green-500" /> Non</>
                      )}
                    </div>
                  </div>
                  <div className="p-3 bg-gray-50 rounded">
                    <div className="text-sm text-gray-500">Fissures</div>
                    <div className="font-semibold flex items-center">
                      {result.isCracked ? (
                        <><AlertCircle className="h-4 w-4 mr-1 text-red-500" /> Oui</>
                      ) : (
                        <><CheckCircle className="h-4 w-4 mr-1 text-green-500" /> Non</>
                      )}
                    </div>
                  </div>
                </div>

                {result.defects && result.defects.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2">Défauts détectés</h3>
                    <ul className="list-disc pl-5 space-y-1">
                      {result.defects.map((defect, index) => (
                        <li key={index} className="text-gray-700">{defect}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Propriétés spécifiques selon le type */}
                {result.partType === "screen" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-gray-50 rounded">
                      <div className="text-sm text-gray-500">Film protecteur</div>
                      <div className="font-semibold flex items-center">
                        {result.hasProtector ? (
                          <><CheckCircle className="h-4 w-4 mr-1 text-green-500" /> Oui</>
                        ) : (
                          <><AlertCircle className="h-4 w-4 mr-1 text-gray-500" /> Non</>
                        )}
                      </div>
                    </div>
                    <div className="p-3 bg-gray-50 rounded">
                      <div className="text-sm text-gray-500">Écran allumé</div>
                      <div className="font-semibold flex items-center">
                        {result.isScreenOn ? (
                          <><AlertCircle className="h-4 w-4 mr-1 text-amber-500" /> Oui</>
                        ) : (
                          <><CheckCircle className="h-4 w-4 mr-1 text-green-500" /> Non</>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                <p>Téléversez une image pour obtenir une analyse</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}