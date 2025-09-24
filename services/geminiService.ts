import { GoogleGenAI, Modality } from "@google/genai";
import { EditResult } from '../types';

/**
 * Edits an image using a text prompt with the gemini-2.5-flash-image-preview model.
 * @param base64Data The base64 encoded image data (without the data:mime/type;base64, prefix).
 * @param mimeType The MIME type of the image (e.g., 'image/jpeg').
 * @param prompt The text prompt describing the desired edit.
 * @returns A promise that resolves to an EditResult object containing the new image and any text response.
 */
export async function editImage(
  base64Data: string,
  mimeType: string,
  prompt: string
): Promise<EditResult> {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image-preview',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
        responseModalities: [Modality.IMAGE, Modality.TEXT],
      },
    });

    let editedImageBase64: string | null = null;
    let responseText: string | null = null;
    
    if (response.candidates && response.candidates.length > 0) {
        for (const part of response.candidates[0].content.parts) {
            if (part.text) {
              responseText = part.text;
            } else if (part.inlineData) {
              // The API returns raw base64, so we prepend the data URL prefix for display
              editedImageBase64 = `data:image/png;base64,${part.inlineData.data}`;
            }
        }
    } else {
        throw new Error("No candidates returned from the API.");
    }

    return { imageBase64: editedImageBase64, text: responseText };

  } catch (error) {
    console.error("Error editing image with Gemini API:", error);
    if (error instanceof Error) {
        throw new Error(`Failed to edit image: ${error.message}`);
    }
    throw new Error("An unknown error occurred during image editing.");
  }
}

/**
 * Generates a creative edit prompt for an image using the gemini-2.5-flash model.
 * @param base64Data The base64 encoded image data.
 * @param mimeType The MIME type of the image.
 * @returns A promise that resolves to a string containing the generated prompt.
 */
export async function generateEditPrompt(
  base64Data: string,
  mimeType: string
): Promise<string> {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const metaPrompt = `Analyze this image and suggest a creative and fun edit. Respond with only a short, concise prompt for an image editing AI (e.g., 'add a superhero cape', 'make it look like a vintage photograph'). Do not add quotation marks or any other explanatory text.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          },
          {
            text: metaPrompt,
          },
        ],
      },
    });
    
    const generatedText = response.text.trim();
    if (!generatedText) {
      throw new Error("The model returned an empty prompt.");
    }

    return generatedText;

  } catch (error) {
    console.error("Error generating prompt with Gemini API:", error);
    if (error instanceof Error) {
        throw new Error(`Failed to generate prompt: ${error.message}`);
    }
    throw new Error("An unknown error occurred while generating a prompt.");
  }
}