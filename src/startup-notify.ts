import { execFileSync, spawn } from 'node:child_process';
import { getStaleInfo, isDueTodayOrOverdue, TodoStore } from './store.js';
import type { LanguageSetting } from './types.js';

export interface StartupSummary {
  shouldNotify: boolean;
  reason: 'notify' | 'silent_mode' | 'cooldown' | 'nothing_to_report';
  inProgressCount: number;
  staleCount: number;
  dueCount: number;
  title: string;
  body: string;
}

export interface NotifyTestResult {
  dispatched: boolean;
  channel: string;
  setting: string;
  detail: string;
}

function resolveNotifyLang(lang: LanguageSetting): 'zh' | 'en' {
  if (lang === 'zh' || lang === 'en') return lang;
  const sysLocale =
    Intl.DateTimeFormat().resolvedOptions().locale ||
    process.env.LC_ALL ||
    process.env.LANG ||
    'en';
  return sysLocale.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function evaluateStartupSummary(
  store: TodoStore,
  options: { force?: boolean; now?: number } = {},
): StartupSummary {
  const nowMs = options.now ?? Date.now();
  const data = store.load();
  const { settings, items, runtime } = data;

  let inProgressCount = 0;
  let staleCount = 0;
  let dueCount = 0;
  const sampleTitles: string[] = [];

  for (const item of items) {
    if (item.status === 'done') continue;
    const stale = getStaleInfo(item, settings.staleDays, nowMs);
    const isInProgress = item.kind === 'todo' && item.status === 'in_progress';
    const isDue = isDueTodayOrOverdue(item, nowMs);

    if (isInProgress) {
      inProgressCount += 1;
      if (sampleTitles.length < 2) sampleTitles.push(item.title);
    }
    if (stale.isStale) {
      staleCount += 1;
      if (sampleTitles.length < 2 && !isInProgress) sampleTitles.push(item.title);
    }
    if (isDue) {
      dueCount += 1;
    }
  }

  const lang = resolveNotifyLang(settings.language);
  const title = lang === 'zh' ? 'agy-todo 任务提醒' : 'agy-todo Reminder';

  const parts: string[] = [];
  if (lang === 'zh') {
    if (inProgressCount > 0) parts.push(`${inProgressCount} 项进行中`);
    if (settings.startupNotifyMode !== 'active_only' && staleCount > 0) {
      parts.push(`${staleCount} 项久未更新`);
    }
    if (settings.startupNotifyMode !== 'active_only' && dueCount > 0) {
      parts.push(`${dueCount} 项今日到期/逾期`);
    }
  } else {
    if (inProgressCount > 0) parts.push(`${inProgressCount} in progress`);
    if (settings.startupNotifyMode !== 'active_only' && staleCount > 0) {
      parts.push(`${staleCount} stale`);
    }
    if (settings.startupNotifyMode !== 'active_only' && dueCount > 0) {
      parts.push(`${dueCount} due/overdue`);
    }
  }

  const preview =
    sampleTitles.length > 0
      ? ` — ${sampleTitles.join(lang === 'zh' ? '、' : ', ')}`
      : '';
  const body =
    parts.length > 0
      ? `${parts.join(lang === 'zh' ? '，' : ', ')}${preview}`.slice(0, 180)
      : lang === 'zh'
        ? '当前没有进行中或久未更新的任务（测试通知）。'
        : 'No active or stale tasks right now (test notification).';

  if (!options.force) {
    if (settings.startupNotifyMode === 'silent') {
      return {
        shouldNotify: false,
        reason: 'silent_mode',
        inProgressCount,
        staleCount,
        dueCount,
        title,
        body,
      };
    }

    const cooldownMs = Math.max(0, settings.notifyCooldownMinutes) * 60 * 1000;
    if (cooldownMs > 0 && runtime.lastStartupNotifyAt) {
      const lastMs = Date.parse(runtime.lastStartupNotifyAt);
      if (!Number.isNaN(lastMs) && nowMs - lastMs < cooldownMs) {
        return {
          shouldNotify: false,
          reason: 'cooldown',
          inProgressCount,
          staleCount,
          dueCount,
          title,
          body,
        };
      }
    }

    const hasRelevant =
      settings.startupNotifyMode === 'active_only'
        ? inProgressCount > 0
        : inProgressCount > 0 || staleCount > 0 || dueCount > 0;

    if (!hasRelevant) {
      return {
        shouldNotify: false,
        reason: 'nothing_to_report',
        inProgressCount,
        staleCount,
        dueCount,
        title,
        body,
      };
    }
  }

  return {
    shouldNotify: true,
    reason: 'notify',
    inProgressCount,
    staleCount,
    dueCount,
    title,
    body,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapePowerShellSingleQuoted(text: string): string {
  return text.replace(/'/g, "''");
}

function buildWindowsToastScript(safeTitle: string, safeBody: string, includeReport: boolean): string {
  const xml = `<toast><visual><binding template="ToastGeneric"><text>${escapeXml(safeTitle)}</text><text>${escapeXml(safeBody)}</text></binding></visual><audio src="ms-winsoundevent:Notification.Default"/></toast>`;
  const lines = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
    '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null',
    '$candidates = New-Object System.Collections.Generic.List[string]',
    "Get-ChildItem 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings' -ErrorAction SilentlyContinue | ForEach-Object { if ($_.PSChildName -like '*Antigravity*') { $candidates.Add($_.PSChildName) } }",
    "if (-not $candidates.Contains('electron.app.Antigravity')) { $candidates.Add('electron.app.Antigravity') }",
    "$candidates.Add('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe')",
    '$doc = New-Object Windows.Data.Xml.Dom.XmlDocument',
    `$doc.LoadXml('${escapePowerShellSingleQuoted(xml)}')`,
    '$shown = $false',
    "$usedId = ''",
    "$usedSetting = ''",
    'foreach ($id in $candidates) {',
    '  try {',
    '    $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($id)',
    '    $setting = [string]$notifier.Setting',
    "    if ($notifier -and $setting -eq 'Enabled') {",
    '      $toast = [Windows.UI.Notifications.ToastNotification]::new($doc)',
    "      $toast.Tag = 'agy-todo-reminder'",
    "      $toast.Group = 'agy-todo'",
    '      $notifier.Show($toast)',
    '      $shown = $true',
    '      $usedId = $id',
    '      $usedSetting = $setting',
    '      Start-Sleep -Milliseconds 350',
    '      break',
    '    }',
    '  } catch {}',
    '}',
    'if (-not $shown) {',
    '  try {',
    '    Add-Type -AssemblyName System.Windows.Forms, System.Drawing',
    '    $ni = New-Object System.Windows.Forms.NotifyIcon',
    '    $ni.Icon = [System.Drawing.SystemIcons]::Information',
    `    $ni.BalloonTipTitle = '${escapePowerShellSingleQuoted(safeTitle)}'`,
    `    $ni.BalloonTipText = '${escapePowerShellSingleQuoted(safeBody)}'`,
    '    $ni.Visible = $true',
    '    $ni.ShowBalloonTip(5000)',
    "    $usedId = 'NotifyIconBalloon'",
    "    $usedSetting = 'Fallback'",
    '    $shown = $true',
    '    Start-Sleep -Milliseconds 1800',
    '    $ni.Dispose()',
    '  } catch {}',
    '}',
  ];
  if (includeReport) {
    lines.push('Write-Output ("RESULT|" + $shown + "|" + $usedId + "|" + $usedSetting)');
  }
  return lines.join('\n');
}

function spawnDetached(command: string, args: string[]): boolean {
  try {
    const child = spawn(command, args, {
      detached: process.platform !== 'win32',
      windowsHide: true,
      stdio: 'ignore',
    });
    child.on('error', (err) => {
      console.error(`[agy-todo] Notification command "${command}" failed:`, err.message);
    });
    child.unref();
    return true;
  } catch (err) {
    console.error('[agy-todo] Failed to spawn notification:', err);
    return false;
  }
}

export function sendDesktopNotification(title: string, body: string): boolean {
  const safeTitle = title.replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
  const safeBody = body.replace(/[\r\n]+/g, ' ').trim().slice(0, 220);

  if (process.platform === 'win32') {
    const encoded = Buffer.from(
      buildWindowsToastScript(safeTitle, safeBody, false),
      'utf16le',
    ).toString('base64');
    return spawnDetached('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-WindowStyle',
      'Hidden',
      '-EncodedCommand',
      encoded,
    ]);
  }

  if (process.platform === 'darwin') {
    const script =
      'on run argv\n  display notification (item 2 of argv) with title (item 1 of argv)\nend run';
    return spawnDetached('osascript', ['-e', script, safeTitle, safeBody]);
  }

  return spawnDetached('notify-send', ['--app-name=agy-todo', safeTitle, safeBody]);
}

export function testDesktopNotification(store: TodoStore): NotifyTestResult {
  const summary = evaluateStartupSummary(store, { force: true });
  const safeTitle = summary.title.replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
  const safeBody = summary.body.replace(/[\r\n]+/g, ' ').trim().slice(0, 220);
  const lang = resolveNotifyLang(store.load().settings.language);

  if (process.platform === 'win32') {
    const encoded = Buffer.from(
      buildWindowsToastScript(safeTitle, safeBody, true),
      'utf16le',
    ).toString('base64');
    try {
      const stdout = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
        {
          encoding: 'utf8',
          timeout: 6000,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );
      const line = stdout
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find((s) => s.startsWith('RESULT|'));
      if (line) {
        const [, okRaw, channel, setting] = line.split('|');
        const ok = okRaw === 'True';
        return {
          dispatched: ok,
          channel: channel || 'unknown',
          setting: setting || 'unknown',
          detail: ok
            ? lang === 'zh'
              ? setting === 'Fallback'
                ? '已通过系统托盘气球发送。若未看到，请检查 Windows 通知设置。'
                : `已送达 Windows 通知中心（${channel}）。若未弹横幅，请检查是否开启了「勿扰/专注模式」或关闭了横幅显示。`
              : setting === 'Fallback'
                ? 'Sent via tray balloon fallback. Check Windows notification settings if unseen.'
                : `Delivered to Windows Action Center (${channel}). If no banner popped up, check Focus Assist / Do Not Disturb.`
            : lang === 'zh'
              ? '未能发送通知，请检查 Windows 通知权限。'
              : 'Could not dispatch notification. Check Windows notification permissions.',
        };
      }
      return {
        dispatched: false,
        channel: 'win32',
        setting: 'no-output',
        detail: lang === 'zh' ? '系统未返回发送状态，请检查通知权限。' : 'No dispatch status returned from PowerShell.',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        dispatched: false,
        channel: 'win32',
        setting: 'error',
        detail: lang === 'zh' ? `发送失败：${msg}` : `Dispatch error: ${msg}`,
      };
    }
  }

  const ok = sendDesktopNotification(safeTitle, safeBody);
  return {
    dispatched: ok,
    channel: process.platform,
    setting: ok ? 'Enabled' : 'Error',
    detail: ok
      ? lang === 'zh'
        ? `已通过系统通知接口发送（${process.platform}）。`
        : `Dispatched via ${process.platform} notification service.`
      : lang === 'zh'
        ? '发送失败，请检查系统通知权限。'
        : 'Failed to dispatch notification.',
  };
}

export function runStartupCheck(
  store: TodoStore,
  options: { force?: boolean; now?: number } = {},
): StartupSummary & { dispatched: boolean } {
  const summary = evaluateStartupSummary(store, options);
  if (!summary.shouldNotify) {
    return { ...summary, dispatched: false };
  }
  const dispatched = sendDesktopNotification(summary.title, summary.body);
  if (dispatched && !options.force) {
    try {
      store.markStartupNotified(options.now ?? Date.now());
    } catch (err) {
      console.error('[agy-todo] Failed to record notification timestamp:', err);
    }
  }
  return { ...summary, dispatched };
}
