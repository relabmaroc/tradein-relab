import React, { useState } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';

export default function TestGeminiPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResults, setAnalysisResults] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [testType, setTestType] = useState<string>('screen-off');

  // Gérer la sélection de fichier
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      
      // Créer une URL pour la prévisualisation
      const fileUrl = URL.createObjectURL(file);
      setImagePreview(fileUrl);
      
      // Réinitialiser les résultats d'analyse
      setAnalysisResults(null);
      setErrorMessage(null);
    }
  };

  // Soumettre l'image pour analyse
  const submitForAnalysis = async () => {
    if (!selectedFile) {
      setErrorMessage('Veuillez sélectionner une image à analyser.');
      return;
    }
    
    setIsLoading(true);
    setErrorMessage(null);
    
    try {
      // Créer un FormData pour l'envoi
      const formData = new FormData();
      formData.append('photo', selectedFile);
      
      console.log(`Soumission d'une image de test à l'API pour analyse de ${testType}`);
      
      // Envoyer la requête à la route API appropriée
      const response = await axios.post(`/api/analyze/${testType}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      console.log(`Réponse reçue:`, response.data);
      
      // Vérifier si la requête a réussi
      if (response.status === 200 && response.data.success) {
        setAnalysisResults(response.data.result);
      } else {
        setErrorMessage(response.data.error || 'Erreur inconnue lors de l\'analyse');
      }
    } catch (error: any) {
      console.error('Erreur lors de l\'analyse:', error);
      setErrorMessage(error.message || 'Erreur lors de la communication avec l\'API');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-6 text-center">Test d'Analyse Gemini</h1>
      
      <Card className="p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Sélection d'Image</h2>
        
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2">Type de test</label>
          <select 
            className="w-full border border-gray-300 rounded-md p-2" 
            value={testType}
            onChange={(e) => setTestType(e.target.value)}
          >
            <option value="screen-off">Écran Éteint</option>
            <option value="back">Coque Arrière</option>
            <option value="top">Côté Supérieur</option>
            <option value="right">Côté Droit</option>
            <option value="left">Côté Gauche</option>
            <option value="bottom">Côté Inférieur</option>
          </select>
        </div>
        
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2">Choisir une image</label>
          <Input 
            type="file" 
            accept="image/*" 
            onChange={handleFileChange}
            className="mb-2" 
          />
          
          {imagePreview && (
            <div className="mt-4 border rounded-md overflow-hidden">
              <img 
                src={imagePreview} 
                alt="Aperçu de l'image" 
                className="w-full max-h-64 object-contain" 
              />
            </div>
          )}
        </div>
        
        <Button 
          onClick={submitForAnalysis} 
          disabled={!selectedFile || isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Analyse en cours...
            </>
          ) : (
            'Analyser avec Gemini'
          )}
        </Button>
        
        {errorMessage && (
          <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-md">
            <p className="font-medium">Erreur:</p>
            <p>{errorMessage}</p>
          </div>
        )}
      </Card>
      
      {analysisResults && (
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Résultats d'Analyse</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <p className="font-medium">Type:</p>
              <p>{analysisResults.partType || 'Non spécifié'}</p>
            </div>
            <div>
              <p className="font-medium">Grade:</p>
              <p>{analysisResults.grade || analysisResults.overall_grade || 'Non spécifié'}</p>
            </div>
            {analysisResults.score && (
              <div>
                <p className="font-medium">Score:</p>
                <p>{analysisResults.score}</p>
              </div>
            )}
            {(analysisResults.microScratches !== undefined) && (
              <div>
                <p className="font-medium">Micro-rayures:</p>
                <p>{analysisResults.microScratches}</p>
              </div>
            )}
            {(analysisResults.normalScratches !== undefined) && (
              <div>
                <p className="font-medium">Rayures normales:</p>
                <p>{analysisResults.normalScratches}</p>
              </div>
            )}
            {(analysisResults.isCracked !== undefined) && (
              <div>
                <p className="font-medium">Fissures:</p>
                <p>{analysisResults.isCracked ? 'Oui' : 'Non'}</p>
              </div>
            )}
            {(analysisResults.hasDirt !== undefined) && (
              <div>
                <p className="font-medium">Saleté:</p>
                <p>{analysisResults.hasDirt ? 'Oui' : 'Non'}</p>
              </div>
            )}
          </div>
          
          {analysisResults.details && (
            <div className="mb-4">
              <p className="font-medium">Détails:</p>
              <Textarea 
                value={analysisResults.details} 
                readOnly 
                className="w-full h-32 mt-1"
              />
            </div>
          )}
          
          {analysisResults.defects && analysisResults.defects.length > 0 && (
            <div>
              <p className="font-medium">Défauts détectés:</p>
              <ul className="list-disc list-inside ml-2">
                {analysisResults.defects.map((defect: string, index: number) => (
                  <li key={index}>{defect}</li>
                ))}
              </ul>
            </div>
          )}
          
          <div className="mt-4 p-3 bg-gray-50 rounded-md">
            <p className="font-medium">Réponse JSON complète:</p>
            <Textarea 
              value={JSON.stringify(analysisResults, null, 2)} 
              readOnly 
              className="w-full h-64 mt-1 font-mono text-sm"
            />
          </div>
        </Card>
      )}
    </div>
  );
}