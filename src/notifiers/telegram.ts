export interface TelegramBotInfo {
  id: number;
  username: string;
  firstName: string;
}

export interface DetectedTelegramChat {
  chatId: string;
  label: string;
  type: string;
}

async function callTelegramApi<T>(
  botToken: string,
  method: string,
  body?: Record<string, unknown>
): Promise<T> {
  const token = botToken.trim();
  if (!token) {
    throw new Error('Telegram Bot Token wajib diisi.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
    const json = (await res.json()) as {
      ok?: boolean;
      description?: string;
      result?: T;
    };
    if (!res.ok || !json.ok || json.result === undefined) {
      throw new Error(json.description || `Telegram API error (HTTP ${res.status})`);
    }
    return json.result;
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyTelegramBot(botToken: string): Promise<TelegramBotInfo> {
  const me = await callTelegramApi<{ id: number; username?: string; first_name?: string }>(
    botToken,
    'getMe'
  );
  return {
    id: me.id,
    username: me.username ?? '',
    firstName: me.first_name ?? 'Telegram Bot'
  };
}

export async function detectTelegramChats(botToken: string): Promise<DetectedTelegramChat[]> {
  const updates = await callTelegramApi<
    Array<{
      message?: {
        chat?: { id: number; title?: string; username?: string; first_name?: string; type?: string };
      };
      my_chat_member?: {
        chat?: { id: number; title?: string; username?: string; first_name?: string; type?: string };
      };
    }>
  >(botToken, 'getUpdates', { limit: 25 });

  const seen = new Map<string, DetectedTelegramChat>();
  for (const u of updates) {
    const chat = u.message?.chat ?? u.my_chat_member?.chat;
    if (!chat) continue;
    const chatId = String(chat.id);
    const label =
      chat.title ||
      [chat.first_name, chat.username ? `@${chat.username}` : ''].filter(Boolean).join(' ') ||
      chatId;
    seen.set(chatId, {
      chatId,
      label,
      type: chat.type ?? 'private'
    });
  }

  return Array.from(seen.values()).reverse();
}

function splitTelegramChunks(text: string, maxLen = 3800): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let current = '';
  for (const line of text.split('\n')) {
    if ((current + '\n' + line).length > maxLen) {
      if (current) chunks.push(current);
      current = line;
    } else {
      current = current ? current + '\n' + line : line;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<void> {
  if (!chatId.trim()) {
    throw new Error('Telegram Chat ID belum diisi.');
  }
  const chunks = splitTelegramChunks(text);
  for (const chunk of chunks) {
    await callTelegramApi(botToken, 'sendMessage', {
      chat_id: chatId.trim(),
      text: chunk,
      disable_web_page_preview: true
    });
  }
}
