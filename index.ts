import { metaService } from './service/metadata.service';
import { vectorService } from './service/vector.service';
import type { ImageData, IndexData, ProcessingStatus } from './types/metaData.types';
import { measureAsyncExecutionTime } from './utils/query.utils';
import { existsSync } from 'fs';
import { join } from 'path';

const DATA_DIR = './data';
const START_IMAGE = 20056;
const END_IMAGE = 24334;

const clients = new Set<any>();

//process images for caption and ocr text
async function processImages(onProgress?: (status: ProcessingStatus) => void): Promise<void> {
    const total = END_IMAGE - START_IMAGE + 1;
    let processed = 0;
    const batchData: IndexData[] = [];

    console.log(`Starting to process ${total} images...`);

    for (let i = START_IMAGE; i <= END_IMAGE; i++) {
        const imagePath = join(DATA_DIR, `${i}.jpg`);

        if (!existsSync(imagePath)) {
            console.log(`Skipping ${i}.jpg - file not found`);
            continue;
        }

        try {
            console.log(`Processing image ${i}.jpg...`);


            //get ocr and caption text 
            const [ocrText, caption] = await measureAsyncExecutionTime(
                async () => await Promise.all([
                    metaService.extractText(imagePath),
                    metaService.extractCaption(imagePath)
                ]),
                `Image ${i} - OCR & Caption`
            );

            //imageData
            const combinedData: ImageData = {
                description: caption,
                ocrText
            }

            const firstWord = caption?.split(' ')[0];
            batchData.push({
                id: `image-${i}`,
                data: JSON.stringify(combinedData),
                metadata: {
                    imageUrl: `${i}.jpg`,
                    tags: firstWord ? [firstWord] : []
                }
            });

            // if (batchData.length >= 10) {
            //     //upserting all the images
            //     await measureAsyncExecutionTime(
            //         async () => await vectorService.upsertImageMetaData(batchData),
            //         `Upserting ${batchData.length} images`
            //     );
            //     batchData.length = 0; 
            // }

            processed++;

            if (onProgress) {
                onProgress({
                    current: processed,
                    total,
                    status: 'processing',
                    message: `Processed ${i}.jpg`
                });
            }

            //cooldown to avoid rate limits
            await new Promise(res => setTimeout(res, 1000));

        } catch (error) {
            console.error(`Error processing ${i}.jpg:`, error);
        }
    }

    if (batchData.length > 0) {
        //upserting all the images
        await measureAsyncExecutionTime(
            async () => await vectorService.upsertImageMetaData(batchData),
            `Upserting ${batchData.length} images`
        );
        console.log(`Upserted ${batchData.length} images`);
    }

    if (onProgress) {
        onProgress({
            current: processed,
            total,
            status: 'completed',
            message: 'All images processed successfully'
        });
    }

    console.log(`Completed processing ${processed} images`);
}


//query images using natural lang
async function queryImages(query: string, topK: number = 5): Promise<string[]> {
    console.log(`Querying for: "${query}"`);
    const results = await measureAsyncExecutionTime(
        async () => await vectorService.querySimilarImages(topK, query),
        `Vector search for "${query}" (top ${topK})`
    );
    const imageUrls = results.map(r => r.imageUrl);
    console.log(`Found ${imageUrls.length} similar images`);
    return imageUrls;
}

// HTTP Server
const server: any = Bun.serve({
    port: 3000,
    async fetch(req): Promise<Response | undefined> {
        const url = new URL(req.url);

        // CORS headers
        const headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
        };

        if (req.method === 'OPTIONS') {
            return new Response(null, { headers });
        }

        // Serve HTML interface
        if (url.pathname === '/') {
            return new Response(HTML_CONTENT, {
                headers: { ...headers, 'Content-Type': 'text/html' }
            });
        }

        // Process images endpoint
        if (url.pathname === '/api/process' && req.method === 'POST') {
            // Start processing in background
            processImages((status) => {
                // Broadcast to all connected WebSocket clients
                const message = JSON.stringify(status);
                clients.forEach(client => {
                    try {
                        client.send(message);
                    } catch (e) {
                        clients.delete(client);
                    }
                });
            }).catch(console.error);

            return new Response(JSON.stringify({ message: 'Processing started' }), {
                headers: { ...headers, 'Content-Type': 'application/json' }
            });
        }

        // Query images endpoint
        if (url.pathname === '/api/query' && req.method === 'POST') {
            const body = await req.json() as { query: string, topK?: number };
            const results = await queryImages(body.query, body.topK || 5);
            return new Response(JSON.stringify({ results }), {
                headers: { ...headers, 'Content-Type': 'application/json' }
            });
        }

        // Serve image files
        if (url.pathname.startsWith('/images/')) {
            const filename = url.pathname.replace('/images/', '');
            const imagePath = join(DATA_DIR, filename);

            if (existsSync(imagePath)) {
                const file = Bun.file(imagePath);
                return new Response(file, {
                    headers: { ...headers, 'Content-Type': 'image/jpeg' }
                });
            }
            return new Response('Image not found', { status: 404, headers });
        }

        // WebSocket upgrade for real-time updates
        if (url.pathname === '/ws') {
            const success: boolean = server.upgrade(req);
            return success ? undefined : new Response('WebSocket upgrade failed', { status: 500 });
        }

        return new Response('Not found', { status: 404, headers });
    },
    websocket: {
        open(ws) {
            clients.add(ws);
        },
        close(ws) {
            clients.delete(ws);
        },
        message() { }
    }
});

console.log(`Server running at http://localhost:${server.port}`);

const HTML_CONTENT = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Image Vision Query</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
            background: #fff;
            color: #000;
            line-height: 1.6;
        }

        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 40px 20px;
        }

        h1 {
            font-size: 2.5rem;
            font-weight: 700;
            margin-bottom: 10px;
            letter-spacing: -0.5px;
        }

        .subtitle {
            color: #666;
            margin-bottom: 40px;
            font-size: 1.1rem;
        }

        .section {
            border: 2px solid #000;
            padding: 30px;
            margin-bottom: 30px;
            background: #fff;
        }

        .section-title {
            font-size: 1.5rem;
            font-weight: 600;
            margin-bottom: 20px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }

        .button {
            background: #000;
            color: #fff;
            border: 2px solid #000;
            padding: 12px 32px;
            font-size: 1rem;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
            text-transform: uppercase;
            letter-spacing: 1px;
        }

        .button:hover:not(:disabled) {
            background: #fff;
            color: #000;
        }

        .button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }

        .input-group {
            display: flex;
            gap: 10px;
            margin-bottom: 20px;
        }

        input[type="text"] {
            flex: 1;
            padding: 12px 20px;
            border: 2px solid #000;
            font-size: 1rem;
            font-family: inherit;
        }

        input[type="text"]:focus {
            outline: none;
            border-color: #000;
            box-shadow: inset 0 0 0 1px #000;
        }

        .progress {
            background: #f0f0f0;
            border: 2px solid #000;
            height: 40px;
            margin: 20px 0;
            position: relative;
            overflow: hidden;
        }

        .progress-bar {
            background: #000;
            height: 100%;
            transition: width 0.3s;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #fff;
            font-weight: 600;
        }

        .status {
            padding: 15px;
            border: 2px solid #000;
            margin: 20px 0;
            font-family: monospace;
            background: #f9f9f9;
        }

        .results {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
            gap: 20px;
            margin-top: 20px;
        }

        .image-card {
            border: 2px solid #000;
            padding: 0;
            background: #fff;
            transition: transform 0.2s;
        }

        .image-card:hover {
            transform: translateY(-4px);
            box-shadow: 8px 8px 0 #000;
        }

        .image-card img {
            width: 100%;
            height: 250px;
            object-fit: cover;
            display: block;
            border-bottom: 2px solid #000;
        }

        .image-info {
            padding: 15px;
            font-weight: 600;
            text-align: center;
        }

        .loading {
            display: none;
            text-align: center;
            padding: 20px;
            font-size: 1.2rem;
        }

        .loading.active {
            display: block;
        }

        .topk-input {
            width: 80px;
            padding: 12px;
            border: 2px solid #000;
            font-size: 1rem;
            text-align: center;
        }

        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
        }

        .loading.active {
            animation: pulse 1.5s ease-in-out infinite;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Image Vision Query</h1>
        <p class="subtitle">Process images with OCR and AI, then search with natural language</p>

        <!-- Processing Section -->
        <div class="section">
            <h2 class="section-title">01. Process Images</h2>
            <p style="margin-bottom: 20px;">Extract text and captions from images 20056.jpg to 24334.jpg</p>
            <button class="button" id="processBtn" onclick="startProcessing()">
                Start Processing
            </button>
            <div class="progress" style="display: none;" id="progressContainer">
                <div class="progress-bar" id="progressBar">0%</div>
            </div>
            <div class="status" style="display: none;" id="statusBox"></div>
        </div>

        <!-- Query Section -->
        <div class="section">
            <h2 class="section-title">02. Query Images</h2>
            <p style="margin-bottom: 20px;">Search for similar images using natural language</p>
            <div class="input-group">
                <input type="text" id="queryInput" placeholder="e.g., a person wearing glasses, a red car, sunset on the beach...">
                <input type="number" id="topKInput" class="topk-input" value="5" min="1" max="20" placeholder="Top K">
                <button class="button" onclick="searchImages()">Search</button>
            </div>
            <div class="loading" id="loading">Searching...</div>
        </div>

        <!-- Results Section -->
        <div id="resultsSection" style="display: none;">
            <div class="section">
                <h2 class="section-title">Results</h2>
                <div class="results" id="results"></div>
            </div>
        </div>
    </div>

    <script>
        let ws;

        function connectWebSocket() {
            ws = new WebSocket('ws://localhost:3000/ws');
            
            ws.onmessage = (event) => {
                const status = JSON.parse(event.data);
                updateProgress(status);
            };

            ws.onerror = () => {
                console.log('WebSocket disconnected, retrying...');
                setTimeout(connectWebSocket, 3000);
            };
        }

        connectWebSocket();

        async function startProcessing() {
            const btn = document.getElementById('processBtn');
            const progressContainer = document.getElementById('progressContainer');
            const statusBox = document.getElementById('statusBox');

            btn.disabled = true;
            btn.textContent = 'Processing...';
            progressContainer.style.display = 'block';
            statusBox.style.display = 'block';

            try {
                const response = await fetch('http://localhost:3000/api/process', {
                    method: 'POST'
                });
                const data = await response.json();
                statusBox.textContent = data.message;
            } catch (error) {
                statusBox.textContent = 'Error: ' + error.message;
                btn.disabled = false;
                btn.textContent = 'Start Processing';
            }
        }

        function updateProgress(status) {
            const progressBar = document.getElementById('progressBar');
            const statusBox = document.getElementById('statusBox');
            const btn = document.getElementById('processBtn');

            const percentage = Math.round((status.current / status.total) * 100);
            progressBar.style.width = percentage + '%';
            progressBar.textContent = percentage + '%';

            statusBox.textContent = \`Status: \${status.status}\\n\${status.message || ''}\\nProcessed: \${status.current}/\${status.total}\`;

            if (status.status === 'completed' || status.status === 'error') {
                btn.disabled = false;
                btn.textContent = 'Start Processing';
            }
        }

        async function searchImages() {
            const query = document.getElementById('queryInput').value.trim();
            const topK = parseInt(document.getElementById('topKInput').value) || 5;
            const loading = document.getElementById('loading');
            const resultsSection = document.getElementById('resultsSection');
            const resultsDiv = document.getElementById('results');

            if (!query) {
                alert('Please enter a search query');
                return;
            }

            loading.classList.add('active');
            resultsDiv.innerHTML = '';
            resultsSection.style.display = 'none';

            try {
                const response = await fetch('http://localhost:3000/api/query', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ query, topK })
                });

                const data = await response.json();
                loading.classList.remove('active');

                if (data.results && data.results.length > 0) {
                    resultsSection.style.display = 'block';
                    data.results.forEach((imageUrl, index) => {
                        const card = document.createElement('div');
                        card.className = 'image-card';
                        card.innerHTML = \`
                            <img src="http://localhost:3000/images/\${imageUrl}" alt="Result \${index + 1}">
                            <div class="image-info">\${imageUrl}</div>
                        \`;
                        resultsDiv.appendChild(card);
                    });
                } else {
                    resultsDiv.innerHTML = '<p style="text-align: center; padding: 40px;">No results found</p>';
                    resultsSection.style.display = 'block';
                }
            } catch (error) {
                loading.classList.remove('active');
                alert('Error: ' + error.message);
            }
        }

        // Allow Enter key to search
        document.getElementById('queryInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') searchImages();
        });
    </script>
</body>
</html>`;