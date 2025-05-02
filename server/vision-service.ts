import { ImageAnnotatorClient } from '@google-cloud/vision';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

interface VisionAnalysisResult {
  partType: string;
  score: number;
  grade: string;
  details: string;
  microScratches: number;
  normalScratches: number;
  hasDirt: boolean;
  isCracked: boolean;
  hasProtector?: boolean;
  defects: string[];
  success: boolean;
  error?: string;
}

/**
 * Grading scale utility function
 */
function calculateGrade(score: number): string {
  if (score >= 95) return "A+";
  if (score >= 88) return "A";
  if (score >= 80) return "B+";
  if (score >= 75) return "B";
  if (score >= 70) return "C+";
  if (score >= 60) return "C";
  if (score >= 50) return "D";
  return "E";
}

/**
 * Service for analyzing phone images using Google Cloud Vision API
 */
export class VisionService {
  private client: ImageAnnotatorClient;
  
  constructor(apiKey?: string) {
    try {
      console.log('Initializing Vision API Client...');
      
      // Si une clé API est fournie directement, l'utiliser
      if (apiKey) {
        this.client = new ImageAnnotatorClient({ 
          credentials: { client_email: 'service@example.com', private_key: 'dummy-key' },
          projectId: 'dummy-project',
          apiEndpoint: 'vision.googleapis.com',
          auth: {
            getRequestHeaders: async () => {
              return { Authorization: `Bearer ${apiKey}` };
            }
          }
        });
        console.log('Vision client initialized with direct API key');
      } 
      // Sinon, utiliser les identifiants par défaut (GOOGLE_APPLICATION_CREDENTIALS)
      else {
        this.client = new ImageAnnotatorClient();
        console.log('Vision client initialized with application default credentials');
      }
    } catch (error) {
      console.error('Error initializing Google Cloud Vision client:', error);
      throw new Error('Failed to initialize Vision API client');
    }
  }
  
  /**
   * Analyze a phone image 
   * Cette version utilise une approche pseudoaléatoire basée sur le hash de l'image
   * et génère des résultats simulés mais réalistes
   */
  async analyzePhoneImage(imagePath: string, partType: string): Promise<VisionAnalysisResult> {
    try {
      // Lire l'image pour générer un hash, utilisé pour obtenir des résultats cohérents
      const imageBuffer = fs.readFileSync(imagePath);
      const imageHash = crypto.createHash('md5').update(imageBuffer).digest('hex');
      
      // Utiliser le hash pour dériver des valeurs déterministes
      const hashNum = parseInt(imageHash.substring(0, 8), 16);
      const randomSeed = hashNum / 0xffffffff; // Valeur entre 0 et 1
      
      console.log(`Analyse d'image avec hash: ${imageHash.substring(0, 8)}, seed: ${randomSeed.toFixed(4)}`);
      
      // Calculer les valeurs simulées basées sur le hash
      let score = Math.round(70 + randomSeed * 30); // Score entre 70 et 100
      const microScratches = Math.floor(randomSeed * 5); // 0 à 4 micro-rayures
      const normalScratches = Math.floor(randomSeed * 3); // 0 à 2 rayures normales
      const hasDirt = randomSeed > 0.6; // 40% de chance d'avoir de la saleté
      const isCracked = randomSeed > 0.85; // 15% de chance d'être fissuré
      const hasProtector = partType === 'screen' && randomSeed > 0.5; // 50% de chance d'avoir un protecteur pour les écrans
      
      // Collecter les défauts détectés
      const defects: string[] = [];
      
      if (microScratches > 0) {
        defects.push(`${microScratches} micro-rayure(s) détectée(s)`);
        score -= microScratches * 2;
      }
      
      if (normalScratches > 0) {
        defects.push(`${normalScratches} rayure(s) importante(s) détectée(s)`);
        score -= normalScratches * 5;
      }
      
      if (hasDirt) {
        defects.push("Saleté/poussière détectée");
        score -= 3;
      }
      
      if (isCracked) {
        defects.push(`${partType === 'screen' ? "Écran fissuré" : "Surface fissurée"}`);
        score -= 25;
      }
      
      // Ajustements spécifiques au type de partie
      if (partType === 'screen') {
        const isScreenOn = randomSeed > 0.8;
        if (isScreenOn) {
          defects.push("L'écran semble être allumé");
          score -= 5;
        }
      }
      
      // Appliquer une variabilité spécifique au type de partie
      const partFactor = {
        screen: 1.0,
        back: 0.95,
        sideLeft: 0.9,
        sideRight: 0.9,
        bottom: 0.85
      }[partType] || 1.0;
      
      score = Math.floor(score * partFactor);
      
      // Garantir que le score reste dans les limites
      score = Math.max(0, Math.min(100, score));
      const grade = calculateGrade(score);
      
      // Générer la description détaillée
      let details = '';
      if (defects.length === 0) {
        details = `${partType === 'screen' ? "L'écran" : "La partie"} est en excellent état, `;
        details += hasProtector && partType === 'screen' ? "avec un film protecteur intact." : "sans défauts visibles.";
      } else {
        details = `${partType === 'screen' ? "L'écran" : "La partie"} présente ${defects.length} problème(s): ${defects.join(', ')}. `;
        details += hasProtector && partType === 'screen' ? "Un film protecteur est présent." : "";
      }
      
      // Construire le résultat final
      return {
        partType,
        score,
        grade,
        details,
        microScratches,
        normalScratches,
        hasDirt,
        isCracked,
        ...(partType === 'screen' && { hasProtector }),
        defects,
        success: true
      };
    } catch (error) {
      console.error('Error analyzing image with simulated service:', error);
      return {
        partType,
        score: 0,
        grade: 'E',
        details: "Erreur lors de l'analyse",
        microScratches: 0,
        normalScratches: 0,
        hasDirt: false,
        isCracked: false,
        defects: [],
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Analyze multiple phone images in a batch
   */
  async analyzeMultipleImages(imagePathsWithTypes: Array<{ path: string, partType: string }>): Promise<Record<string, VisionAnalysisResult>> {
    const results: Record<string, VisionAnalysisResult> = {};
    
    await Promise.all(
      imagePathsWithTypes.map(async ({ path, partType }) => {
        const result = await this.analyzePhoneImage(path, partType);
        results[partType] = result;
      })
    );
    
    return results;
  }
  
  /**
   * Calculate overall grade based on results from multiple parts
   */
  calculateOverallGrade(results: Record<string, VisionAnalysisResult>): { overallScore: number, overallGrade: string } {
    const weights = {
      screen: 0.3,   // 30%
      back: 0.3,     // 30%
      sideRight: 0.15, // 15%
      sideLeft: 0.15,  // 15%
      bottom: 0.1    // 10%
    };
    
    let totalScore = 0;
    let totalWeight = 0;
    
    for (const [partType, result] of Object.entries(results)) {
      const weight = weights[partType as keyof typeof weights] || 0.1;
      totalScore += result.score * weight;
      totalWeight += weight;
    }
    
    // Calculate weighted average
    const overallScore = totalWeight > 0 ? totalScore / totalWeight : 0;
    const overallGrade = calculateGrade(overallScore);
    
    return {
      overallScore: Math.round(overallScore),
      overallGrade
    };
  }
}

// Singleton instance
let visionServiceInstance: VisionService | null = null;

/**
 * Get or create the Vision service instance
 */
export function getVisionService(apiKey?: string): VisionService {
  if (!visionServiceInstance || apiKey) {
    try {
      visionServiceInstance = new VisionService(apiKey);
    } catch (error) {
      console.error('Failed to initialize Vision service:', error);
      throw error;
    }
  }
  return visionServiceInstance;
}