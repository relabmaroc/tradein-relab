import { ImageAnnotatorClient } from '@google-cloud/vision';
import fs from 'fs';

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
  
  constructor(credentialsPath?: string) {
    try {
      // Initialize the client with explicit credentials or environment variables
      if (credentialsPath) {
        this.client = new ImageAnnotatorClient({ keyFilename: credentialsPath });
      } else {
        // Uses GOOGLE_APPLICATION_CREDENTIALS environment variable
        this.client = new ImageAnnotatorClient();
      }
    } catch (error) {
      console.error('Error initializing Google Cloud Vision client:', error);
      throw new Error('Failed to initialize Vision API client');
    }
  }
  
  /**
   * Analyze a phone image using Google Cloud Vision
   */
  async analyzePhoneImage(imagePath: string, partType: string): Promise<VisionAnalysisResult> {
    try {
      // Read the image file
      const imageFile = fs.readFileSync(imagePath);
      
      // Call multiple Vision API features in parallel
      const [
        labelResults, 
        textResults, 
        safeSearchResults, 
        objectResults,
        imagePropertiesResults
      ] = await Promise.all([
        this.client.labelDetection(imageFile).catch(err => [{ labelAnnotations: [] }]),
        this.client.textDetection(imageFile).catch(err => [{ textAnnotations: [] }]),
        this.client.safeSearchDetection(imageFile).catch(err => [{}]),
        this.client.objectLocalization(imageFile).catch(err => [{ localizedObjectAnnotations: [] }]),
        this.client.imageProperties(imageFile).catch(err => [{ imagePropertiesAnnotation: { dominantColors: { colors: [] } } }])
      ]);
      
      // Extract label annotations
      const labels = labelResults[0].labelAnnotations || [];
      
      // Extract text annotations
      const textAnnotations = textResults[0].textAnnotations || [];
      
      // Extract objects
      const objects = objectResults[0].localizedObjectAnnotations || [];
      
      // Extract image properties (colors)
      const colors = imagePropertiesResults[0].imagePropertiesAnnotation?.dominantColors?.colors || [];
      
      // Results processing logic
      let microScratches = 0;
      let normalScratches = 0;
      let hasDirt = false;
      let isCracked = false;
      let hasProtector = false;
      let score = 90; // Start with a high score and deduct points for issues
      const defects: string[] = [];
      
      // Check for phone-related objects
      const hasPhone = objects.some(obj => 
        obj.name?.toLowerCase().includes('phone') || 
        obj.name?.toLowerCase().includes('mobile') ||
        obj.name?.toLowerCase().includes('smartphone')
      );
      
      if (!hasPhone) {
        defects.push("Image ne semble pas montrer un téléphone");
        score -= 20;
      }
      
      // Look for scratches or cracks in labels or text
      const scratchTerms = ['scratch', 'scratched', 'rayure', 'rayé'];
      const crackTerms = ['crack', 'cracked', 'broken', 'fissure', 'fissuré', 'cassé'];
      const dirtTerms = ['dirt', 'dirty', 'dust', 'dusty', 'stain', 'tache', 'sale', 'poussière'];
      const protectorTerms = ['screen protector', 'protective film', 'protection écran', 'film protecteur'];
      
      // Check labels for quality issues
      for (const label of labels) {
        const description = label.description?.toLowerCase() || '';
        
        if (scratchTerms.some(term => description.includes(term))) {
          if (label.score && label.score > 0.7) {
            normalScratches++;
            defects.push("Rayures détectées");
            score -= 10;
          } else if (label.score && label.score > 0.5) {
            microScratches++;
            defects.push("Micro-rayures détectées");
            score -= 5;
          }
        }
        
        if (crackTerms.some(term => description.includes(term)) && label.score && label.score > 0.5) {
          isCracked = true;
          defects.push("Écran/surface fissuré(e)");
          score -= 30;
        }
        
        if (dirtTerms.some(term => description.includes(term)) && label.score && label.score > 0.5) {
          hasDirt = true;
          defects.push("Saleté/poussière détectée");
          score -= 5;
        }
        
        if (protectorTerms.some(term => description.includes(term)) && label.score && label.score > 0.5) {
          hasProtector = true;
        }
      }
      
      // Check for text that might indicate issues
      const allTextContent = textAnnotations.map(anno => anno.description?.toLowerCase() || '').join(' ');
      
      // Check for additional issues based on part type
      if (partType === 'screen') {
        // Add screen-specific checks
        
        // Check for dark/uniform colors which may indicate screen is off
        const isDark = colors.length > 0 && 
          colors.some(color => {
            const rgb = color.color?.red !== undefined 
              && color.color?.green !== undefined 
              && color.color?.blue !== undefined;
            return rgb && 
              (color.color?.red || 0) < 50 && 
              (color.color?.green || 0) < 50 && 
              (color.color?.blue || 0) < 50 && 
              (color.pixelFraction || 0) > 0.5;
          });
        
        if (!isDark) {
          defects.push("L'écran semble être allumé");
          score -= 10;
        }
      }
      
      // Ensure score stays within bounds
      score = Math.max(0, Math.min(100, score));
      const grade = calculateGrade(score);
      
      // Generate a summary based on findings
      let details = '';
      if (defects.length === 0) {
        details = `${partType === 'screen' ? "L'écran" : "La partie"} est en excellent état, `;
        details += hasProtector && partType === 'screen' ? "avec un film protecteur intact." : "sans défauts visibles.";
      } else {
        details = `${partType === 'screen' ? "L'écran" : "La partie"} présente ${defects.length} problème(s): ${defects.join(', ')}. `;
        details += hasProtector && partType === 'screen' ? "Un film protecteur est présent." : "";
      }
      
      // Construct the final result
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
      console.error('Error analyzing image with Google Cloud Vision:', error);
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
export function getVisionService(credentialsPath?: string): VisionService {
  if (!visionServiceInstance) {
    try {
      visionServiceInstance = new VisionService(credentialsPath);
    } catch (error) {
      console.error('Failed to initialize Vision service:', error);
      throw error;
    }
  }
  return visionServiceInstance;
}