import OpenAI from "openai";

// Check if the API key is available
const hasApiKey = !!process.env.OPENAI_API_KEY;

// Initialize OpenAI only if API key is available
let openai: OpenAI | null = null;
try {
  if (hasApiKey) {
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  } else {
    console.warn("OpenAI API key is not provided. AI features will be disabled.");
  }
} catch (error) {
  console.error("Error initializing OpenAI client:", error);
  openai = null;
}

// Generate device description from OCR results
export async function generateDeviceDescription(ocrText: string): Promise<string> {
  // If OpenAI is not available, return a basic description
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, using fallback for device description");
    // Extract basic info from OCR text
    const modelMatch = ocrText.match(/model:?\s*([a-z0-9\s-]+)/i);
    const deviceModel = modelMatch ? modelMatch[1].trim() : "Unknown device";
    return `${deviceModel} submitted for trade-in evaluation. Further details will be provided during in-person assessment.`;
  }

  try {
    const prompt = `
      Please analyze the following text extracted from a device trade-in document and provide a concise,
      professional summary of the device, highlighting key specifications and condition.
      
      Extracted text:
      "${ocrText}"
      
      Please format your response as a brief, 2-3 sentence summary.
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
    });

    return response.choices[0].message.content || "No summary available";
  } catch (error) {
    console.error("Error generating device description:", error);
    return "Unable to generate device description at this time.";
  }
}

// Analyze device condition from image
export async function analyzeDeviceCondition(base64Image: string): Promise<{
  condition: string;
  issues: string[];
  score: number;
}> {
  // If OpenAI is not available, return default values
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, using fallback for device condition analysis");
    return {
      condition: "Good",
      issues: ["Manual inspection required"],
      score: 7
    };
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content:
            "You are an expert in evaluating device conditions for trade-ins. Analyze the image and provide a detailed assessment of the device's physical condition. Respond with JSON in this format: { 'condition': 'Excellent|Good|Fair|Poor', 'issues': ['issue1', 'issue2', ...], 'score': number from 0-10 }"
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Please analyze this device image and assess its condition for trade-in evaluation."
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ],
        },
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    return {
      condition: result.condition || "Good",
      issues: result.issues || [],
      score: result.score || 7,
    };
  } catch (error) {
    console.error("Error analyzing device condition:", error);
    return {
      condition: "Good",
      issues: ["Error analyzing image, manual inspection required"],
      score: 7,
    };
  }
}

// Calculate trade-in value using AI or fallback to estimation
export async function calculateTradeInValue(deviceInfo: any, conditionScore: number): Promise<number> {
  // If OpenAI is not available, use a simple estimation formula
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, using fallback for trade-in value calculation");
    
    // Simple valuation based on device type and condition
    let baseValue = 0;
    const deviceType = (deviceInfo.deviceType || "").toLowerCase();
    const deviceModel = (deviceInfo.deviceModel || "").toLowerCase();
    
    if (deviceType.includes("phone") || deviceModel.includes("phone") || deviceModel.includes("iphone")) {
      baseValue = 300;
    } else if (deviceType.includes("laptop") || deviceModel.includes("macbook") || deviceModel.includes("thinkpad")) {
      baseValue = 500;
    } else if (deviceType.includes("tablet") || deviceModel.includes("ipad") || deviceModel.includes("galaxy tab")) {
      baseValue = 200;
    } else {
      baseValue = 150;
    }
    
    // Adjust for condition (0-10 scale)
    const conditionMultiplier = 0.5 + (conditionScore / 20); // Range 0.5 to 1.0
    
    return Math.round(baseValue * conditionMultiplier);
  }

  try {
    const prompt = `
      As an expert in device valuation for trade-ins, please calculate a fair trade-in value for the following device:
      
      Device Type: ${deviceInfo.deviceType}
      Device Model: ${deviceInfo.deviceModel}
      Condition Score (0-10): ${conditionScore}
      Specifications: ${JSON.stringify(deviceInfo.specifications)}
      
      Please respond only with a numeric value in USD without any formatting (e.g., 850).
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
    });

    // Extract numeric value from response
    const valueText = response.choices[0].message.content?.trim() || "0";
    const numericValue = parseFloat(valueText.replace(/[^0-9.]/g, ""));
    
    return isNaN(numericValue) ? 0 : numericValue;
  } catch (error) {
    console.error("Error calculating trade-in value:", error);
    return 0;
  }
}
