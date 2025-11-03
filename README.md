# Image Vision Query System

A powerful image processing and search system using OCR, AI captioning, and vector similarity search.

## Features

- 🔍 **OCR Text Extraction** - Extract text from images using Tesseract.js
- 🤖 **AI Captioning** - Generate descriptions using Google Gemini Vision (gemini-1.5-flash)
- 🔎 **Semantic Search** - Query images using natural language
- 🎨 **Clean UI** - Beautiful black & white interface
- ⚡ **Real-time Updates** - WebSocket-based progress tracking
- 📦 **Batch Processing** - Process thousands of images efficiently with smart batching

## Setup

1. **Install Dependencies**
```bash
bun install
```

2. **Environment Variables**
Create a `.env` file with:
```env
UPSTASH_VECTOR_REST_URL=your_upstash_vector_url
UPSTASH_VECTOR_REST_TOKEN=your_upstash_vector_token
GEMINI_API_KEY=your_google_gemini_api_key
```

Get your Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey)

3. **Prepare Images**
Place your images in `./data/` folder named as `20056.jpg` to `24334.jpg`

## Usage

1. **Start the Server**
```bash
bun run index.ts
```

2. **Open Browser**
Navigate to `http://localhost:3000`

3. **Process Images**
- Click "Start Processing" to extract text and captions from all images
- Watch real-time progress updates
- Images are automatically upserted to Upstash Vector DB

4. **Search Images**
- Enter natural language queries (e.g., "a person wearing glasses")
- Adjust the number of results (Top K)
- View matching images instantly

## Architecture

```
├── index.ts              # Main server & HTTP handlers
├── service/
│   ├── metadata.service.ts   # OCR & caption extraction
│   └── vector.service.ts     # Upstash vector operations
├── types/
│   └── metaData.types.ts     # TypeScript interfaces
├── config/
│   ├── env.config.ts         # Environment configuration
│   └── vector.config.ts      # Upstash client setup
└── data/                     # Image storage directory
```

## API Endpoints

### POST `/api/process`
Start processing all images in the data directory

### POST `/api/query`
```json
{
  "query": "search query",
  "topK": 5
}
```
Returns array of matching image URLs

### GET `/images/:filename`
Serve image files from data directory

### WebSocket `/ws`
Real-time processing status updates

## Technologies

- **Bun** - Fast JavaScript runtime
- **Tesseract.js** - OCR engine
- **Google Gemini** - AI image captioning with gemini-2.0-flash model
- **Upstash Vector** - Vector similarity search
- **TypeScript** - Type safety

## Performance

- Batch processing with parallel OCR and captioning
- Smart batching: processes 100 images then upserts (with 100 records per batch to Upstash)
- 1-second cooldown between images to avoid rate limits
- WebSocket for real-time updates without polling
- Optimized image serving

This project was created using `bun init` in bun v1.3.0. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
