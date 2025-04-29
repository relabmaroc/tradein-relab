// Client-side wrapper for interacting with our OpenAI backend APIs

/**
 * Analyze a device condition based on an OCR text
 * @param ocrText The text extracted from an image via OCR
 */
export async function analyzeDeviceDescription(ocrText: string) {
  try {
    const response = await fetch('/api/analyze-description', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ocrText }),
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Failed to analyze device description');
    }

    return await response.json();
  } catch (error) {
    console.error('Error analyzing device description:', error);
    throw error;
  }
}

/**
 * Upload an image to analyze device condition
 * @param imageFile The image file to upload for analysis
 */
export async function uploadImageForAnalysis(imageFile: File) {
  try {
    const formData = new FormData();
    formData.append('photo', imageFile);

    const response = await fetch('/api/trade-ins/upload-photo', {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Failed to upload and analyze image');
    }

    return await response.json();
  } catch (error) {
    console.error('Error uploading image for analysis:', error);
    throw error;
  }
}
