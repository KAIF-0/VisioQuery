import Tesseract from 'tesseract.js';
import { ENV } from '../config/env.config';
import { readFileSync } from 'fs';
import { model } from '../config/gemini.config';

class MetaService {

    async extractText(imagePath: string): Promise<string> {
        try {
            const { data: { text } } = await Tesseract.recognize(imagePath, "eng");
            return text.trim().replace(/\s+/g, ' ');
        } catch (error) {
            console.error(`Error extracting text from ${imagePath}:`, error);
            return '';
        }
    }

    async extractCaption(imagePath: string): Promise<string> {
        try {
            //image to base64
            const imageBuffer = readFileSync(imagePath);
            const base64Image = imageBuffer.toString('base64');
            const imagePart = {
                inlineData: {
                    data: base64Image,
                    mimeType: 'image/jpeg'
                }
            };

            const prompt = 'Describe this image in one concise sentence.';
            const result = await model.generateContent([prompt, imagePart]);
            const text = result.response.text();

            return text.trim();
        } catch (error) {
            console.error(`Error extracting caption from ${imagePath}:`, error);
            return '';
        }
    }

}

export const metaService = new MetaService();
