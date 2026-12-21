import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDataDir } from '../core/config.js';

export type McpClientId = 'claude-desktop' | 'cursor' | 'claude-code' | 'codex';

export interface McpClientStatus {
  id: McpClientId;
  name: string;
  configPath: string;
  exists: boolean;
  installed: boolean;
}

function resolveCliEntry(): string {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(__dirname, '../index.js');
}

export function getMcpClientPath(
  clientId: McpClientId,
  platform: NodeJS.Platform = process.platform,
  homeOverride?: string
): string {
  const home = homeOverride || os.homedir();
  switch (clientId) {
    case 'claude-desktop': {
      if (platform === 'darwin') {
        return path.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
      }
      if (platform === 'win32') {
        const appData = homeOverride
          ? path.join(homeOverride, 'AppData', 'Roaming')
          : process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
        return path.join(appData, 'Claude', 'claude_desktop_config.json');
      }
      return path.join(home, '.config', 'Claude', 'claude_desktop_config.json');
    }
    case 'cursor':
      return path.join(home, '.cursor', 'mcp.json');
    case 'claude-code':
      return path.join(home, '.claude.json');
    case 'codex':
      return path.join(home, '.codex', 'config.toml');
  }
}

function isDaybreakConfigured(clientId: McpClientId, filePath: string): boolean {
  if (!fs.existsSync(filePath)) return false;
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (clientId === 'codex') {
      return raw.includes('[mcp_servers.daybreak]');
    }
    const parsed = JSON.parse(raw) as { mcpServers?: Record<string, unknown> };
    return Boolean(parsed.mcpServers && 'daybreak' in parsed.mcpServers);
  } catch {
    return false;
  }
}

export function detectMcpClients(
  platform: NodeJS.Platform = process.platform,
  homeOverride?: string
): McpClientStatus[] {
  const defs: Array<{ id: McpClientId; name: string }> = [
    { id: 'claude-desktop', name: 'Claude Desktop' },
    { id: 'cursor', name: 'Cursor' },
    { id: 'claude-code', name: 'Claude Code' },
    { id: 'codex', name: 'Codex CLI' }
  ];

  return defs.map((d) => {
    const configPath = getMcpClientPath(d.id, platform, homeOverride);
    const parentExists = fs.existsSync(path.dirname(configPath));
    return {
      id: d.id,
      name: d.name,
      configPath,
      exists: fs.existsSync(configPath) || parentExists,
      installed: isDaybreakConfigured(d.id, configPath)
    };
  });
}

export function installMcpForClient(
  clientId: McpClientId,
  options: { platform?: NodeJS.Platform; homeOverride?: string; customPath?: string } = {}
): { configPath: string; backupPath?: string } {
  const configPath = options.customPath || getMcpClientPath(clientId, options.platform, options.homeOverride);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });

  let backupPath: string | undefined;
  if (fs.existsSync(configPath)) {
    backupPath = `${configPath}.daybreak.bak`;
    fs.copyFileSync(configPath, backupPath);
  }

  const cliEntry = resolveCliEntry();
  const dataDir = getDataDir();

  if (clientId === 'codex') {
    const current = fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf-8') : '';
    if (current.includes('[mcp_servers.daybreak]')) {
      return { configPath, backupPath };
    }
    const block = `\n[mcp_servers.daybreak]\ncommand = ${JSON.stringify(process.execPath)}\nargs = [${JSON.stringify(cliEntry)}, "--mcp"]\n\n[mcp_servers.daybreak.env]\nDAYBREAK_HOME = ${JSON.stringify(dataDir)}\n`;
    fs.writeFileSync(configPath, (current ? current.trimEnd() + '\n' : '') + block, 'utf-8');
    return { configPath, backupPath };
  }

  let jsonObj: Record<string, unknown> = {};
  if (fs.existsSync(configPath)) {
    const raw = fs.readFileSync(configPath, 'utf-8').trim();
    if (raw) {
      jsonObj = JSON.parse(raw) as Record<string, unknown>;
    }
  }

  const existingServers =
    jsonObj.mcpServers && typeof jsonObj.mcpServers === 'object' && !Array.isArray(jsonObj.mcpServers)
      ? (jsonObj.mcpServers as Record<string, unknown>)
      : {};

  existingServers.daybreak = {
    command: process.execPath,
    args: [cliEntry, '--mcp'],
    env: {
      DAYBREAK_HOME: dataDir
    }
  };
  jsonObj.mcpServers = existingServers;

  const tmp = `${configPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(jsonObj, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmp, configPath);
  return { configPath, backupPath };
}
