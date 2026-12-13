import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type ArrangeOrderMode = 'smart' | 'paste-order' | 'workflow';

export interface ArrangedLinkItem {
  label: string;
  url: string;
}

export interface ArrangeLinksResult {
  items: ArrangedLinkItem[];
  summary: string;
}

const normalizeHttpUrl = (raw: string): string | null => {
  const trimmed = raw.trim().replace(/[),.;]+$/, '');
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
};

const extractDomainLabel = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error(
      'Gemini API key is not configured on the server. Please check Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function arrangeBulkLinksWithAI(
  rawText: string,
  orderMode: ArrangeOrderMode = 'smart',
  allowDuplicates = false
): Promise<ArrangeLinksResult> {
  const cleanedInput = rawText.trim();
  if (!cleanedInput) {
    return { items: [], summary: 'No text provided.' };
  }

  const ai = getGeminiClient();

  const orderInstructions =
    orderMode === 'paste-order'
      ? 'Preserve the EXACT top-to-bottom, left-to-right order in which every URL appears in the input text. Do not reorder.'
      : orderMode === 'workflow'
      ? 'Arrange the extracted links in a logical business workflow sequence (grouping related tools or portals together cleanly).'
      : 'Intelligently arrange the links: if the text contains explicit sequence numbers, step numbers, priorities, or time labels (such as "1.", "Step 2", "First", "Then", "9:00 AM"), sort them in that explicit order. Otherwise, strictly preserve the exact top-to-bottom appearance order.';

  const duplicateRule = allowDuplicates
    ? 'Keep repeated URLs if they appear multiple times in the sequence.'
    : 'Remove duplicate URLs, keeping only the first occurrence in the final sequence.';

  const systemInstruction = [
    'You are a precise URL extractor and organizer for a business auto-link opener app called Click.',
    'Given messy pasted text (such as numbered lists, WhatsApp/Slack messages, emails, CSV rows, markdown links, comma-separated links, or bare domains), extract every valid web link.',
    'Normalize bare domains like "analytics.google.com" to "https://analytics.google.com". Ignore non-http/https schemes and broken text that is not a website link.',
    'For each link, produce a concise, clean human-readable label (2 to 5 words max) taken from surrounding context in the pasted text if available, or derived cleanly from the domain/path.',
    orderInstructions,
    duplicateRule,
    'Return a short 1-sentence summary describing how many links were extracted and how they were arranged.',
  ].join(' ');

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract, clean, label, and arrange the links from the following pasted text:\n\n${cleanedInput}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                description: 'Ordered list of extracted and cleaned links.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: {
                      type: Type.STRING,
                      description: 'Concise, clear label for this link.',
                    },
                    url: {
                      type: Type.STRING,
                      description: 'Normalized valid http or https URL.',
                    },
                  },
                  required: ['label', 'url'],
                },
              },
              summary: {
                type: Type.STRING,
                description: 'Short 1-sentence explanation of how the links were arranged.',
              },
            },
            required: ['items', 'summary'],
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text) as {
        items?: Array<{ label?: string; url?: string }>;
        summary?: string;
      };

      const seen = new Set<string>();
      const validItems: ArrangedLinkItem[] = [];

      for (const rawItem of parsed.items ?? []) {
        if (!rawItem || typeof rawItem.url !== 'string') continue;
        const normalized = normalizeHttpUrl(rawItem.url);
        if (!normalized) continue;

        const key = normalized.toLowerCase();
        if (!allowDuplicates && seen.has(key)) continue;
        seen.add(key);

        const cleanLabel =
          typeof rawItem.label === 'string' && rawItem.label.trim()
            ? rawItem.label.trim().slice(0, 80)
            : extractDomainLabel(normalized);

        validItems.push({
          label: cleanLabel,
          url: normalized,
        });
      }

      return {
        items: validItems,
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : `Arranged ${validItems.length} ${validItems.length === 1 ? 'link' : 'links'}.`,
      };
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.code;
      // Do not retry auth / bad request / quota errors
      if (status === 400 || status === 401 || status === 403 || status === 404 || status === 429) {
        throw err;
      }
      if (attempt === 0) {
        await sleep(500);
      }
    }
  }

  throw lastError;
}
