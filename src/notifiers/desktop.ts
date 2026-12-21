import { execFile } from 'node:child_process';

function runExecFile(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 8000 }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export async function sendDesktopNotification(title: string, body: string): Promise<void> {
  const safeTitle = title.replace(/[\r\n]+/g, ' ').slice(0, 120);
  const safeBody = body.replace(/[\r\n]+/g, ' ').slice(0, 240);

  if (process.platform === 'darwin') {
    const script =
      'on run argv\n' +
      '  display notification (item 2 of argv) with title (item 1 of argv)\n' +
      'end run';
    await runExecFile('osascript', ['-e', script, safeTitle, safeBody]);
    return;
  }

  if (process.platform === 'linux') {
    if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
      throw new Error(
        'No desktop display server detected (headless/Docker). Disable Desktop Notifications or use Telegram/WhatsApp.'
      );
    }
    try {
      await runExecFile('notify-send', [safeTitle, safeBody]);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        throw new Error('notify-send not found. Install libnotify-bin (Ubuntu/Debian) or libnotify.');
      }
      throw err;
    }
    return;
  }

  if (process.platform === 'win32') {
    const psScript =
      'Add-Type -AssemblyName System.Windows.Forms; ' +
      '$n = New-Object System.Windows.Forms.NotifyIcon; ' +
      '$n.Icon = [System.Drawing.SystemIcons]::Information; ' +
      '$n.Visible = $true; ' +
      '$n.ShowBalloonTip(5000, $env:DAYBREAK_NOTIF_TITLE, $env:DAYBREAK_NOTIF_BODY, [System.Windows.Forms.ToolTipIcon]::Info); ' +
      'Start-Sleep -Seconds 1; $n.Dispose()';
    await new Promise<void>((resolve, reject) => {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', psScript],
        {
          timeout: 10000,
          env: {
            ...process.env,
            DAYBREAK_NOTIF_TITLE: safeTitle,
            DAYBREAK_NOTIF_BODY: safeBody
          }
        },
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }
}
