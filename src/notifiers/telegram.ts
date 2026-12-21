import { loadConfig } from '../core/config.js';
import { redactSensitiveText } from '../core/security.js';
import type { DaybreakConfig } from '../core/types.js';
import { handleIncomingBotQuery } from './bot-handler.js';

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

interface TelegramUpdate {
  update_id: number;
  message?: {
    text?: string;
    chat?: { id: number; title?: string; username?: string; first_name?: string; type?: string };
  };
  my_chat_member?: {
    chat?: { id: number; title?: string; username?: string; first_name?: string; type?: string };
  };
}

async function callTelegramApi<T>(
  botToken: string,
  method: string,
  body?: Record<string, unknown>,
  timeoutMs = 20000,
  externalSignal?: AbortSignal
): Promise<T> {
  const token = botToken.trim();
  if (!token) {
    throw new Error('Telegram Bot Token wajib diisi.');
  }
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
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
      throw new Error(redactSensitiveText(json.description || `Telegram API error (HTTP ${res.status})`, [token]));
    }
    return json.result;
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    throw new Error(redactSensitiveText(raw, [token]));
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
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

function collectChatsFromUpdates(updates: TelegramUpdate[]): DetectedTelegramChat[] {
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

export async function detectTelegramChats(botToken: string): Promise<DetectedTelegramChat[]> {
  if (telegramPoller.isPolling() && telegramPoller.getActiveToken() === botToken.trim()) {
    return telegramPoller.getRecentChats();
  }
  const updates = await callTelegramApi<TelegramUpdate[]>(botToken, 'getUpdates', { limit: 25 });
  return collectChatsFromUpdates(updates);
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

export class TelegramBotPoller {
  private running = false;
  private activeToken = '';
  private offset = 0;
  private recentChats: DetectedTelegramChat[] = [];
  private abortWaitTimer: NodeJS.Timeout | null = null;
  private abortWaitResolve: (() => void) | null = null;
  private pollAbortController: AbortController | null = null;

  isPolling(): boolean {
    return this.running;
  }

  getActiveToken(): string {
    return this.activeToken;
  }

  getRecentChats(): DetectedTelegramChat[] {
    return [...this.recentChats];
  }

  syncWithConfig(config: DaybreakConfig): void {
    const tg = config.notifiers.telegram;
    const shouldRun = Boolean(tg.enabled && tg.botToken.trim() && tg.chatId.trim() && tg.interactiveBot !== false);
    if (!shouldRun) {
      this.stop();
      return;
    }
    if (this.running && this.activeToken === tg.botToken.trim()) {
      return;
    }
    this.stop();
    this.start(tg.botToken.trim());
  }

  private start(token: string): void {
    this.running = true;
    this.activeToken = token;
    void this.pollLoop(token);
  }

  stop(): void {
    this.running = false;
    this.activeToken = '';
    if (this.pollAbortController) {
      this.pollAbortController.abort();
      this.pollAbortController = null;
    }
    if (this.abortWaitTimer) {
      clearTimeout(this.abortWaitTimer);
      this.abortWaitTimer = null;
    }
    if (this.abortWaitResolve) {
      this.abortWaitResolve();
      this.abortWaitResolve = null;
    }
  }

  private async pollLoop(token: string): Promise<void> {
    while (this.running && this.activeToken === token) {
      const cycleAbort = new AbortController();
      this.pollAbortController = cycleAbort;
      try {
        const updates = await callTelegramApi<TelegramUpdate[]>(
          token,
          'getUpdates',
          { timeout: 20, offset: this.offset, allowed_updates: ['message'] },
          30000,
          cycleAbort.signal
        );
        if (!this.running || this.activeToken !== token) break;

        if (updates.length > 0) {
          this.offset = updates[updates.length - 1].update_id + 1;
          const discovered = collectChatsFromUpdates(updates);
          for (const ch of discovered) {
            this.recentChats = [ch, ...this.recentChats.filter((c) => c.chatId !== ch.chatId)].slice(0, 20);
          }

          const config = loadConfig();
          const allowedChatId = config.notifiers.telegram.chatId.trim();

          for (const u of updates) {
            const msg = u.message;
            if (!msg?.text || !msg.chat) continue;
            const incomingChatId = String(msg.chat.id);
            // Strictly answer only the configured authorized chatId
            if (!allowedChatId || incomingChatId !== allowedChatId) continue;

            try {
              const reply = await handleIncomingBotQuery(msg.text);
              await sendTelegramMessage(token, incomingChatId, reply);
            } catch {
              // Ignore single-message reply errors so polling continues cleanly
            }
          }
        }
      } catch {
        if (!this.running) break;
        await new Promise<void>((resolve) => {
          this.abortWaitResolve = resolve;
          this.abortWaitTimer = setTimeout(() => {
            this.abortWaitTimer = null;
            this.abortWaitResolve = null;
            resolve();
          }, 4000);
        });
      }
    }
  }
}

export const telegramPoller = new TelegramBotPoller();
