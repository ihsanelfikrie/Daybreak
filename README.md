# Daybreak

**Local-first, cross-OS personal assistant & reminder hub.**  
Paste your Notion, Google Sheet, iCal (`.ics`), or JSON links in a clean web setup wizard — and receive daily backlog audits & deadline nudges on WhatsApp, Telegram, or Desktop Notifications.

No manual database ID hunting. No editing source code. 100% local on Windows, macOS, and Linux.

📘 **[Baca Panduan Lengkap Aplikasi, Setup, Fitur, & Keamanan (Bahasa Indonesia) -> PANDUAN_LENGKAP.md](./PANDUAN_LENGKAP.md)**

---

## Why Daybreak?

Most reminder scripts require editing hardcoded tokens, hunting 32-character database IDs, or maintaining separate Python + Node environments. **Daybreak** bundles everything into one lightweight Node.js package with a browser-based Setup Wizard:

1. **Instant Try & Paste-Link Connectors:**
   - **1-Click Demo Mode:** Try the full dashboard, shortcuts, and quick actions immediately with sample tasks before linking any account.
   - **Notion (Connect or Auto-Create DB):** Paste your Integration Token + database URL—or paste any blank Notion Page URL and click **Auto-Create Notion DB** to scaffold a ready-to-use tracker automatically.
   - **Google Sheets:** Paste a shared Google Sheet link (`Anyone with the link`). Daybreak parses headers, previews date parsing, and lets you map columns from dropdowns.
   - **iCal (`.ics` / `webcal://`):** Connect Google Calendar, Apple Calendar, or university feeds.
   - **JSON Endpoint:** Connect any REST/JSON feed with automatic array & key detection.
2. **Two-Way Quick Actions & Interactive Bots:**
   - Mark tasks **✓ Done** or postpone **`+1d` Tomorrow** directly from Daybreak task cards (syncs live to Notion and Demo mode).
   - Chat directly with your WhatsApp or Telegram bot using `/sudah` (`/done`), `/belum` (`/todo`), `/kerja` (`/working`), `/tertinggal` (`/overdue`), `/prioritas`, `/sync`, or free questions.
3. **Night-Owl Workday Rollover:** Set when *your* day rolls over (e.g., `06:00` instead of `00:00`) so late-night work sessions don't prematurely mark today's tasks as overdue.
4. **Smart Priority Bucketing:** Separates **Overdue Backlog (`H+X`)**, **Today's Focus**, **Upcoming Radar (`H-1..H-N`)**, and **Fast-Track / Urgent** items (detecting tight turnaround between submission date and due date).
5. **Multi-Channel Nudges & Cross-OS Autostart:**
   - **WhatsApp (Local Baileys):** Scan QR directly inside the Web UI.
   - **Telegram Bot:** Paste bot token + 1-click auto-detect Chat ID.
   - **Native Desktop Notifications + 1-Click Autostart:** Works on macOS (`LaunchAgent`), Windows (`Startup VBS`), and Linux (`systemd --user`).
6. **AI-Agent & MCP Integration:** Generates clean `daily_focus.json`, `daily_focus.txt`, and `context.md`, plus **1-Click MCP Auto-Install** for **Claude Desktop**, **Cursor**, **Claude Code**, and **Codex CLI**.

---

## Quick Start (< 5 Minutes)

### Requirements
- [Node.js](https://nodejs.org/) **v20 or newer** (Windows, macOS, or Linux)

### Option A — Run via Clone (Recommended during v0.1)
```bash
git clone https://github.com/ihsanelfikrie/Daybreak.git
cd Daybreak
npm install
npm run build
npm start
```

### Option B — Global CLI / `npx`
```bash
npm install -g daybreak-pa
daybreak
```

Your browser will automatically open **`http://localhost:3456`** with the guided Setup Wizard (supports both **Indonesia (`ID`)** and **English (`EN`)**).

---

## CLI Commands

| Command | Description |
| :--- | :--- |
| `daybreak` | Start Web UI (`http://localhost:3456`) + background scheduler |
| `daybreak --audit` | Sync all links once, save `daily_focus.json`/`.txt`, print summary, exit |
| `daybreak --ask "<q>"` | Ask Daybreak about today's done, unfinished, in-progress, or overdue tasks |
| `daybreak --mcp` | Run as a local stdio MCP server for Antigravity, Claude, Codex, or Cursor |
| `daybreak --send` | Sync and immediately dispatch enabled notifications, then exit |
| `daybreak --daemon` | Run scheduler + Web API headlessly without opening a browser |
| `daybreak --autostart <on\|off\|status>` | Enable, disable, or check login autostart (`LaunchAgent` / `Startup VBS` / `systemd`) |
| `daybreak --port 4000` | Use a custom port |
| `daybreak --token <secret>` | Protect Web UI & `/api/*` endpoints with an access token |

### Ask Daybreak & Bring Your Own AI (Antigravity, Claude, Codex, ChatGPT, Ollama)
- **Built-in Quick Shortcuts:** Click shortcuts directly on the dashboard (*"What have I finished today?"*, *"What is still left?"*, *"What am I working on?"*, *"What tasks are overdue?"*) — works free and offline out of the box.
- **Connect Inside App:** Open the **AI & MCP** tab to connect **OpenAI / ChatGPT / OpenRouter**, **Anthropic Claude**, **Google Gemini**, or local **Ollama**.
- **Connect via MCP (`daybreak --mcp`):** Copy ready-made MCP configs or use **1-Click Auto-Install** (with automatic `.daybreak.bak` backups) in the **AI & MCP** tab for **Claude Desktop**, **Cursor**, **Claude Code**, and **Codex CLI** (plus copy-ready JSON for **Antigravity**).
- **Zero-API Copy Prompt:** Click **Copy for AI Chat** next to any question to copy a grounded snapshot + question ready to paste into ChatGPT/Claude/Antigravity web chats.

### Environment Variables
- `DAYBREAK_HOME` — Custom directory for `config.json`, `state.json`, `wa_auth/`, and `daily_focus.*` (default: `~/.daybreak`)
- `DAYBREAK_PORT` — Web UI port (default: `3456`)
- `DAYBREAK_HOST` — Bind address (default: `127.0.0.1`; set `0.0.0.0` inside Docker)
- `DAYBREAK_ACCESS_TOKEN` — Optional access token to lock Web UI & `/api/*` behind `HttpOnly` HMAC-signed cookie or Bearer auth (strongly recommended if binding `0.0.0.0`)
- `DAYBREAK_BLOCK_PRIVATE_FETCH` — Set to `1` to block remote connectors from accessing private/loopback IP ranges

---

## How to Connect Sources (Just Paste Links)

### 1. Notion Database
1. Visit [notion.so/my-integrations](https://www.notion.so/my-integrations), click **New integration**, and copy your token (`ntn_...` or `secret_...`).
2. Open your Notion Database, click **`...`** (top-right) -> **Connections** -> select your integration.
3. Copy the database URL (or page URL containing the database) and paste it into Daybreak's **Link Connectors** tab -> click **Inspect Link**.

### 2. Google Sheet
1. Set your sheet's sharing to **Anyone with the link (Viewer)**.
2. Copy the browser URL (`https://docs.google.com/spreadsheets/d/.../edit#gid=...`) and paste it into Daybreak -> click **Inspect Link** -> pick your Title, Date, and Status columns.

### 3. WhatsApp vs Telegram Note
- **WhatsApp** uses `@whiskeysockets/baileys` locally (unofficial WhatsApp Web protocol). It requires no cloud server or API fees, though sessions may occasionally ask for a QR re-scan.
- **Telegram Bot** uses the official Bot API — zero re-scanning needed and ideal if you run Daybreak 24/7 on a homelab or Docker.

---

## Running with Docker (Optional 24/7 Self-Host)

```bash
docker build -t daybreak .
docker run -d \
  --name daybreak \
  -p 3456:3456 \
  -v daybreak_data:/data \
  daybreak
```
Then open `http://localhost:3456`.

---

## Privacy & Security

- Zero telemetry, zero external backend.
- Config, Notion tokens, and WhatsApp session keys stay strictly inside `~/.daybreak/` (`0700` dir / `0600` files on POSIX).
- Secret masking (`••••xxxx`) prevents saved tokens & API keys from leaking over `/api/status` or config responses, and sensitive tokens are automatically redacted from error messages.
- Strict security headers (`Content-Security-Policy` with `script-src 'self'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`), anti-CSRF `Origin`/`Referer` + DNS-rebinding `Host` guards, symlink-safe static serving, SSRF/redirect URL validation, prototype-pollution stripping, task URL `http(s):` sanitization, and optional `DAYBREAK_ACCESS_TOKEN` authentication.

---

## Contributing

Contributions are welcome! Whether it's a new connector (Linear, Trello, Todoist, GitHub Issues) or UI improvement, read [CONTRIBUTING.md](./CONTRIBUTING.md) to get started.

## License

MIT © [Muhammad Nur Ihsan (@ihsanelfikrie_)](https://github.com/ihsanelfikrie)
