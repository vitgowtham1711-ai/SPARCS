const http = require('http');
const { createWorker } = require('tesseract.js');

const PORT = Number(process.env.LOCAL_OCR_PORT || 8000);
const OLLAMA_HOST = process.env.OLLAMA_HOST || '127.0.0.1';
const OLLAMA_PORT = Number(process.env.OLLAMA_PORT || 11434);
const OLLAMA_MODEL = process.env.OLLAMA_VISION_MODEL || 'qwen2.5vl:7b';

let workerPromise = null;
function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker('eng', undefined, {
      errorHandler: (err) => {
        console.error('Tesseract worker error:', err);
      },
    }).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught OCR server error (recovered):', err?.message || err);
  workerPromise = null;
});

function callOllamaVision(base64Image) {
  return new Promise((resolve, reject) => {
    const prompt = [
      'You are a parcel shipping label OCR extractor.',
      'Read the parcel label in the image carefully and extract ONLY what is visible.',
      'Return a valid JSON object with these exact keys (use empty string "" if not visible or uncertain):',
      '{',
      '  "extractedName": "",',
      '  "extractedPhone": "",',
      '  "extractedFlatNumber": "",',
      '  "extractedAddress": "",',
      '  "courierCompany": "",',
      '  "trackingNumber": ""',
      '}',
    ].join('\n');

    const payload = JSON.stringify({
      model: OLLAMA_MODEL,
      stream: false,
      format: 'json',
      options: { temperature: 0 },
      messages: [
        {
          role: 'user',
          content: prompt,
          images: [base64Image],
        },
      ],
    });

    const req = http.request(
      {
        hostname: OLLAMA_HOST,
        port: OLLAMA_PORT,
        path: '/api/chat',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: 90000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            if (res.statusCode < 200 || res.statusCode >= 300) {
              reject(new Error(`Ollama HTTP ${res.statusCode}: ${raw}`));
              return;
            }
            const parsed = JSON.parse(raw);
            const content = parsed?.message?.content || '';
            const fields = JSON.parse(content);
            resolve({
              extractedName: String(fields.extractedName || '').trim(),
              extractedPhone: String(fields.extractedPhone || '').trim(),
              extractedFlatNumber: String(fields.extractedFlatNumber || '').trim(),
              extractedAddress: String(fields.extractedAddress || '').trim(),
              courierCompany: String(fields.courierCompany || '').trim(),
              trackingNumber: String(fields.trackingNumber || '').trim(),
            });
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Ollama vision request timed out'));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 'ok',
        service: 'sparcs-local-ocr',
        visionModel: OLLAMA_MODEL,
      })
    );
    return;
  }

  if (req.method === 'POST' && req.url === '/ocr') {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const raw = String(body.imageBase64 || '');
        const base64 = raw.replace(/^data:[^;]+;base64,/, '').trim();
        if (!base64) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'imageBase64 is required' }));
          return;
        }

        // Primary: Ollama qwen2.5vl:7b vision model
        try {
          const fields = await callOllamaVision(base64);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ engine: OLLAMA_MODEL, fields }));
          return;
        } catch (ollamaErr) {
          console.warn(
            `Ollama (${OLLAMA_MODEL}) unavailable, falling back to Tesseract:`,
            ollamaErr?.message || ollamaErr
          );
        }

        // Fallback: Tesseract OCR
        const imageBuffer = Buffer.from(base64, 'base64');
        const worker = await getWorker();
        const {
          data: { text },
        } = await worker.recognize(imageBuffer);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ engine: 'tesseract', text: text || '' }));
      } catch (err) {
        workerPromise = null;
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: err instanceof Error ? err.message : 'OCR processing failed',
          })
        );
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(
    `SPARCS local OCR server listening on http://0.0.0.0:${PORT} (Vision model: ${OLLAMA_MODEL})`
  );
});
