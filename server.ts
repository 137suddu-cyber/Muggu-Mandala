import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 4 * 1024 * 1024; // ~3 MB decoded image limit

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.post('/api/cleanup-muggu', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
        res.status(400).json({ error: 'Please upload a valid muggu photo first.' });
        return;
      }

      if (imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        res.status(413).json({ error: 'Image is too large. Please try a smaller photo.' });
        return;
      }

      const safeMimeType = typeof mimeType === 'string' && ALLOWED_MIME_TYPES.has(mimeType)
        ? mimeType
        : 'image/jpeg';

      // Strip any accidental data URI prefix
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'AI cleanup is not configured right now. On-device tracing is active.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You analyze photos of traditional South Indian muggu / kolam / rangoli floor art and return precise geometric cleanup parameters for an on-device vector tracer. Never invent details that are not visible. Keep notes concise and practical (under 18 words).',
        input: [
          {
            type: 'image',
            mime_type: safeMimeType,
            data: cleanBase64,
          },
          {
            type: 'text',
            text:
              'Inspect this muggu/kolam photo and estimate: (1) primary radial symmetry fold count (4 or 8), (2) normalized center coordinates centerX and centerY in 0..1 where the muggu pattern center sits, (3) rotationDeg in -45..45 to straighten the main axis vertically/horizontally, (4) thresholdBias in -0.25..0.25 (positive captures fainter chalk lines, negative suppresses noisy floor texture/shadows), (5) smoothing in 0..1 (higher removes hand tremor/roughness), and (6) polarity ("light-on-dark" if bright chalk/powder on dark floor, or "dark-on-light" if dark ink/lines on white paper). Also include a brief tip in note.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              symmetryOrder: { type: 'integer', description: 'Primary symmetry order: 4 or 8.' },
              centerX: { type: 'number', description: 'Normalized horizontal center (0.2 to 0.8).' },
              centerY: { type: 'number', description: 'Normalized vertical center (0.2 to 0.8).' },
              rotationDeg: { type: 'number', description: 'Tilt correction angle in degrees (-45 to 45).' },
              thresholdBias: { type: 'number', description: 'Adaptive threshold adjustment (-0.25 to 0.25).' },
              smoothing: { type: 'number', description: 'Recommended wiggle smoothing (0.1 to 1.0).' },
              polarity: { type: 'string', description: 'light-on-dark or dark-on-light' },
              note: { type: 'string', description: 'Short practical alignment tip (under 18 words).' },
            },
            required: [
              'symmetryOrder',
              'centerX',
              'centerY',
              'rotationDeg',
              'thresholdBias',
              'smoothing',
              'polarity',
              'note',
            ],
          },
        },
        generation_config: {
          thinking_level: 'low',
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI cleanup returned an empty response. Please adjust sliders manually.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const rawOrder = Number(parsed.symmetryOrder);
      const symmetryOrder = rawOrder >= 6 ? 8 : 4;
      const polarity = parsed.polarity === 'dark-on-light' ? 'dark-on-light' : 'light-on-dark';

      res.json({
        symmetryOrder,
        centerX: clampNumber(parsed.centerX, 0.2, 0.8, 0.5),
        centerY: clampNumber(parsed.centerY, 0.2, 0.8, 0.5),
        rotationDeg: clampNumber(parsed.rotationDeg, -45, 45, 0),
        thresholdBias: clampNumber(parsed.thresholdBias, -0.25, 0.25, 0),
        smoothing: clampNumber(parsed.smoothing, 0.1, 1, 0.6),
        polarity,
        note: typeof parsed.note === 'string' ? parsed.note.slice(0, 140) : 'Aligned center, angle, and symmetry.',
      });
    } catch (error: any) {
      const status = Number(error?.status) || 500;
      const message =
        status === 429
          ? 'AI cleanup rate limit reached. Try again shortly or use the on-device sliders.'
          : status === 400 || status === 403
          ? 'AI cleanup could not authenticate. Check GEMINI_API_KEY in Settings > Secrets.'
          : 'AI cleanup is temporarily unavailable. On-device tracing still works offline.';
      console.error('cleanup-muggu error:', error?.message || error);
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-vite-client-ws',
          enforce: 'post',
          transform(code, id) {
            const cleanId = id.split('?')[0].replace(/\\/g, '/');
            if (cleanId.endsWith('/vite/dist/client/client.mjs')) {
              return code
                .replaceAll('await wsTransport.connect(handlers);', 'return;')
                .replace('wsTransport.send(data);', '/* ws disabled */')
                .replace('await wsTransport.disconnect();', '/* ws disabled */')
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;',
                );
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`muggu server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start muggu server:', err);
  process.exit(1);
});
