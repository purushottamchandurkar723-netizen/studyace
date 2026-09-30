import { GoogleGenAI } from '@google/genai';

const MODEL_FALLBACKS = [
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
] as const;

const MAX_PROMPT_LENGTH = 50_000;
const MAX_IMAGE_LENGTH = 14_000_000;

type ChatRequest = {
  prompt?: unknown;
  image?: unknown;
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

function getImagePart(image: string) {
  let mimeType = 'image/png';
  let data = image;

  if (image.startsWith('data:')) {
    const match = image.match(/^data:([^;,]+);base64,(.+)$/s);
    if (!match) {
      throw new Error('INVALID_IMAGE');
    }

    mimeType = match[1];
    data = match[2];
  }

  data = data.replace(/\s/g, '');
  if (!data || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) {
    throw new Error('INVALID_IMAGE');
  }

  return {
    inlineData: {
      mimeType,
      data,
    },
  };
}

function isRetryable(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  const message = error.message.toLowerCase();
  return (
    message.includes('429') ||
    message.includes('503') ||
    message.includes('rate limit') ||
    message.includes('resource_exhausted') ||
    message.includes('unavailable')
  );
}

export default async function chat(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  let body: ChatRequest;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Request body must be valid JSON.' }, 400);
  }

  const { prompt, image } = body;
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return jsonResponse({ error: 'A valid prompt is required.' }, 400);
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return jsonResponse({ error: 'The prompt is too long.' }, 400);
  }
  if (image !== undefined && typeof image !== 'string') {
    return jsonResponse({ error: 'The image must be base64 encoded.' }, 400);
  }
  const imageData = typeof image === 'string' ? image : undefined;
  if (imageData && imageData.length > MAX_IMAGE_LENGTH) {
    return jsonResponse({ error: 'The image is too large.' }, 413);
  }

  const parts: Array<Record<string, unknown>> = [];
  try {
    if (imageData) parts.push(getImagePart(imageData));
  } catch {
    return jsonResponse({ error: 'The image data is invalid.' }, 400);
  }
  parts.push({ text: prompt });

  try {
    const ai = new GoogleGenAI({});
    let lastError: unknown;

    for (const model of MODEL_FALLBACKS) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts }],
        });

        const text = response.text?.trim();
        if (text) return jsonResponse({ text });

        lastError = new Error('EMPTY_AI_RESPONSE');
      } catch (error) {
        lastError = error;
        if (!isRetryable(error)) break;
      }
    }

    console.error('AI Gateway request failed', {
      requestId: req.headers.get('x-nf-request-id') || undefined,
      error: lastError instanceof Error ? lastError.name : 'UnknownError',
    });

    return jsonResponse(
      { error: 'The AI service is temporarily unavailable. Please try again.' },
      503,
    );
  } catch (error) {
    console.error('AI chat function failed to initialize', {
      requestId: req.headers.get('x-nf-request-id') || undefined,
      error: error instanceof Error ? error.name : 'UnknownError',
    });

    return jsonResponse(
      { error: 'The AI service is not configured correctly.' },
      500,
    );
  }
}

export const config = {
  path: '/api/chat',
};
