
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ENV } from './env.config';

const genAI = new GoogleGenerativeAI(ENV.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

export { model };