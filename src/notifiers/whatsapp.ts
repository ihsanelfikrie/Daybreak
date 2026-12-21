import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import {
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeWASocket,
  useMultiFileAuthState,
  type WASocket
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import { getWaAuthDir } from '../core/config.js';

export type WhatsAppConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'qr_ready'
  | 'connected'
  | 'logged_out';

export interface WhatsAppSnapshot {
  state: WhatsAppConnectionState;
  qrDataUrl: string | null;
  userName?: string;
  userId?: string;
  lastError?: string;
  hasSavedSession: boolean;
}

export function formatWhatsAppJid(targetPhone: string, defaultCountryCode = '', selfJid?: string): string {
  const trimmed = targetPhone.trim();
  if (!trimmed) {
    if (!selfJid) {
      throw new Error('Nomor WhatsApp tujuan kosong dan akun sendiri belum terdeteksi.');
    }
    const base = selfJid.split(':')[0].split('@')[0];
    return `${base}@s.whatsapp.net`;
  }
  if (trimmed.includes('@')) {
    return trimmed;
  }
  let digits = trimmed.replace(/\D/g, '');
  const cc = (defaultCountryCode || '').replace(/\D/g, '');
  if (digits.startsWith('0')) {
    if (!cc) {
      throw new Error(
        'Nomor dimulai dengan 0 namun Kode Negara Default kosong. Gunakan format internasional (+62..., +1...) atau isi Kode Negara Default.'
      );
    }
    digits = cc + digits.slice(1);
  } else if (cc === '62' && digits.startsWith('8')) {
    digits = cc + digits;
  }
  return `${digits}@s.whatsapp.net`;
}

export class WhatsAppService extends EventEmitter {
  private sock: WASocket | null = null;
  private state: WhatsAppConnectionState = 'disconnected';
  private qrDataUrl: string | null = null;
  private userName?: string;
  private userId?: string;
  private lastError?: string;
  private connectingPromise: Promise<void> | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private retryAttempt = 0;
  private manualStop = false;

  hasSavedSession(): boolean {
    const credsPath = path.join(getWaAuthDir(), 'creds.json');
    return fs.existsSync(credsPath);
  }

  getSnapshot(): WhatsAppSnapshot {
    return {
      state: this.state,
      qrDataUrl: this.qrDataUrl,
      userName: this.userName,
      userId: this.userId,
      lastError: this.lastError,
      hasSavedSession: this.hasSavedSession()
    };
  }

  private emitUpdate(): void {
    this.emit('update', this.getSnapshot());
  }

  async connect(): Promise<void> {
    if (this.state === 'connected' && this.sock) {
      return;
    }
    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    this.manualStop = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.lastError = undefined;
    this.state = 'connecting';
    this.emitUpdate();

    this.connectingPromise = (async () => {
      try {
        const authDir = getWaAuthDir();
        const { state, saveCreds } = await useMultiFileAuthState(authDir);
        let version: [number, number, number] | undefined;
        try {
          const latest = await fetchLatestBaileysVersion();
          version = latest.version;
        } catch {
          // Use bundled default version if offline/blocked
        }

        const sock = makeWASocket({
          logger: pino({ level: 'silent' }),
          auth: state,
          version,
          browser: ['Daybreak Assistant', 'Chrome', '1.0.0']
        });

        this.sock = sock;
        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', async (update) => {
          const { connection, lastDisconnect, qr } = update;

          if (qr) {
            try {
              this.qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
              this.state = 'qr_ready';
              this.emitUpdate();
            } catch (err) {
              this.lastError = err instanceof Error ? err.message : String(err);
              this.emitUpdate();
            }
          }

          if (connection === 'open') {
            this.qrDataUrl = null;
            this.retryAttempt = 0;
            this.state = 'connected';
            this.userId = sock.user?.id;
            this.userName = sock.user?.name;
            this.lastError = undefined;
            this.emitUpdate();
          } else if (connection === 'close') {
            const errObj = lastDisconnect?.error as
              | { output?: { statusCode?: number }; message?: string }
              | undefined;
            const statusCode = errObj?.output?.statusCode;
            const isLoggedOut = statusCode === DisconnectReason.loggedOut;

            this.sock = null;
            if (this.manualStop) {
              this.state = 'disconnected';
              this.qrDataUrl = null;
              this.emitUpdate();
              return;
            }

            if (isLoggedOut) {
              this.retryAttempt = 0;
              this.state = 'logged_out';
              this.qrDataUrl = null;
              this.userId = undefined;
              this.userName = undefined;
              this.lastError = 'Sesi WhatsApp logout. Silakan scan ulang QR code.';
              this.emitUpdate();
            } else {
              const delayMs = Math.min(60_000, 3_000 * 2 ** Math.min(this.retryAttempt, 4));
              this.retryAttempt += 1;
              this.state = 'connecting';
              this.lastError =
                errObj?.message ||
                `Koneksi terputus (code ${statusCode ?? 'unknown'}), mencoba lagi dalam ${Math.round(delayMs / 1000)}s...`;
              this.emitUpdate();
              if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
              this.reconnectTimer = setTimeout(() => {
                this.reconnectTimer = null;
                if (!this.manualStop && this.state !== 'connected') {
                  void this.connect();
                }
              }, delayMs);
            }
          }
        });
      } finally {
        this.connectingPromise = null;
      }
    })();

    return this.connectingPromise;
  }

  async waitUntilConnected(timeoutMs = 35000): Promise<void> {
    if (this.state === 'connected' && this.sock) {
      return;
    }
    if (!this.hasSavedSession()) {
      throw new Error('WhatsApp belum dihubungkan. Jalankan Daybreak UI dan scan QR code terlebih dahulu.');
    }

    await this.connect();
    if (this.state === 'connected' && this.sock) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.off('update', onUpdate);
        reject(new Error('Timeout menunggu koneksi WhatsApp (35 detik).'));
      }, timeoutMs);

      const onUpdate = (snap: WhatsAppSnapshot) => {
        if (snap.state === 'connected') {
          clearTimeout(timer);
          this.off('update', onUpdate);
          resolve();
        } else if (snap.state === 'logged_out' || snap.state === 'qr_ready') {
          clearTimeout(timer);
          this.off('update', onUpdate);
          reject(new Error('Sesi WhatsApp memerlukan scan QR ulang di halaman Web UI.'));
        }
      };

      this.on('update', onUpdate);
    });
  }

  async sendText(targetPhone: string, defaultCountryCode: string, text: string): Promise<string> {
    await this.waitUntilConnected();
    if (!this.sock) {
      throw new Error('Socket WhatsApp belum siap.');
    }
    const jid = formatWhatsAppJid(targetPhone, defaultCountryCode, this.sock.user?.id);
    const res = await this.sock.sendMessage(jid, { text });
    return res?.key?.id ?? 'sent';
  }

  async disconnect(clearSession = false): Promise<void> {
    this.manualStop = true;
    this.retryAttempt = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.sock) {
      try {
        if (clearSession) {
          await this.sock.logout();
        }
      } catch {
        // Ignore logout errors if already closed
      }
      try {
        this.sock.end(undefined);
      } catch {
        // Ignore end errors
      }
      this.sock = null;
    }

    if (clearSession) {
      const authDir = getWaAuthDir();
      if (fs.existsSync(authDir)) {
        fs.rmSync(authDir, { recursive: true, force: true });
      }
      this.userId = undefined;
      this.userName = undefined;
    }

    this.qrDataUrl = null;
    this.state = 'disconnected';
    this.lastError = undefined;
    this.emitUpdate();
  }
}

export const whatsappService = new WhatsAppService();
