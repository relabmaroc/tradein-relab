import { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { apiRequest } from '@/lib/queryClient';

type AnalysisResult = {
  material: string;
  material_justification: string;
  overall_grade: string;
  grade_justification: string;
  [key: string]: any;
};

export default function MaterialTestPage() {
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [partType, setPartType] = useState<string>('bottom');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (file) {
      setImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setResult(null);
      setError(null);
    }
  };

  const analyzeImage = async () => {
    if (!image) {
      setError("Veuillez sélectionner une image à analyser");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('image', image);
      formData.append('partType', partType);

      // Using our standard API for now
      const response = await apiRequest('POST', '/api/gemini-analyze', formData);
      const data = await response.json();

      if (data.success && data.result) {
        setResult(data.result);
      } else {
        setError(data.error || 'Une erreur est survenue lors de l\'analyse');
      }
    } catch (err) {
      console.error('Error analyzing image:', err);
      setError('Une erreur est survenue lors de l\'analyse');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <h1 className="text-3xl font-bold mb-8 text-center">Test d'identification des matériaux</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Image à analyser</h2>
          
          <div className="mb-4">
            <Label htmlFor="part-type">Type de partie</Label>
            <Select 
              value={partType} 
              onValueChange={setPartType}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez une partie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bottom">Bas</SelectItem>
                <SelectItem value="top">Haut</SelectItem>
                <SelectItem value="left">Gauche</SelectItem>
                <SelectItem value="right">Droite</SelectItem>
                <SelectItem value="back">Dos</SelectItem>
                <SelectItem value="screen">Écran</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="mb-4">
            <Label htmlFor="image-upload">Image</Label>
            <Input 
              id="image-upload" 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="mb-2"
            />
            <Button 
              variant="default" 
              className="w-full"
              onClick={analyzeImage}
              disabled={loading || !image}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyse en cours...
                </>
              ) : 'Analyser l\'image'}
            </Button>
          </div>
          
          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}
          
          {imagePreview && (
            <div className="mt-4">
              <Label>Aperçu de l'image</Label>
              <div className="border rounded-md overflow-hidden mt-1">
                <img 
                  src={imagePreview} 
                  alt="Preview" 
                  className="max-w-full h-auto" 
                />
              </div>
            </div>
          )}
        </Card>
        
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Résultat de l'analyse</h2>
          
          {loading ? (
            <div className="flex items-center justify-center h-60">
              <div className="text-center">
                <Loader2 className="h-10 w-10 animate-spin mx-auto mb-4 text-primary" />
                <p>Analyse en cours...</p>
              </div>
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="border rounded-md p-4 bg-slate-50">
                <h3 className="font-semibold text-lg mb-2">Identification du matériau</h3>
                <p className="text-2xl font-bold mb-2 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  {result.material}
                </p>
                <div className="mt-2">
                  <h4 className="font-medium text-sm text-gray-500">Justification</h4>
                  <p className="text-sm mt-1">{result.material_justification}</p>
                </div>
              </div>
              
              <div className="border rounded-md p-4 bg-slate-50">
                <h3 className="font-semibold text-lg mb-2">Note globale</h3>
                <div className="flex items-center mb-2">
                  <div className={`
                    text-white font-bold text-xl rounded-full w-10 h-10 flex items-center justify-center mr-3
                    ${result.overall_grade === 'A+' ? 'bg-emerald-500' : 
                      result.overall_grade === 'A' ? 'bg-green-500' : 
                      result.overall_grade === 'B' ? 'bg-blue-500' : 
                      result.overall_grade === 'C' ? 'bg-yellow-500' : 'bg-red-500'}
                  `}>
                    {result.overall_grade}
                  </div>
                  <span className="font-semibold">
                    {result.overall_grade === 'A+' ? 'Parfait' : 
                     result.overall_grade === 'A' ? 'Excellent' : 
                     result.overall_grade === 'B' ? 'Bon' : 
                     result.overall_grade === 'C' ? 'Correct' : 'Mauvais'}
                  </span>
                </div>
                <div className="mt-2">
                  <h4 className="font-medium text-sm text-gray-500">Justification</h4>
                  <p className="text-sm mt-1">{result.grade_justification}</p>
                </div>
              </div>
              
              <div className="border rounded-md p-4 bg-slate-50">
                <h3 className="font-semibold text-lg mb-2">Dommages détectés</h3>
                {result.damages ? (
                  <ul className="space-y-2 text-sm">
                    {Object.entries(result.damages).map(([key, value]) => (
                      <li key={key} className="flex items-start">
                        <span className="font-medium min-w-32">{key.replace(/_/g, ' ')}:</span>
                        <span>{value as string}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-500">Aucun dommage détecté</p>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center text-gray-500 h-60 flex items-center justify-center">
              <div>
                <p>Sélectionnez une image et cliquez sur Analyser pour voir les résultats</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}