import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDataDir } from './config.js';

export interface AutostartStatus {
  supported: boolean;
  enabled: boolean;
  platform: NodeJS.Platform;
  filePath: string;
  mechanism: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveCliEntry(): string {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(__dirname, '../index.js');
}

export function getAutostartTarget(
  platform: NodeJS.Platform = process.platform,
  homeOverride?: string
): { filePath: string; mechanism: string } {
  const home = homeOverride || os.homedir();
  if (platform === 'darwin') {
    return {
      filePath: path.join(home, 'Library', 'LaunchAgents', 'com.daybreak.assistant.plist'),
      mechanism: 'macOS LaunchAgent'
    };
  }
  if (platform === 'win32') {
    const appData = homeOverride
      ? path.join(homeOverride, 'AppData', 'Roaming')
      : process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return {
      filePath: path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'daybreak.vbs'),
      mechanism: 'Windows Startup Script'
    };
  }
  return {
    filePath: path.join(home, '.config', 'systemd', 'user', 'daybreak.service'),
    mechanism: 'Linux systemd user service'
  };
}

export function buildAutostartFileContent(
  platform: NodeJS.Platform,
  nodeExec: string,
  cliEntry: string,
  dataDir: string
): string {
  if (platform === 'darwin') {
    const logPath = path.join(dataDir, 'daybreak-daemon.log');
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.daybreak.assistant</string>
  <key>ProgramArguments</key>
  <array>
    <string>${escapeXml(nodeExec)}</string>
    <string>${escapeXml(cliEntry)}</string>
    <string>--daemon</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>DAYBREAK_HOME</key>
    <string>${escapeXml(dataDir)}</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${escapeXml(logPath)}</string>
  <key>StandardErrorPath</key>
  <string>${escapeXml(logPath)}</string>
</dict>
</plist>
`;
  }

  if (platform === 'win32') {
    const cmdLine = `set "DAYBREAK_HOME=${dataDir}" && "${nodeExec}" "${cliEntry}" --daemon`;
    const escaped = cmdLine.replace(/"/g, '""');
    return `Set WshShell = CreateObject("WScript.Shell")\r\nWshShell.Run "cmd /c ${escaped}", 0, False\r\n`;
  }

  return `[Unit]
Description=Daybreak Personal Assistant & Reminder Daemon
After=network-online.target

[Service]
Type=simple
Environment="DAYBREAK_HOME=${dataDir}"
ExecStart="${nodeExec}" "${cliEntry}" --daemon
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
`;
}

export function getAutostartStatus(
  platform: NodeJS.Platform = process.platform,
  homeOverride?: string
): AutostartStatus {
  const { filePath, mechanism } = getAutostartTarget(platform, homeOverride);
  return {
    supported: platform === 'darwin' || platform === 'win32' || platform === 'linux',
    enabled: fs.existsSync(filePath),
    platform,
    filePath,
    mechanism
  };
}

export function enableAutostart(options: {
  platform?: NodeJS.Platform;
  homeOverride?: string;
  skipOsRegister?: boolean;
} = {}): AutostartStatus {
  const platform = options.platform ?? process.platform;
  const { filePath } = getAutostartTarget(platform, options.homeOverride);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const content = buildAutostartFileContent(
    platform,
    process.execPath,
    resolveCliEntry(),
    getDataDir()
  );
  fs.writeFileSync(filePath, content, 'utf-8');

  if (!options.skipOsRegister) {
    try {
      if (platform === 'darwin') {
        try {
          execFileSync('launchctl', ['unload', filePath], { stdio: 'ignore' });
        } catch {
          // Ignore if not loaded yet
        }
        execFileSync('launchctl', ['load', '-w', filePath], { stdio: 'ignore' });
      } else if (platform === 'linux') {
        execFileSync('systemctl', ['--user', 'daemon-reload'], { stdio: 'ignore' });
        execFileSync('systemctl', ['--user', 'enable', '--now', 'daybreak.service'], { stdio: 'ignore' });
      }
    } catch {
      // File is still created for next login even if session bus is absent
    }
  }

  return getAutostartStatus(platform, options.homeOverride);
}

export function disableAutostart(options: {
  platform?: NodeJS.Platform;
  homeOverride?: string;
  skipOsUnregister?: boolean;
} = {}): AutostartStatus {
  const platform = options.platform ?? process.platform;
  const { filePath } = getAutostartTarget(platform, options.homeOverride);

  if (!options.skipOsUnregister && fs.existsSync(filePath)) {
    try {
      if (platform === 'darwin') {
        execFileSync('launchctl', ['unload', '-w', filePath], { stdio: 'ignore' });
      } else if (platform === 'linux') {
        execFileSync('systemctl', ['--user', 'disable', '--now', 'daybreak.service'], { stdio: 'ignore' });
      }
    } catch {
      // Continue removing file
    }
  }

  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  return getAutostartStatus(platform, options.homeOverride);
}
