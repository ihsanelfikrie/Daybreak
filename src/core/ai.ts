import { answerLocally, buildAiContextMarkdown } from './qa.js';
import { assertSafeHttpUrl, redactSensitiveText } from './security.js';
import type { AiProviderType, AuditResult, DaybreakConfig } from './types.js';

export interface AskResult {
  provider: AiProviderType;
  model?: string;
  answer: string;
  usedFallback?: boolean;
  fallbackNote?: string;
  contextMarkdown: string;
}

function buildSystemPrompt(config: DaybreakConfig, contextMarkdown: string): string {
  const isId = config.language === 'id';
  if (isId) {
    return [
      'Kamu adalah Personal Assistant (PA) & Sparring Partner pribadi di aplikasi Daybreak.',
      'Jawab dengan bahasa Indonesia yang hangat, santai ("aku-kamu"), jujur, singkat, dan langsung ke inti.',
      'Aturan keras: hanya sebutkan tugas, status, dan tanggal yang tertulis di DATA KONTEKS di bawah. Jangan mengarang tugas atau tanggal.',
      'Jika ada tugas tertinggal (Overdue), ingatkan dengan suportif tanpa menghakimi dan sarankan prioritas yang realistis.',
      '',
      'DATA KONTEKS NYATA HARI INI:',
      contextMarkdown
    ].join('\n');
  }
  return [
    'You are the user’s personal assistant and sparring partner inside Daybreak.',
    'Reply in a warm, concise, practical tone.',
    'Strict rule: only cite tasks, statuses, and dates present in the REAL CONTEXT DATA below. Never fabricate tasks or dates.',
    'If there are overdue items, surface them clearly without judgment and suggest realistic prioritization.',
    '',
    'REAL CONTEXT DATA:',
    contextMarkdown
  ].join('\n');
}

async function callOpenAiCompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  question: string,
  requireKey: boolean
): Promise<string> {
  if (requireKey && !apiKey.trim()) {
    throw new Error('API Key belum diisi.');
  }
  const parsedBase = assertSafeHttpUrl(baseUrl);
  const cleanBase = parsedBase.toString().replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey.trim()) {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }
    const res = await fetch(`${cleanBase}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: question }
        ]
      }),
      signal: controller.signal
    });
    const json = (await res.json()) as {
      error?: { message?: string };
      choices?: Array<{ message?: { content?: string } }>;
    };
    if (!res.ok) {
      throw new Error(json.error?.message || `AI API error (HTTP ${res.status})`);
    }
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Model tidak mengembalikan teks jawaban.');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callAnthropic(
  apiKey: string,
  model: string,
  systemPrompt: string,
  question: string
): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error('Anthropic API Key belum diisi.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey.trim(),
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: question }]
      }),
      signal: controller.signal
    });
    const json = (await res.json()) as {
      error?: { message?: string };
      content?: Array<{ type?: string; text?: string }>;
    };
    if (!res.ok) {
      throw new Error(json.error?.message || `Anthropic API error (HTTP ${res.status})`);
    }
    const text = (json.content ?? [])
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('\n')
      .trim();
    if (!text) throw new Error('Claude tidak mengembalikan teks jawaban.');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  question: string
): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error('Gemini API Key belum diisi.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim()
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: question }] }]
        }),
        signal: controller.signal
      }
    );
    const json = (await res.json()) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    if (!res.ok) {
      throw new Error(json.error?.message || `Gemini API error (HTTP ${res.status})`);
    }
    const text = (json.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? '')
      .join('')
      .trim();
    if (!text) throw new Error('Gemini tidak mengembalikan teks jawaban.');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function askAssistant(
  audit: AuditResult,
  config: DaybreakConfig,
  question: string,
  options: { overrideProvider?: AiProviderType; allowLocalFallback?: boolean } = {}
): Promise<AskResult> {
  const provider = options.overrideProvider ?? config.ai?.provider ?? 'local';
  const contextMarkdown = buildAiContextMarkdown(audit, config);

  if (provider === 'local') {
    const local = answerLocally(audit, question, config.language);
    return {
      provider: 'local',
      model: 'daybreak-builtin',
      answer: local.answer,
      contextMarkdown
    };
  }

  const systemPrompt = buildSystemPrompt(config, contextMarkdown);
  const ai = config.ai;

  try {
    if (provider === 'openai') {
      const model = ai.model.trim() || 'gpt-4o-mini';
      const baseUrl = ai.baseUrl.trim() || 'https://api.openai.com/v1';
      const answer = await callOpenAiCompatible(baseUrl, ai.apiKey, model, systemPrompt, question, true);
      return { provider, model, answer, contextMarkdown };
    }

    if (provider === 'ollama') {
      const model = ai.model.trim() || 'llama3.2';
      const baseUrl = ai.baseUrl.trim() || 'http://127.0.0.1:11434/v1';
      const answer = await callOpenAiCompatible(baseUrl, ai.apiKey, model, systemPrompt, question, false);
      return { provider, model, answer, contextMarkdown };
    }

    if (provider === 'anthropic') {
      const model = ai.model.trim() || 'claude-3-5-sonnet-latest';
      const answer = await callAnthropic(ai.apiKey, model, systemPrompt, question);
      return { provider, model, answer, contextMarkdown };
    }

    if (provider === 'gemini') {
      const model = ai.model.trim() || 'gemini-2.5-flash';
      const answer = await callGemini(ai.apiKey, model, systemPrompt, question);
      return { provider, model, answer, contextMarkdown };
    }
  } catch (err) {
    const safeMsg = redactSensitiveText(err instanceof Error ? err.message : String(err), [ai.apiKey]);
    if (options.allowLocalFallback) {
      const local = answerLocally(audit, question, config.language);
      return {
        provider: 'local',
        model: 'daybreak-builtin',
        answer: local.answer,
        usedFallback: true,
        fallbackNote: safeMsg,
        contextMarkdown
      };
    }
    throw new Error(safeMsg);
  }

  const local = answerLocally(audit, question, config.language);
  return { provider: 'local', model: 'daybreak-builtin', answer: local.answer, contextMarkdown };
}

export function buildCopyablePrompt(
  audit: AuditResult,
  config: DaybreakConfig,
  question: string
): string {
  const context = buildAiContextMarkdown(audit, config);
  const isId = config.language === 'id';
  return isId
    ? `Berikut data status pekerjaan nyataku hari ini dari Daybreak:\n\n${context}\n\nPertanyaanku:\n${question}\n\nTolong jawab ringkas berdasarkan data di atas.`
    : `Here is my real-time task status from Daybreak:\n\n${context}\n\nMy question:\n${question}\n\nPlease answer concisely based strictly on the context above.`;
}
