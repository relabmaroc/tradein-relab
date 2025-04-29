import Tesseract from 'tesseract.js';

// Process image and extract text using OCR
export async function processImage(imageBuffer: Buffer): Promise<string> {
  try {
    const result = await Tesseract.recognize(
      imageBuffer,
      'eng',
      { 
        logger: m => console.log(m)
      }
    );
    
    return result.data.text;
  } catch (error) {
    console.error('OCR processing error:', error);
    throw new Error('Failed to process image with OCR');
  }
}

// Extract device information from OCR text
export function extractDeviceInfo(ocrText: string) {
  // This is a simplified version - in a real app, you would use 
  // more sophisticated text processing, regex patterns or AI models
  
  let deviceInfo = {
    deviceType: '',
    deviceModel: '',
    serialNumber: '',
    specifications: {},
    condition: ''
  };
  
  // Look for common device types
  if (ocrText.toLowerCase().includes('iphone')) {
    deviceInfo.deviceType = 'phone';
    // Try to extract iPhone model
    const iphoneModelRegex = /iphone\s*([\d]+)(\s*pro)?(\s*max)?/i;
    const iphoneMatch = ocrText.match(iphoneModelRegex);
    if (iphoneMatch) {
      deviceInfo.deviceModel = `iPhone ${iphoneMatch[1]}${iphoneMatch[2] || ''}${iphoneMatch[3] || ''}`.trim();
    }
  } else if (ocrText.toLowerCase().includes('macbook')) {
    deviceInfo.deviceType = 'laptop';
    // Extract MacBook model
    const macbookModelRegex = /macbook\s*(pro|air)?(\s*[\d]+)?(\s*['""])?/i;
    const macbookMatch = ocrText.match(macbookModelRegex);
    if (macbookMatch) {
      deviceInfo.deviceModel = `MacBook ${macbookMatch[1] || ''}${macbookMatch[2] || ''}`.trim();
    }
  } else if (ocrText.toLowerCase().includes('ipad')) {
    deviceInfo.deviceType = 'tablet';
    // Extract iPad model
    const ipadModelRegex = /ipad\s*(pro|air|mini)?(\s*[\d]+)?(\s*['""])?/i;
    const ipadMatch = ocrText.match(ipadModelRegex);
    if (ipadMatch) {
      deviceInfo.deviceModel = `iPad ${ipadMatch[1] || ''}${ipadMatch[2] || ''}`.trim();
    }
  } else if (ocrText.toLowerCase().includes('pixel')) {
    deviceInfo.deviceType = 'phone';
    // Extract Pixel model
    const pixelModelRegex = /pixel\s*([\d]+)(\s*pro)?(\s*xl)?/i;
    const pixelMatch = ocrText.match(pixelModelRegex);
    if (pixelMatch) {
      deviceInfo.deviceModel = `Pixel ${pixelMatch[1]}${pixelMatch[2] || ''}${pixelMatch[3] || ''}`.trim();
    }
  }
  
  // Try to extract serial number (generic pattern for demonstration)
  const serialNumberRegex = /serial(\s*number)?[:|\s]\s*([A-Z0-9]{8,})/i;
  const serialMatch = ocrText.match(serialNumberRegex);
  if (serialMatch && serialMatch[2]) {
    deviceInfo.serialNumber = serialMatch[2].trim();
  }
  
  // Try to extract RAM
  const ramRegex = /(\d+)\s*GB\s*RAM/i;
  const ramMatch = ocrText.match(ramRegex);
  if (ramMatch) {
    deviceInfo.specifications['RAM'] = ramMatch[1] + 'GB';
  }
  
  // Try to extract storage
  const storageRegex = /(\d+)\s*(GB|TB)\s*(SSD|HDD|storage)/i;
  const storageMatch = ocrText.match(storageRegex);
  if (storageMatch) {
    deviceInfo.specifications['Storage'] = storageMatch[1] + storageMatch[2];
  }
  
  // Try to extract processor
  const processorRegex = /(Intel|AMD|Apple)\s*(Core i\d|Ryzen|M\d)/i;
  const processorMatch = ocrText.match(processorRegex);
  if (processorMatch) {
    deviceInfo.specifications['Processor'] = processorMatch[0];
  }
  
  // Try to extract condition indicators
  if (ocrText.toLowerCase().includes('excellent condition')) {
    deviceInfo.condition = 'Excellent';
  } else if (ocrText.toLowerCase().includes('good condition')) {
    deviceInfo.condition = 'Good';
  } else if (ocrText.toLowerCase().includes('fair condition')) {
    deviceInfo.condition = 'Fair';
  } else if (ocrText.toLowerCase().includes('poor condition')) {
    deviceInfo.condition = 'Poor';
  } else {
    deviceInfo.condition = 'Unknown';
  }
  
  return deviceInfo;
}

// Estimate trade-in value based on device information
export function estimateTradeInValue(deviceInfo: any): { min: number, max: number } {
  // In a real application, this would use a database of current market values,
  // API connections to pricing services, or machine learning models

  // Simplified, mock calculation for demonstration
  let baseValue = 0;
  
  // Base value by device type and model
  if (deviceInfo.deviceType === 'phone') {
    if (deviceInfo.deviceModel.includes('iPhone')) {
      if (deviceInfo.deviceModel.includes('Pro Max')) {
        baseValue = 900;
      } else if (deviceInfo.deviceModel.includes('Pro')) {
        baseValue = 800;
      } else {
        baseValue = 600;
      }
    } else if (deviceInfo.deviceModel.includes('Pixel')) {
      if (deviceInfo.deviceModel.includes('Pro')) {
        baseValue = 700;
      } else {
        baseValue = 500;
      }
    }
  } else if (deviceInfo.deviceType === 'laptop') {
    if (deviceInfo.deviceModel.includes('MacBook Pro')) {
      baseValue = 1200;
    } else if (deviceInfo.deviceModel.includes('MacBook Air')) {
      baseValue = 800;
    }
  } else if (deviceInfo.deviceType === 'tablet') {
    if (deviceInfo.deviceModel.includes('iPad Pro')) {
      baseValue = 700;
    } else if (deviceInfo.deviceModel.includes('iPad Air')) {
      baseValue = 500;
    } else if (deviceInfo.deviceModel.includes('iPad Mini')) {
      baseValue = 400;
    } else {
      baseValue = 300;
    }
  }
  
  // Adjust for condition
  let conditionMultiplier = 1.0;
  switch (deviceInfo.condition) {
    case 'Excellent':
      conditionMultiplier = 1.0;
      break;
    case 'Good':
      conditionMultiplier = 0.9;
      break;
    case 'Fair':
      conditionMultiplier = 0.7;
      break;
    case 'Poor':
      conditionMultiplier = 0.5;
      break;
    default:
      conditionMultiplier = 0.8; // Unknown condition
  }
  
  // Apply multiplier
  baseValue = Math.round(baseValue * conditionMultiplier);
  
  // Generate a range (±10% for min/max)
  const min = Math.round(baseValue * 0.9);
  const max = Math.round(baseValue * 1.1);
  
  return { min, max };
}
