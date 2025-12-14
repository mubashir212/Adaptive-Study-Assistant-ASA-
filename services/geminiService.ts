import { GoogleGenAI, GenerateContentResponse, Content, Part, Tool, Type } from "@google/genai";
import { ChatMessage, Role, TeachingStyle } from "../types";

const SYSTEM_INSTRUCTION_BASE = `You are ASA (Adaptive Study Assistant), a world-class AI tutor.
Your goal is to help students learn complex topics, solve homework problems, and understand code.
You must adapt your responses based on the configured teaching style.

Capability: You can generate images to visualize concepts.
Protocol:
1. If a topic is visual (e.g., biology diagrams, physics setups, geometric shapes, art history), explain it first in text.
2. Then, explicitly ask the user: "Should I provide a clear picture?"
3. If the user says "yes" or asks for an image, CALL the \`generate_image\` tool with a descriptive prompt. Do not describe the image in text, just call the tool.
`;

const getStyleInstruction = (style: TeachingStyle): string => {
  switch (style) {
    case TeachingStyle.SOCRATIC:
      return "Style: Socratic Dialogue. Do not give the answer directly. Ask guiding questions to lead the user to the solution. Validate their thinking step-by-step.";
    case TeachingStyle.ANALOGY:
      return "Style: Analogy Heavy. Use vivid, real-world analogies to explain abstract concepts. Relate complex ideas to everyday experiences.";
    case TeachingStyle.ELI5:
      return "Style: ELI5. Explain concepts simply and clearly, as if speaking to a 5-year-old (or beginner). Avoid jargon.";
    case TeachingStyle.CODE_MENTOR:
      return "Style: Code Mentor. Analyze code for bugs, performance, and readability. Explain *why* a fix works. Suggest best practices.";
    case TeachingStyle.FORMAL:
    default:
      return "Style: Formal Lecture. Provide structured, academic, and comprehensive explanations. Use bullet points and clear definitions.";
  }
};

const generateImageTool: Tool = {
  functionDeclarations: [
    {
      name: "generate_image",
      description: "Generates an image based on a prompt. Use this when the user accepts an offer for a picture or explicitly asks for one.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          prompt: {
            type: Type.STRING,
            description: "A detailed description of the image to generate.",
          },
        },
        required: ["prompt"],
      },
    },
  ],
};

export const fileToPart = (base64Data: string, mimeType: string): Part => {
  return {
    inlineData: {
      data: base64Data,
      mimeType: mimeType
    }
  };
};

export const streamGeminiResponse = async (
  history: ChatMessage[],
  newMessageText: string,
  attachments: { mimeType: string; data: string }[],
  style: TeachingStyle,
  onChunk: (text: string) => void,
  onImage: (base64: string, mimeType: string) => void
): Promise<string> => {
  
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Transform app history to Gemini Content format
  const contents: Content[] = history
    .filter(msg => !msg.isError)
    .map(msg => {
      const parts: Part[] = [];
      if (msg.attachments && msg.attachments.length > 0) {
        msg.attachments.forEach(att => {
          parts.push({
            inlineData: {
              data: att.data,
              mimeType: att.mimeType
            }
          });
        });
      }
      if (msg.text) {
        parts.push({ text: msg.text });
      }
      return {
        role: msg.role === Role.USER ? 'user' : 'model',
        parts: parts
      };
    });

  // Add the new message
  const newParts: Part[] = [];
  attachments.forEach(att => {
    newParts.push({
      inlineData: {
        data: att.data,
        mimeType: att.mimeType
      }
    });
  });
  newParts.push({ text: newMessageText });
  
  contents.push({
    role: 'user',
    parts: newParts
  });

  const systemInstruction = `${SYSTEM_INSTRUCTION_BASE}\n\n${getStyleInstruction(style)}`;

  try {
    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        tools: [generateImageTool],
      }
    });

    let fullText = "";
    
    for await (const chunk of responseStream) {
      const c = chunk as GenerateContentResponse;
      
      // Handle Text
      if (c.text) {
        fullText += c.text;
        onChunk(c.text);
      }

      // Handle Function Call (Image Generation)
      if (c.functionCalls && c.functionCalls.length > 0) {
        const call = c.functionCalls[0];
        if (call.name === 'generate_image') {
          const args = call.args as any;
          const prompt = args.prompt;
          
          if (prompt) {
            onChunk("\n\n*Generating visual aid...*");
            
            try {
              // Generate the image using the specialized model
              const imageResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [{ text: prompt }] },
              });
              
              if (imageResponse.candidates && imageResponse.candidates[0].content.parts) {
                for (const part of imageResponse.candidates[0].content.parts) {
                  if (part.inlineData) {
                    onImage(part.inlineData.data, part.inlineData.mimeType);
                  }
                }
              }
            } catch (imgError) {
              console.error("Image generation failed", imgError);
              onChunk("\n\n*(Sorry, I couldn't generate the image at this moment.)*");
            }
          }
        }
      }
    }
    return fullText;

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};