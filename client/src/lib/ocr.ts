/**
 * Client-side utility for handling OCR-related functionality
 * This includes both server OCR endpoints and client-side Tesseract.js OCR
 */

import Tesseract, { createWorker, PSM } from 'tesseract.js';

// Types for identity document extraction
export interface IdentityField {
  value: string;
  confidence: number;
}

export interface IdentityAddress {
  line1: IdentityField;
  line2?: IdentityField;
  postalCode: IdentityField;
  city: IdentityField;
}

export interface IdentityExtractionResult {
  success: boolean;
  data?: {
    firstName: IdentityField;
    lastName: IdentityField;
    idNumber: IdentityField;
    address: IdentityAddress;
  };
  rawText: string;
  error?: string;
}

/**
 * Convert a File object to a base64 string
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Remove the data:image/xxx;base64, prefix
        const base64 = reader.result.split(',')[1];
        resolve(base64);
      } else {
        reject(new Error('Failed to convert file to base64'));
      }
    };
    reader.onerror = error => reject(error);
  });
}

/**
 * Upload a photo for OCR processing
 */
export async function uploadPhotoForOcr(file: File) {
  try {
    const formData = new FormData();
    formData.append('photo', file);

    const response = await fetch('/api/trade-ins/upload-photo', {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to process image');
    }

    return await response.json();
  } catch (error) {
    console.error('Error uploading photo for OCR:', error);
    throw error;
  }
}

/**
 * Preprocess an image before uploading (for mobile optimization)
 * Resizes and compresses the image to reduce upload size
 */
export async function preprocessImage(file: File, maxWidth = 1200, maxHeight = 1200, quality = 0.8): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.src = objectUrl;
    
    img.onload = () => {
      // Clean up object URL immediately after use
      URL.revokeObjectURL(objectUrl);
      
      // Calculate new dimensions maintaining aspect ratio
      let width = img.width;
      let height = img.height;
      
      if (width > height) {
        if (width > maxWidth) {
          height = Math.round(height * (maxWidth / width));
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round(width * (maxHeight / height));
          height = maxHeight;
        }
      }
      
      // Create canvas and draw resized image
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      
      ctx.drawImage(img, 0, 0, width, height);
      
      // Convert to blob/file
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to create blob'));
            return;
          }
          
          const newFile = new File([blob], file.name, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
          
          resolve(newFile);
        },
        'image/jpeg',
        quality
      );
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };
  });
}

// French identity document patterns
const FRENCH_ID_PATTERNS = {
  // French postal codes (5 digits)
  postalCode: /\b\d{5}\b/g,
  
  // French ID card number format (pattern varies, typically alphanumeric)
  cniNumber: /\b[A-Z]{2}\d{7}\b|\b\d{12}\b/g,
  
  // Passport number (typically 9 characters, letters and numbers)
  passportNumber: /\b[A-Z0-9]{8,9}\b/g,
  
  // Common French prefixes/words for addresses
  addressKeywords: /(rue|avenue|av\.|boulevard|bd\.|place|pl\.|chemin|impasse|allée)/i,
  
  // French city patterns (letters, spaces, hyphens, apostrophes)
  city: /\b[A-ZÀÂÄÉÈÊËÏÎÔÖÙÛÜŸÇ][a-zàâäéèêëïîôöùûüÿç\-'\s]{1,30}\b/g,
  
  // Names (French characters, with common prefixes)
  name: /\b[A-ZÀÂÄÉÈÊËÏÎÔÖÙÛÜŸÇ][a-zàâäéèêëïîôöùûüÿç\-'\s]{1,25}\b/g
};

/**
 * Preprocess image for better OCR accuracy on identity documents
 */
export async function preprocessImageForOCR(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.src = objectUrl;
    
    img.onload = () => {
      // Clean up object URL immediately after use
      URL.revokeObjectURL(objectUrl);
      
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      
      // Set canvas size to original image size for better quality
      canvas.width = img.width;
      canvas.height = img.height;
      
      // Draw the original image
      ctx.drawImage(img, 0, 0);
      
      // Get image data for processing
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      // Increase contrast and reduce noise
      for (let i = 0; i < data.length; i += 4) {
        // Convert to grayscale
        const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        
        // Increase contrast (simple threshold)
        const enhanced = gray < 128 ? 0 : 255;
        
        data[i] = enhanced;     // Red
        data[i + 1] = enhanced; // Green
        data[i + 2] = enhanced; // Blue
        // Alpha channel (data[i + 3]) remains unchanged
      }
      
      // Put the processed image data back
      ctx.putImageData(imageData, 0, 0);
      
      // Convert to blob/file
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to create processed image'));
            return;
          }
          
          const processedFile = new File([blob], file.name, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
          
          resolve(processedFile);
        },
        'image/jpeg',
        0.9 // High quality for OCR
      );
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image for preprocessing'));
    };
  });
}

/**
 * Validate extracted postal code (French format)
 */
function validatePostalCode(code: string): boolean {
  return /^\d{5}$/.test(code.trim());
}

/**
 * Validate extracted ID number format
 */
function validateIdNumber(idNumber: string): boolean {
  const trimmed = idNumber.trim();
  // Accept any format 3-20 characters (alphanumeric, hyphens, spaces)
  return /^[A-Z0-9\s\-]{3,20}$/i.test(trimmed);
}

/**
 * Extract name from OCR text using position and context heuristics
 */
function extractNames(text: string): { firstName: string; lastName: string; confidence: number } {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
  
  console.log('[OCR Debug] Total lines:', lines.length);
  console.log('[OCR Debug] First 10 lines:', lines.slice(0, 10));
  
  // Look for name patterns in the first few lines (typical for ID documents)
  for (let i = 0; i < Math.min(10, lines.length); i++) {
    const line = lines[i];
    
    console.log(`[OCR Debug] Checking line ${i}: "${line}"`);
    
    // Skip lines that look like document titles or other info
    if (line.toLowerCase().includes('république') || 
        line.toLowerCase().includes('française') ||
        line.toLowerCase().includes('carte') ||
        line.toLowerCase().includes('passeport') ||
        line.toLowerCase().includes('identité') ||
        line.toLowerCase().includes('document') ||
        line.length < 2) {
      console.log('[OCR Debug] Skipping document title line');
      continue;
    }
    
    // Extract words that could be names - VERY lenient
    const words = line.split(/[\s,;/\-]+/).filter(word => {
      if (word.length < 1 || word.length > 35) return false;
      // Accept anything that looks like a name (letters, French accents)
      return /[A-Za-zàâäéèêëïîôöùûüÿç]/.test(word);
    });
    
    console.log(`[OCR Debug] Extracted words from line ${i}:`, words);
    
    // Need at least 2 words for first and last name
    if (words.length >= 2) {
      // Clean up extracted words - keep only letters and accents
      const lastName = words[0].replace(/[^A-Za-zàâäéèêëïîôöùûüÿç\-']/g, '').trim();
      const firstName = words[1].replace(/[^A-Za-zàâäéèêëïîôöùûüÿç\-']/g, '').trim();
      
      if (firstName.length > 1 && lastName.length > 1) {
        console.log('[OCR Debug] Extracted names:', { firstName, lastName });
        return {
          firstName,
          lastName,
          confidence: 0.9
        };
      }
    }
    
    // Try single word as last name
    if (words.length === 1) {
      const word = words[0].replace(/[^A-Za-zàâäéèêëïîôöùûüÿç\-']/g, '').trim();
      if (word.length > 2) {
        console.log('[OCR Debug] Extracted single name:', word);
        return {
          firstName: '',
          lastName: word,
          confidence: 0.6
        };
      }
    }
  }
  
  console.log('[OCR Debug] No names extracted');
  return { firstName: '', lastName: '', confidence: 0 };
}

/**
 * Extract ID number from OCR text
 */
function extractIdNumber(text: string): { value: string; confidence: number } {
  console.log('[OCR Debug] Looking for ID number in text...');
  
  const cniMatches = text.match(FRENCH_ID_PATTERNS.cniNumber);
  const passportMatches = text.match(FRENCH_ID_PATTERNS.passportNumber);
  
  console.log('[OCR Debug] CNI matches:', cniMatches);
  console.log('[OCR Debug] Passport matches:', passportMatches);
  
  // Prefer CNI format first
  if (cniMatches && cniMatches.length > 0) {
    const idNumber = cniMatches[0].trim();
    if (validateIdNumber(idNumber)) {
      console.log('[OCR Debug] Found CNI number:', idNumber);
      return { value: idNumber, confidence: 0.95 };
    }
  }
  
  // Then try passport format
  if (passportMatches && passportMatches.length > 0) {
    const idNumber = passportMatches[0].trim();
    if (validateIdNumber(idNumber)) {
      console.log('[OCR Debug] Found passport number:', idNumber);
      return { value: idNumber, confidence: 0.85 };
    }
  }
  
  // Fallback: look for any sequence that looks like an ID
  const anyIdMatches = text.match(/\b[A-Z0-9]{3,20}\b/g);
  if (anyIdMatches && anyIdMatches.length > 0) {
    for (const candidate of anyIdMatches) {
      if (/[A-Z]{2,}/.test(candidate) && /\d{2,}/.test(candidate)) {
        console.log('[OCR Debug] Found potential ID number (fallback):', candidate);
        return { value: candidate, confidence: 0.6 };
      }
    }
  }
  
  console.log('[OCR Debug] No ID number found');
  return { value: '', confidence: 0 };
}

/**
 * Extract address from OCR text
 */
function extractAddress(text: string): IdentityAddress {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
  
  console.log('[OCR Debug] Extracting address from', lines.length, 'lines');
  
  let addressLines: string[] = [];
  let postalCode = '';
  let city = '';
  
  // First pass: Look for lines with postal code (usually near the end)
  for (let i = lines.length - 1; i >= Math.max(0, lines.length - 15); i--) {
    const line = lines[i];
    const postalMatches = line.match(FRENCH_ID_PATTERNS.postalCode);
    if (postalMatches) {
      const extractedPostal = postalMatches[0];
      if (validatePostalCode(extractedPostal)) {
        postalCode = extractedPostal;
        console.log('[OCR Debug] Found postal code:', postalCode);
        
        // Extract city from the same line (usually after postal code)
        const parts = line.split(extractedPostal);
        if (parts.length > 1) {
          const cityPart = parts[1].trim();
          if (cityPart.length > 0) {
            // Get first capitalized word
            const cityMatch = cityPart.match(/[A-ZÀÂÄÉÈÊËÏÎÔÖÙÛÜŸÇ][a-zàâäéèêëïîôöùûüÿç\-']*/);
            if (cityMatch) {
              city = cityMatch[0];
              console.log('[OCR Debug] Found city:', city);
            }
          }
        }
        break;
      }
    }
  }
  
  // Second pass: Find lines that contain address keywords or start with numbers
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Skip if this is the postal/city line
    if (line.includes(postalCode) || (city && line.includes(city))) continue;
    
    // Skip header/title lines
    if (line.toLowerCase().includes('adresse') || line.length < 5) continue;
    
    // Look for address keywords or street number patterns
    if (FRENCH_ID_PATTERNS.addressKeywords.test(line) || 
        (/^\d+[\s,.-]/.test(line) && line.length > 5)) {
      addressLines.push(line);
      console.log('[OCR Debug] Found address line:', line);
      
      // Limit to 2 address lines
      if (addressLines.length >= 2) break;
    }
  }
  
  // If still no address lines found, try to get lines between name and postal (skip empty/title lines)
  if (addressLines.length === 0 && postalCode) {
    for (let i = Math.min(10, lines.length); i < lines.length - 1; i++) {
      const line = lines[i];
      if (!line.includes(postalCode) && line.length > 5 && line.length < 100 && 
          !line.toLowerCase().includes('adresse') && !line.toLowerCase().includes('née')) {
        addressLines.push(line);
        console.log('[OCR Debug] Found address line (fallback):', line);
        if (addressLines.length >= 2) break;
      }
    }
  }
  
  const result: IdentityAddress = {
    line1: { value: '', confidence: 0 },
    postalCode: { value: postalCode, confidence: postalCode ? 0.95 : 0 },
    city: { value: city, confidence: city ? 0.9 : 0 }
  };
  
  if (addressLines.length > 0) {
    result.line1 = { value: addressLines[0], confidence: 0.8 };
    if (addressLines.length > 1) {
      result.line2 = { value: addressLines[1], confidence: 0.7 };
    }
  }
  
  console.log('[OCR Debug] Address extraction result:', result);
  return result;
}

/**
 * Initialize and configure a Tesseract worker with proper error handling and fallback
 */
async function createAndConfigureWorker(timeoutMs = 30000): Promise<Tesseract.Worker> {
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), timeoutMs);

  try {
    // Create worker with simple configuration
    const worker = await createWorker('eng', 1, {
      logger: (m: any) => {
        if (m.status === 'recognizing text') {
          console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
        } else if (m.status === 'loading tesseract core' || m.status === 'loading language traineddata') {
          console.log(`OCR Loading: ${m.status} - ${Math.round(m.progress * 100)}%`);
        }
      }
    });

    if (abortController.signal.aborted) {
      await worker.terminate();
      throw new Error('OCR initialization timed out');
    }

    // Set OCR parameters for better identity document recognition
    await worker.setParameters({
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÀÂÄÉÈÊËÏÎÔÖÙÛÜŸÇàâäéèêëïîôöùûüÿç -\'.,',
      tessedit_pageseg_mode: '6' as any, // Uniform block of text
    });

    clearTimeout(timeoutId);
    return worker;

  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * Main function to extract identity information from an image using Tesseract.js
 */
export async function extractIdentityInfoFromImage(file: File): Promise<IdentityExtractionResult> {
  let worker: Tesseract.Worker | null = null;
  
  try {
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      return {
        success: false,
        rawText: '',
        error: 'L\'image est trop volumineuse. Veuillez utiliser une image de moins de 10 MB.'
      };
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
      return {
        success: false,
        rawText: '',
        error: 'Le fichier doit être une image (JPEG, PNG, etc.).'
      };
    }

    // Preprocess the image for better OCR accuracy
    const preprocessedFile = await preprocessImageForOCR(file);
    
    // Create and configure Tesseract worker with timeout
    worker = await createAndConfigureWorker(45000); // 45 second timeout
    
    // Perform OCR with timeout
    const recognitionTimeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('OCR recognition timed out')), 60000); // 60 second timeout
    });

    const recognitionPromise = worker.recognize(preprocessedFile);
    
    const { data } = await Promise.race([recognitionPromise, recognitionTimeout]);
    const rawText = data.text;
    
    if (!rawText || rawText.trim().length === 0) {
      return {
        success: false,
        rawText: '',
        error: 'Aucun texte détecté dans l\'image. Veuillez vérifier la qualité et la netteté de l\'image.'
      };
    }
    
    console.log('OCR Raw Text:', rawText);
    
    // Extract information using pattern matching and heuristics
    const names = extractNames(rawText);
    const idNumber = extractIdNumber(rawText);
    const address = extractAddress(rawText);
    
    // Check if we extracted meaningful data
    const hasValidData = names.confidence > 0 || idNumber.confidence > 0 || 
                        address.line1.confidence > 0 || address.postalCode.confidence > 0;
    
    if (!hasValidData) {
      return {
        success: false,
        rawText,
        error: 'Impossible d\'extraire les informations d\'identité. Veuillez vérifier que l\'image contient une pièce d\'identité française lisible et bien éclairée.'
      };
    }
    
    return {
      success: true,
      data: {
        firstName: { value: names.firstName, confidence: names.confidence },
        lastName: { value: names.lastName, confidence: names.confidence },
        idNumber: { value: idNumber.value, confidence: idNumber.confidence },
        address
      },
      rawText
    };
    
  } catch (error) {
    console.error('OCR extraction error:', error);
    
    // Provide user-friendly error messages
    let userMessage = 'Erreur lors de l\'extraction OCR';
    
    if (error instanceof Error) {
      if (error.message.includes('timed out')) {
        userMessage = 'L\'analyse OCR a pris trop de temps. Veuillez réessayer avec une image plus petite ou de meilleure qualité.';
      } else if (error.message.includes('network') || error.message.includes('fetch')) {
        userMessage = 'Erreur de connexion lors du téléchargement des modèles OCR. Vérifiez votre connexion internet.';
      } else if (error.message.includes('modèles OCR')) {
        userMessage = error.message;
      } else {
        userMessage = `Erreur lors de l'extraction OCR: ${error.message}`;
      }
    }
    
    return {
      success: false,
      rawText: '',
      error: userMessage
    };
  } finally {
    // Clean up worker
    if (worker) {
      try {
        await worker.terminate();
      } catch (e) {
        console.warn('Failed to terminate OCR worker:', e);
      }
    }
  }
}
