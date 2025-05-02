import OpenAI from 'openai';

async function testOpenAIModel() {
  try {
    console.log("Initializing OpenAI client...");
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    
    console.log("Testing model availability...");
    
    try {
      console.log("Testing gpt-4o model...");
      const response1 = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: "Hello, are you working?" }],
      });
      console.log("gpt-4o model is available!");
      console.log("Response:", response1.choices[0].message.content);
    } catch (error: any) {
      console.error("Error with gpt-4o model:", error.message);
    }
    
    try {
      console.log("\nTesting gpt-4-vision-preview model...");
      const response2 = await openai.chat.completions.create({
        model: "gpt-4-vision-preview",
        messages: [{ role: "user", content: "Hello, are you working?" }],
      });
      console.log("gpt-4-vision-preview model is available!");
      console.log("Response:", response2.choices[0].message.content);
    } catch (error: any) {
      console.error("Error with gpt-4-vision-preview model:", error.message);
    }
    
    // Try gpt-3.5-turbo
    try {
      console.log("\nTesting gpt-3.5-turbo model...");
      const response4 = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [{ role: "user", content: "Hello, are you working?" }],
      });
      console.log("gpt-3.5-turbo model is available!");
      console.log("Response:", response4.choices[0].message.content);
    } catch (error: any) {
      console.error("Error with gpt-3.5-turbo model:", error.message);
    }
    
  } catch (error) {
    console.error("Error:", error);
  }
}

testOpenAIModel();