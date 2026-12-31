import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
type AiProvider = 'gemini' | 'openai' | 'grok';
type AiProviderPref = 'auto' | AiProvider;

const ALL_PROVIDERS: AiProvider[] = ['gemini', 'openai', 'grok'];
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
const OPENAI_MODEL = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
const GROK_MODEL = (process.env.GROK_MODEL || 'grok-3-mini').trim();
const CACHE_TTL_MS = Math.max(0, Number(process.env.AI_CACHE_TTL_MS) || 60 * 60 * 1000);
const MAX_CACHE_ENTRIES = 200;

const SYSTEM_PROMPT =
  'Be brief, grounded, and calm. No hype or medical claims. Benefit titles 2-4 words, descriptions 1 short sentence. Quotes under 22 words (use "Daymark Note" if original). Daily focus: 3-5 word headline, 1-2 short sentences. Respectfully cover health, focus, sleep, dopamine balance, or energy for sensitive self-control habits.';

function getEnvDefaultProvider(): AiProviderPref {
  const raw = (process.env.AI_PROVIDER || 'auto').trim().toLowerCase();
  if (raw === 'gemini' || raw === 'openai' || raw === 'grok') return raw;
  return 'auto';
}

function getProviderKey(provider: AiProvider): string {
  if (provider === 'gemini') return (process.env.GEMINI_API_KEY || '').trim();
  if (provider === 'openai') return (process.env.OPENAI_API_KEY || '').trim();
  return (process.env.GROK_API_KEY || process.env.XAI_API_KEY || '').trim();
}

function getProviderModel(provider: AiProvider): string {
  if (provider === 'gemini') return GEMINI_MODEL;
  if (provider === 'openai') return OPENAI_MODEL;
  return GROK_MODEL;
}

function getProviderLabel(provider: AiProvider): string {
  if (provider === 'gemini') return 'Gemini';
  if (provider === 'openai') return 'ChatGPT';
  return 'Grok';
}

function resolveProviderOrder(requested: AiProviderPref): AiProvider[] {
  const configured = ALL_PROVIDERS.filter((p) => Boolean(getProviderKey(p)));
  if (configured.length === 0) return [];

  const envDefault = getEnvDefaultProvider();
  const preferred = requested !== 'auto' ? requested : envDefault !== 'auto' ? envDefault : null;
  if (preferred && configured.includes(preferred)) {
    return [preferred, ...configured.filter((p) => p !== preferred)];
  }
  return configured;
}

const EXTRA_ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

const insightsCache = new Map<string, {expiresAt: number; data: Record<string, unknown>}>();

function getCached(key: string): Record<string, unknown> | null {
  if (CACHE_TTL_MS === 0) return null;
  const hit = insightsCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    insightsCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCached(key: string, data: Record<string, unknown>): void {
  if (CACHE_TTL_MS === 0) return;
  if (insightsCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = insightsCache.keys().next().value;
    if (oldest) insightsCache.delete(oldest);
  }
  insightsCache.set(key, {expiresAt: Date.now() + CACHE_TTL_MS, data});
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI {
  const apiKey = getProviderKey('gemini');
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in .env or Settings > Secrets.');
    (err as Error & {status?: number}).status = 500;
    throw err;
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function clampString(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, Math.round(num))) : fallback;
}

function isAllowedOrigin(origin: string): boolean {
  return (
    origin === 'https://localhost' ||
    origin === 'http://localhost' ||
    origin === 'capacitor://localhost' ||
    origin.startsWith('http://localhost:') ||
    EXTRA_ALLOWED_ORIGINS.has(origin)
  );
}

function formatApiError(err: unknown, provider?: AiProvider): {status: number; message: string} {
  const e = err as {status?: number; message?: string};
  const raw = e?.message || String(err);
  const label = provider ? getProviderLabel(provider) : 'AI';
  const envKey =
    provider === 'openai'
      ? 'OPENAI_API_KEY'
      : provider === 'grok'
        ? 'GROK_API_KEY'
        : provider === 'gemini'
          ? 'GEMINI_API_KEY'
          : 'AI API key';

  if (
    e?.status === 401 ||
    e?.status === 403 ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.toLowerCase().includes('invalid api key') ||
    raw.toLowerCase().includes('incorrect api key')
  ) {
    return {
      status: e?.status === 401 ? 401 : 403,
      message: `Please check your ${envKey} in .env or Settings > Secrets.`,
    };
  }
  if (e?.status === 429 || raw.includes('RESOURCE_EXHAUSTED') || raw.toLowerCase().includes('rate limit')) {
    return {
      status: 429,
      message: `${label} rate limit reached. Please wait a moment and try again.`,
    };
  }
  if (e?.status === 500 && raw.includes('not configured')) {
    return {status: 500, message: raw};
  }
  return {
    status: e?.status && e.status >= 400 && e.status < 600 ? e.status : 500,
    message: raw || `Failed to generate goal insights with ${label}.`,
  };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim()) as Record<string, unknown>;
    }
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('The AI returned invalid JSON.');
  }
}

async function callGemini(
  prompt: string,
  schemaProperties: Record<string, unknown>,
  requiredFields: string[]
): Promise<Record<string, unknown>> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    system_instruction: SYSTEM_PROMPT,
    generation_config: {thinking_level: 'minimal'},
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: schemaProperties,
        required: requiredFields,
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }
  return extractJsonObject(rawText);
}

async function callOpenAICompatible(params: {
  provider: 'openai' | 'grok';
  endpoint: string;
  apiKey: string;
  model: string;
  prompt: string;
  requestType: 'all' | 'quotes' | 'benefits' | 'daily';
  currentDay: number;
}): Promise<Record<string, unknown>> {
  const shapeParts: string[] = [];
  if (params.requestType === 'all' || params.requestType === 'benefits') {
    shapeParts.push('"benefits": [{"day": 1, "title": "Short title", "description": "One short sentence."}]');
  }
  if (params.requestType === 'all' || params.requestType === 'quotes' || params.requestType === 'daily') {
    shapeParts.push('"quotes": [{"text": "Short quote under 22 words.", "author": "Author or Daymark Note"}]');
  }
  if (params.requestType === 'all' || params.requestType === 'daily') {
    shapeParts.push(
      `"dailyFocus": {"headline": "3-5 word headline for Day ${params.currentDay}", "body": "1-2 short grounded sentences."}`
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const response = await fetch(params.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0.7,
        response_format: {type: 'json_object'},
        messages: [
          {
            role: 'system',
            content: `${SYSTEM_PROMPT} Respond ONLY with a valid JSON object matching: { ${shapeParts.join(', ')} }`,
          },
          {role: 'user', content: params.prompt},
        ],
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as {
      choices?: {message?: {content?: string}}[];
      error?: {message?: string};
    };

    if (!response.ok) {
      const err = new Error(
        data?.error?.message || `${getProviderLabel(params.provider)} request failed (${response.status}).`
      );
      (err as Error & {status?: number}).status = response.status;
      throw err;
    }

    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error(`${getProviderLabel(params.provider)} returned an empty response.`);
    }
    return extractJsonObject(content);
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeInsights(
  parsed: {
    benefits?: {day: number; title: string; description: string}[];
    quotes?: {text: string; author: string}[];
    dailyFocus?: {headline: string; body: string};
  },
  targetDays: number,
  currentDay: number
): Record<string, unknown> {
  return {
    benefits: Array.isArray(parsed.benefits)
      ? parsed.benefits
          .filter((b) => b && typeof b.title === 'string' && b.title.trim())
          .map((b) => ({
            day: clampInt(b.day, 1, targetDays, 1),
            title: clampString(b.title, 80),
            description: clampString(b.description, 220),
          }))
          .sort((a, b) => a.day - b.day)
          .slice(0, 8)
      : undefined,
    quotes: Array.isArray(parsed.quotes)
      ? parsed.quotes
          .filter((q) => q && typeof q.text === 'string' && q.text.trim())
          .map((q) => ({
            text: clampString(q.text, 220),
            author: clampString(q.author, 80) || 'Daymark Note',
          }))
          .slice(0, 6)
      : undefined,
    dailyFocus:
      parsed.dailyFocus &&
      typeof parsed.dailyFocus.headline === 'string' &&
      typeof parsed.dailyFocus.body === 'string'
        ? {
            day: currentDay,
            headline: clampString(parsed.dailyFocus.headline, 80),
            body: clampString(parsed.dailyFocus.body, 280),
          }
        : undefined,
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({limit: '128kb'}));

// CORS for Capacitor Android/iOS shells & configured origins
app.use((req: Request, res: Response, next) => {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const geminiConfigured = Boolean(getProviderKey('gemini'));
  const openaiConfigured = Boolean(getProviderKey('openai'));
  const grokConfigured = Boolean(getProviderKey('grok'));
  res.json({
    ok: true,
    aiConfigured: geminiConfigured || openaiConfigured || grokConfigured,
    defaultProvider: getEnvDefaultProvider(),
    providers: {
      gemini: {configured: geminiConfigured, model: GEMINI_MODEL},
      openai: {configured: openaiConfigured, model: OPENAI_MODEL},
      grok: {configured: grokConfigured, model: GROK_MODEL},
    },
  });
});

app.post('/api/ai/goal-insights', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const title = clampString(req.body?.title, 120);
    if (!title) {
      res.status(400).json({error: 'Goal title is required.'});
      return;
    }

    const description = clampString(req.body?.description, 400);
    const category = clampString(req.body?.category, 60) || 'Custom';
    const mode = req.body?.mode === 'abstain' ? 'abstain' : 'build';
    const targetDays = clampInt(req.body?.targetDays, 1, 3650, 30);
    const currentDay = clampInt(req.body?.currentDay, 1, 3650, 1);
    const requestType =
      req.body?.requestType === 'quotes' ||
      req.body?.requestType === 'benefits' ||
      req.body?.requestType === 'daily'
        ? req.body.requestType
        : 'all';
    const requestedProviderRaw =
      typeof req.body?.provider === 'string' ? req.body.provider.trim().toLowerCase() : 'auto';
    const requestedProvider: AiProviderPref =
      requestedProviderRaw === 'gemini' ||
      requestedProviderRaw === 'openai' ||
      requestedProviderRaw === 'grok'
        ? requestedProviderRaw
        : 'auto';
    const skipCache = Boolean(req.body?.refresh);

    const providerOrder = resolveProviderOrder(requestedProvider);
    if (providerOrder.length === 0) {
      res.status(500).json({
        error:
          'No AI provider API key is configured. Add GEMINI_API_KEY, OPENAI_API_KEY, or GROK_API_KEY to .env or Settings > Secrets.',
      });
      return;
    }

    const cacheKey = `${providerOrder[0]}|${getProviderModel(providerOrder[0])}|${title.toLowerCase()}|${category}|${mode}|${targetDays}|${currentDay}|${requestType}`;
    if (!skipCache) {
      const hit = getCached(cacheKey);
      if (hit) {
        res.json(hit);
        return;
      }
    }

    const modeContext = mode === 'abstain' ? 'breaking a habit' : 'building a daily habit';
    const prompt = [
      `Goal: "${title}" (${category}, ${modeContext}, ${targetDays} days, currently Day ${currentDay}).`,
      description ? `Note: ${description}` : '',
      requestType === 'benefits'
        ? `Return 5-6 short ascending day-by-day benefits from Day 1 to Day ${targetDays}.`
        : requestType === 'quotes'
          ? 'Return 4 short relevant quotes (real authors, or "Daymark Note" if original).'
          : requestType === 'daily'
            ? `Return a brief Day ${currentDay} dailyFocus note plus 3 short relevant quotes.`
            : `Return 5-6 short ascending benefits (Day 1 to ${targetDays}), 4 short quotes, and a brief Day ${currentDay} dailyFocus.`,
    ]
      .filter(Boolean)
      .join(' ');

    const schemaProperties: Record<string, unknown> = {};
    const requiredFields: string[] = [];

    if (requestType === 'all' || requestType === 'benefits') {
      schemaProperties.benefits = {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            day: {type: 'integer'},
            title: {type: 'string'},
            description: {type: 'string'},
          },
          required: ['day', 'title', 'description'],
        },
      };
      requiredFields.push('benefits');
    }

    if (requestType === 'all' || requestType === 'quotes' || requestType === 'daily') {
      schemaProperties.quotes = {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            text: {type: 'string'},
            author: {type: 'string'},
          },
          required: ['text', 'author'],
        },
      };
      requiredFields.push('quotes');
    }

    if (requestType === 'all' || requestType === 'daily') {
      schemaProperties.dailyFocus = {
        type: 'object',
        properties: {
          headline: {type: 'string'},
          body: {type: 'string'},
        },
        required: ['headline', 'body'],
      };
      requiredFields.push('dailyFocus');
    }

    let lastError: {status: number; message: string} | null = null;
    for (const provider of providerOrder) {
      try {
        const parsed =
          provider === 'gemini'
            ? await callGemini(prompt, schemaProperties, requiredFields)
            : await callOpenAICompatible({
                provider,
                endpoint:
                  provider === 'openai'
                    ? 'https://api.openai.com/v1/chat/completions'
                    : 'https://api.x.ai/v1/chat/completions',
                apiKey: getProviderKey(provider),
                model: getProviderModel(provider),
                prompt,
                requestType,
                currentDay,
              });

        const modelUsed = getProviderModel(provider);
        const sanitized = {
          ...sanitizeInsights(
            parsed as {
              benefits?: {day: number; title: string; description: string}[];
              quotes?: {text: string; author: string}[];
              dailyFocus?: {headline: string; body: string};
            },
            targetDays,
            currentDay
          ),
          provider,
          model: modelUsed,
        };

        setCached(cacheKey, sanitized);
        res.json(sanitized);
        return;
      } catch (err) {
        const formatted = formatApiError(err, provider);
        console.warn(`AI provider ${provider} failed:`, formatted.message);
        lastError = formatted;
      }
    }

    const finalErr = lastError || {status: 500, message: 'Failed to generate goal insights.'};
    res.status(finalErr.status).json({error: finalErr.message});
  } catch (err) {
    const formatted = formatApiError(err);
    console.error('AI goal-insights error:', formatted.message);
    res.status(formatted.status).json({error: formatted.message});
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1y',
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Daymark server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
