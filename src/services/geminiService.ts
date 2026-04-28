import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateSupplierEmail(product: {
  sku: string;
  daysUntilStockout: number;
  avgDailyDemand: number;
}) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate a polite but urgent procurement email to a supplier.
      
      Details:
      - Product SKU: ${product.sku}
      - Days until stockout: ${product.daysUntilStockout.toFixed(1)} days
      - Avg daily demand: ${product.avgDailyDemand.toFixed(1)} units
      
      Objective: Request expedited shipping to avoid a supply chain disruption. 
      Tone: Professional, data-driven, and collaborative.`,
      config: {
        systemInstruction: "You are an expert procurement agent for a growing SME.",
      }
    });

    return response.text || "Failed to generate email content.";
  } catch (error) {
    console.error("Gemini Email Error:", error);
    throw error;
  }
}

export interface RiskAnalysis {
  isDisruption: boolean;
  estimatedDelayDays: number;
  reasoning: string;
}

export async function analyzeDisruptionRisk(headline: string): Promise<RiskAnalysis> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this news headline for potential supply chain disruptions: "${headline}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isDisruption: { type: Type.BOOLEAN },
            estimatedDelayDays: { 
              type: Type.INTEGER,
              description: "The number of additional days of delay expected (0 if no disruption)."
            },
            reasoning: { type: Type.STRING }
          },
          required: ["isDisruption", "estimatedDelayDays", "reasoning"]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      isDisruption: !!result.isDisruption,
      estimatedDelayDays: Number(result.estimatedDelayDays) || 0,
      reasoning: result.reasoning || "No reasoning provided."
    };
  } catch (error) {
    console.error("Gemini Risk Error:", error);
    return {
      isDisruption: false,
      estimatedDelayDays: 0,
      reasoning: "Analysis failed. Please check the network."
    };
  }
}

export async function chatWithInventoryAgent(messages: { role: 'user' | 'model', parts: { text: string }[] }[], context: string) {
  try {
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: `You are the Predict-A-Stock Intelligence Agent. 
        Your goal is to help SMEs optimize their inventory. 
        Current Inventory Profile: ${context}
        Keep answers concise, professional, and data-driven.`,
      }
    });

    const lastMessage = messages[messages.length - 1];
    const response = await chat.sendMessage({
      message: lastMessage.parts[0].text
    });
    
    return response.text || "I am unable to process that at the moment.";
  } catch (error) {
    console.error("Gemini Chat Error:", error);
    throw error;
  }
}
