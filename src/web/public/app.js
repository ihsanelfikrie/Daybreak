const I18N = {
  id: {
    tabDashboard: 'Radar Fokus',
    tabConnectors: 'Koneksi Link',
    tabChannels: 'Notifikasi',
    tabAi: 'AI & MCP',
    tabSettings: 'Jadwal & Aturan',
    askTitle: 'Tanya Daybreak (Shortcut Harian)',
    scDoneToday: 'Hari ini apa yang sudah?',
    scTodoToday: 'Hari ini apa yang belum?',
    scInProgress: 'Hari ini apa yang kukerjakan?',
    scOverdue: 'Apa pekerjaan yang tertinggal?',
    scPriorities: 'Apa yang paling mendesak?',
    btnAsk: 'Tanya',
    btnCopyPrompt: 'Salin ke AI Chat',
    aiByoTitle: 'Hubungkan AI Langsung di Aplikasi',
    aiByoDesc: 'Pilih otak AI untuk menjawab shortcut & pertanyaan di Dashboard. Mode Built-in Local berjalan gratis tanpa API key.',
    lblAiProvider: 'Provider AI',
    lblAiApiKey: 'API Key (tersimpan lokal di ~/.daybreak/config.json)',
    lblAiModel: 'Model',
    lblAiBaseUrl: 'Base URL (opsional untuk OpenRouter/Groq/Ollama)',
    btnSaveAi: 'Simpan Pengaturan AI',
    btnTestAi: 'Tes Tanya AI',
    mcpTitle: 'Sambungkan ke Antigravity, Claude, Codex, & Cursor (MCP)',
    mcpDesc: 'Tambahkan konfigurasi ini ke AI client milikmu supaya Antigravity, Claude, Codex, atau Cursor bisa langsung baca tugas harianmu.',
    btnCopyMcp: 'Salin Config MCP',
    btnOpenCtxMd: 'Buka context.md',
    btnSync: 'Sync',
    btnSyncNotify: 'Sync & Kirim',
    onboardingPill: 'Setup < 5 Menit · 100% Lokal',
    onboardingTitle: 'Hubungkan link Notion, Sheet, atau Kalender kamu tanpa ngoding.',
    onboardingDesc: 'Semua token dan sesi WhatsApp/Telegram tersimpan aman di komputer kamu sendiri.',
    step1: 'Tempel Link Sumber',
    step2: 'Hubungkan WA / Telegram',
    step3: 'Atur Jam Kerja & Jalan',
    btnStartSetup: 'Tambahkan Link Pertama',
    btnSetupNotif: 'Setup WhatsApp / Telegram',
    kpiOverdue: 'Tugas Tertinggal',
    kpiToday: 'Fokus Hari Ini',
    kpiUpcoming: 'Radar Mendatang',
    kpiUrgent: 'Urgent / Fast-Track',
    secOverdue: 'Tugas Tertinggal (Overdue Backlog)',
    secToday: 'Fokus Hari Ini',
    secUpcoming: 'Radar Mendatang',
    secDigest: 'Ringkasan Pesan Siap Kirim',
    secLiveLog: 'Aktivitas Sistem',
    btnCopy: 'Salin',
    addConnectorTitle: 'Tambah Koneksi Baru (Tinggal Tempel Link)',
    notionGuideTitle: 'Cara cepat hubungkan Notion (1 menit)',
    notionStep1: 'Buka notion.so/my-integrations -> klik New Integration -> salin tokennya.',
    notionStep2: 'Di halaman Database Notion kamu, klik menu ... di kanan atas -> Connections -> pilih integration tadi.',
    notionStep3: 'Salin link halaman/database Notion kamu dan tempel di bawah ini.',
    lblNotionToken: 'Notion Integration Token (disimpan lokal untuk semua DB)',
    lblNotionUrl: 'Link Database / Halaman Notion',
    sheetGuide: 'Pastikan akses Google Sheet diset ke Anyone with the link (Viewer), lalu tempel link-nya di bawah.',
    lblSheetUrl: 'Link Google Sheet',
    lblPreferDmy: 'Format tanggal Indonesia/DMY (DD/MM/YYYY)',
    icalGuide: 'Tempel link Secret/Public iCal (.ics atau webcal://) dari Google Calendar, Apple Calendar, atau jadwal kuliah.',
    lblIcalUrl: 'Link Kalender (.ics)',
    jsonGuide: 'Hubungkan ke endpoint JSON mana saja (API tugas, GitHub issues, backend custom).',
    lblJsonUrl: 'Link JSON Endpoint',
    lblJsonPath: 'Array Path (opsional, kosongkan untuk deteksi otomatis)',
    btnInspectLink: 'Periksa & Baca Link',
    lblSourceName: 'Nama Label Sumber',
    btnSaveConnector: 'Simpan Koneksi & Sync',
    savedConnectorsTitle: 'Sumber Terhubung',
    enableWa: 'Aktifkan pengingat WhatsApp',
    waQrHint: 'Klik "Hubungkan / Scan QR" lalu scan lewat WhatsApp -> Perangkat Tertaut.',
    btnWaConnect: 'Hubungkan / Scan QR',
    btnWaLogout: 'Putus / Ganti Akun',
    lblWaTarget: 'Nomor Tujuan (kosongkan = kirim ke nomor WA sendiri)',
    lblWaCc: 'Kode Negara Default',
    btnTestWa: 'Kirim Tes WA',
    enableTg: 'Aktifkan pengingat Telegram',
    tgGuide: 'Buat bot di @BotFather, tempel tokennya, kirim /start ke botmu, lalu klik Deteksi Chat ID.',
    btnVerifyBot: 'Cek Bot',
    btnDetectChat: 'Deteksi Chat ID',
    btnTestTg: 'Kirim Tes Telegram',
    desktopTitle: 'Notifikasi Desktop OS',
    enableDesktop: 'Tampilkan popup notifikasi native (macOS / Windows / Linux)',
    desktopHint: 'Cocok untuk pengingat cepat saat laptop sedang dipakai bekerja.',
    btnTestDesktop: 'Tes Notifikasi Desktop',
    btnSaveChannels: 'Simpan Pengaturan Notifikasi',
    rulesTitle: 'Jam Kerja, Rollover & Jadwal Pengingat',
    lblTimezone: 'Zona Waktu (IANA Timezone)',
    btnDetectTz: 'Otomatis',
    lblRollover: 'Jam Pergantian Hari Kerja (Night-Owl Rollover)',
    lblScheduleTimes: 'Jam Kirim Otomatis (pisahkan koma, format 24 jam)',
    lblCatchup: 'Catch-up saat laptop baru menyala (menit, 0 = mati)',
    lblRadarDays: 'Rentang Radar Mendatang (H-X hari ke depan)',
    lblUrgentDays: 'Batas Urgent / Fast-Track (<= X hari)',
    lblDataDir: 'Lokasi config & snapshot lokal:',
    btnSaveSettings: 'Simpan Aturan & Jadwal',
    presetLabel: 'Preset cepat:',
    waTitle: 'WhatsApp (Lokal)',
    tgBadge: 'Opsional · Stabil',
    btnCancelEdit: 'Batal Edit',
    waStabilityNote: 'Catatan: WhatsApp berjalan lokal lewat WhatsApp Web. Untuk server/Docker 24 jam tanpa scan ulang QR, Telegram lebih stabil.',
    btnTryDemo: 'Coba Data Demo (1 Klik)',
    btnCreateNotionDb: 'Buatkan DB Notion Otomatis',
    hintCreateNotionDb: 'Belum punya database? Tempel link halaman Notion kosong di atas lalu klik Buatkan DB Notion Otomatis.',
    enableWaBot: 'Aktifkan balas perintah WA 2-arah (/belum, /sudah, /tertinggal)',
    enableTgBot: 'Aktifkan bot Telegram 2-arah',
    lblAutostart: 'Auto-Start saat Laptop Menyala',
    btnAutostartEnable: 'Aktifkan Autostart'
  },
  en: {
    tabDashboard: 'Focus Radar',
    tabConnectors: 'Link Connectors',
    tabChannels: 'Notifications',
    tabAi: 'AI & MCP',
    tabSettings: 'Schedule & Rules',
    askTitle: 'Ask Daybreak (Quick Shortcuts)',
    scDoneToday: 'What have I finished today?',
    scTodoToday: 'What is still left today?',
    scInProgress: 'What am I working on today?',
    scOverdue: 'What tasks are overdue?',
    scPriorities: 'What should I prioritize first?',
    btnAsk: 'Ask',
    btnCopyPrompt: 'Copy for AI Chat',
    aiByoTitle: 'Connect Your Own AI Inside Daybreak',
    aiByoDesc: 'Choose which AI answers your dashboard shortcuts and questions. Built-in Local runs free without an API key.',
    lblAiProvider: 'AI Provider',
    lblAiApiKey: 'API Key (saved locally in ~/.daybreak/config.json)',
    lblAiModel: 'Model',
    lblAiBaseUrl: 'Base URL (optional for OpenRouter/Groq/Ollama)',
    btnSaveAi: 'Save AI Settings',
    btnTestAi: 'Test Ask AI',
    mcpTitle: 'Connect Antigravity, Claude, Codex, & Cursor (MCP)',
    mcpDesc: 'Add this config to your AI client so Antigravity, Claude, Codex, or Cursor can query your daily tasks directly.',
    btnCopyMcp: 'Copy MCP Config',
    btnOpenCtxMd: 'Open context.md',
    btnSync: 'Sync',
    btnSyncNotify: 'Sync & Send',
    onboardingPill: '< 5 Min Setup · 100% Local',
    onboardingTitle: 'Connect your Notion, Google Sheet, or Calendar links without touching code.',
    onboardingDesc: 'All tokens, WhatsApp sessions, and schedules stay safely on your own machine.',
    step1: 'Paste a Source Link',
    step2: 'Connect WA / Telegram',
    step3: 'Set Rollover & Go',
    btnStartSetup: 'Add Your First Link',
    btnSetupNotif: 'Setup WhatsApp / Telegram',
    kpiOverdue: 'Overdue Backlog',
    kpiToday: "Today's Focus",
    kpiUpcoming: 'Upcoming Radar',
    kpiUrgent: 'Urgent / Fast-Track',
    secOverdue: 'Overdue Backlog',
    secToday: "Today's Focus",
    secUpcoming: 'Upcoming Radar',
    secDigest: 'Ready-to-Send Digest',
    secLiveLog: 'System Activity',
    btnCopy: 'Copy',
    addConnectorTitle: 'Add New Connector (Just Paste a Link)',
    notionGuideTitle: 'Quick Notion setup guide (1 minute)',
    notionStep1: 'Open notion.so/my-integrations -> click New Integration -> copy the token.',
    notionStep2: 'Open your Notion Database -> click ... top-right -> Connections -> add your integration.',
    notionStep3: 'Copy the Notion database or page link and paste it below.',
    lblNotionToken: 'Notion Integration Token (saved locally for all DBs)',
    lblNotionUrl: 'Notion Database / Page Link',
    sheetGuide: 'Make sure your Google Sheet is shared as "Anyone with the link (Viewer)", then paste its URL below.',
    lblSheetUrl: 'Google Sheet Link',
    lblPreferDmy: 'Prefer DD/MM/YYYY date format',
    icalGuide: 'Paste a Secret/Public iCal link (.ics or webcal://) from Google Calendar, Apple Calendar, etc.',
    lblIcalUrl: 'Calendar Link (.ics)',
    jsonGuide: 'Connect any JSON API endpoint (tasks API, GitHub issues, custom backend).',
    lblJsonUrl: 'JSON Endpoint URL',
    lblJsonPath: 'Array Path (optional, leave empty for auto-detect)',
    btnInspectLink: 'Inspect Link',
    lblSourceName: 'Source Label Name',
    btnSaveConnector: 'Save Connector & Sync',
    savedConnectorsTitle: 'Connected Sources',
    enableWa: 'Enable WhatsApp reminders',
    waQrHint: 'Click "Connect / Show QR", then scan in WhatsApp -> Linked Devices.',
    btnWaConnect: 'Connect / Show QR',
    btnWaLogout: 'Disconnect / Unlink',
    lblWaTarget: 'Target Number (leave blank = send to your own number)',
    lblWaCc: 'Default Country Code',
    btnTestWa: 'Send Test WA',
    enableTg: 'Enable Telegram reminders',
    tgGuide: 'Create a bot via @BotFather, paste the token, send /start to your bot, then click Detect Chat ID.',
    btnVerifyBot: 'Verify Bot',
    btnDetectChat: 'Detect Chat ID',
    btnTestTg: 'Send Test Telegram',
    desktopTitle: 'OS Desktop Notifications',
    enableDesktop: 'Show native OS notifications (macOS / Windows / Linux)',
    desktopHint: 'Great for gentle nudges while you are actively working on your computer.',
    btnTestDesktop: 'Test Desktop Notification',
    btnSaveChannels: 'Save Notification Settings',
    rulesTitle: 'Workday Rollover, Schedules & Rules',
    lblTimezone: 'Timezone (IANA)',
    btnDetectTz: 'Auto-Detect',
    lblRollover: 'Workday Rollover Hour (Night-Owl Cutoff)',
    lblScheduleTimes: 'Auto-Send Times (comma-separated, 24h)',
    lblCatchup: 'Wake-from-sleep catch-up window (minutes, 0 = off)',
    lblRadarDays: 'Upcoming Radar Window (days ahead)',
    lblUrgentDays: 'Urgent / Fast-Track Threshold (<= days)',
    lblDataDir: 'Local config & snapshots path:',
    btnSaveSettings: 'Save Schedule & Rules',
    presetLabel: 'Quick presets:',
    waTitle: 'WhatsApp (Local)',
    tgBadge: 'Optional · Stable',
    btnCancelEdit: 'Cancel Edit',
    waStabilityNote: 'Note: WhatsApp uses a local WhatsApp Web session. For 24/7 headless servers without QR re-scans, Telegram Bot is recommended.',
    btnTryDemo: 'Try Demo Data (1-Click)',
    btnCreateNotionDb: 'Auto-Create Notion DB',
    hintCreateNotionDb: 'No database yet? Paste a blank Notion Page link above and click Auto-Create Notion DB.',
    enableWaBot: 'Enable 2-way WA bot commands (/belum, /sudah, /tertinggal)',
    enableTgBot: 'Enable 2-way Telegram bot commands',
    lblAutostart: 'Auto-Start on Login',
    btnAutostartEnable: 'Enable Autostart'
  }
};

let appState = {
  config: null,
  audit: null,
  workday: null,
  whatsapp: null,
  selectedType: 'notion',
  lastInspect: null,
  editingConnectorId: null,
  searchQuery: '',
  mcpSnippets: null,
  selectedMcpTab: 'json',
  mcpClients: [],
  autostart: null,
  sse: null
};

const $ = (id) => document.getElementById(id);

function tMsg(idText, enText) {
  return appState.config?.language === 'en' ? enText : idText;
}

function showToast(msg, type = 'info') {
  const container = $('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function appendLog(msg) {
  const box = $('activityLog');
  const row = document.createElement('div');
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  row.textContent = `[${time}] ${msg}`;
  box.prepend(row);
  while (box.children.length > 30) {
    box.lastChild.remove();
  }
}

async function api(url, method = 'GET', body = null) {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok || data.ok === false) {
    if (res.status === 401 && data.authRequired) {
      $('authOverlay')?.classList.remove('hidden');
    }
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.authRequired = Boolean(data.authRequired);
    throw err;
  }
  return data;
}

function sanitizeSafeHttpUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const u = new URL(String(rawUrl).trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyLanguage(lang) {
  const dict = I18N[lang] || I18N.id;
  $('langToggleBtn').textContent = `🌐 ${lang.toUpperCase()}`;
  const searchEl = $('dashboardSearchInput');
  if (searchEl) {
    searchEl.placeholder = lang === 'en' ? 'Filter tasks or sources...' : 'Cari tugas / sumber...';
  }
  const waTargetEl = $('waTargetInput');
  if (waTargetEl) {
    waTargetEl.placeholder = lang === 'en' ? '+15551234567 or leave blank' : '6281234567890 atau kosongkan';
  }
  const rolloverSelect = $('rolloverHourInput');
  if (rolloverSelect) {
    const opt0 = rolloverSelect.querySelector('option[value="0"]');
    const opt6 = rolloverSelect.querySelector('option[value="6"]');
    if (opt0) opt0.textContent = lang === 'en' ? '00:00 (Standard midnight)' : '00:00 (Tengah malam standar)';
    if (opt6) opt6.textContent = lang === 'en' ? '06:00 (Recommended Night Owl)' : '06:00 (Rekomendasi Night Owl)';
  }
  const askInput = $('askQuestionInput');
  if (askInput) {
    askInput.placeholder =
      lang === 'en' ? 'Ask anything about your tasks today...' : 'Tanya bebas soal tugasmu hari ini...';
  }
  const aiProvSelect = $('aiProviderSelect');
  if (aiProvSelect) {
    const optLocal = aiProvSelect.querySelector('option[value="local"]');
    const optOllama = aiProvSelect.querySelector('option[value="ollama"]');
    if (optLocal) optLocal.textContent = lang === 'en' ? 'Built-in Local (Free · No API Key)' : 'Built-in Local (Gratis · Tanpa API Key)';
    if (optOllama) optOllama.textContent = lang === 'en' ? 'Local Ollama (Free · Offline)' : 'Ollama Lokal (Gratis · Offline)';
  }
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) {
      el.textContent = dict[key];
    }
  });
}

function switchTab(tabName) {
  document.querySelectorAll('.nav-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.classList.toggle('active', p.id === `tab-${tabName}`);
  });
}

function renderTaskList(containerId, items, emptyText) {
  const container = $(containerId);
  if (!items || items.length === 0) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(emptyText)}</div>`;
    return;
  }
  const isId = appState.config?.language !== 'en';
  container.innerHTML = items
    .map((item) => {
      const badgeClass =
        item.diffWorkday < 0
          ? 'badge-danger'
          : item.isUrgent
          ? 'badge-amber'
          : 'badge-info';
      const urgentPill = item.urgentReason
        ? `<span class="badge badge-danger">${escapeHtml(item.urgentReason)}</span>`
        : '';
      const actionsHtml =
        item.actionable && item.externalId
          ? `
            <button type="button" class="btn btn-success btn-xs js-item-action" data-source="${escapeHtml(item.sourceId)}" data-item="${escapeHtml(item.externalId)}" data-action="done" title="${isId ? 'Tandai Selesai' : 'Mark Done'}">✓ ${isId ? 'Selesai' : 'Done'}</button>
            <button type="button" class="btn btn-secondary btn-xs js-item-action" data-source="${escapeHtml(item.sourceId)}" data-item="${escapeHtml(item.externalId)}" data-action="tomorrow" data-due="${escapeHtml(item.dueDate || '')}" title="${isId ? 'Geser ke Besok' : 'Move to Tomorrow'}">+1${isId ? 'h' : 'd'}</button>
          `
          : '';
      const safeLink = sanitizeSafeHttpUrl(item.url);
      const linkHtml = safeLink
        ? `<a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-xs">Open</a>`
        : '';
      return `
        <div class="task-row">
          <div>
            <div class="task-title">${escapeHtml(item.title)}</div>
            <div class="task-meta">
              <span class="badge ${badgeClass}">${escapeHtml(item.badge)}</span>
              <span>${escapeHtml(item.prettyDate)}</span> ·
              <span>${escapeHtml(item.sourceName)}</span>
              ${item.status ? ` · <span>${escapeHtml(item.status)}</span>` : ''}
              ${urgentPill}
            </div>
            ${item.notes ? `<div class="task-notes">${escapeHtml(item.notes.slice(0, 120))}</div>` : ''}
          </div>
          <div class="task-actions">
            ${actionsHtml}
            ${linkHtml}
          </div>
        </div>
      `;
    })
    .join('');
}

function renderDashboard() {
  const { config, audit, workday } = appState;
  if (!config) return;

  const isId = config.language === 'id';
  $('onboardingBanner').classList.toggle('hidden', config.connectors.length > 0);

  if (workday) {
    const lateTag = workday.isLateNightSession ? (isId ? ' · Sesi Dini Hari' : ' · Late-Night') : '';
    const syncedTime = audit?.generatedAt
      ? ` · ${isId ? 'Sync' : 'Synced'} ${new Date(audit.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : '';
    $('workdayBadge').textContent = `${isId ? 'Hari Kerja' : 'Workday'}: ${workday.workdayDate}${lateTag}${syncedTime} (${config.timezone})`;
  }

  if (!audit) {
    $('kpiOverdue').textContent = '0';
    $('kpiToday').textContent = '0';
    $('kpiUpcoming').textContent = '0';
    $('kpiUrgent').textContent = '0';
    $('overdueList').innerHTML = `<div class="empty-state">${isId ? 'Belum ada data. Klik Sync.' : 'No data yet. Click Sync.'}</div>`;
    $('todayList').innerHTML = '';
    $('upcomingList').innerHTML = '';
    return;
  }

  const q = (appState.searchQuery || '').trim().toLowerCase();
  const filterItems = (arr) =>
    !q
      ? arr
      : arr.filter(
          (i) =>
            (i.title || '').toLowerCase().includes(q) ||
            (i.sourceName || '').toLowerCase().includes(q) ||
            (i.notes || '').toLowerCase().includes(q) ||
            (i.status || '').toLowerCase().includes(q)
        );

  const overdueItems = filterItems(audit.overdue);
  const todayItems = filterItems(audit.today);
  const upcomingItems = filterItems(audit.upcomingRadar);

  $('kpiOverdue').textContent = String(audit.overdue.length);
  $('kpiToday').textContent = String(audit.today.length);
  $('kpiUpcoming').textContent = String(audit.upcomingRadar.length);
  $('kpiUrgent').textContent = String(audit.urgentCount);

  $('overdueBadge').textContent = String(overdueItems.length);
  $('todayBadge').textContent = String(todayItems.length);
  $('upcomingBadge').textContent = String(upcomingItems.length);

  $('sourceStatusStrip').innerHTML = (audit.sourceStatuses || [])
    .map(
      (s) => `
      <span class="source-pill" title="${escapeHtml(s.error || '')}">
        <span class="dot ${s.ok ? 'dot-ok' : 'dot-err'}"></span>
        <strong>${escapeHtml(s.name)}</strong>
        <span>${s.ok ? `${s.count} items` : 'Error'}</span>
      </span>
    `
    )
    .join('');

  const noSearchMatch = tMsg(`Tidak ada tugas cocok dengan "${appState.searchQuery}".`, `No tasks matching "${appState.searchQuery}".`);

  renderTaskList(
    'overdueList',
    overdueItems,
    q ? noSearchMatch : (isId ? 'Bersih! Tidak ada tugas tertinggal.' : 'Clean! No overdue tasks.')
  );
  renderTaskList(
    'todayList',
    todayItems,
    q ? noSearchMatch : (isId ? 'Tidak ada deadline tepat hari ini.' : 'No deadlines due specifically today.')
  );
  renderTaskList(
    'upcomingList',
    upcomingItems,
    q ? noSearchMatch : (isId ? 'Tidak ada agenda dalam rentang radar.' : 'No items in the upcoming radar window.')
  );

  $('digestPreview').textContent = audit.summaryText || '';
}

function renderSavedConnectors() {
  const list = $('savedConnectorsList');
  const conns = appState.config?.connectors || [];
  const isId = appState.config?.language !== 'en';
  $('connectorCountBadge').textContent = String(conns.length);

  if (conns.length === 0) {
    list.innerHTML = `<div class="empty-state">${isId ? 'Belum ada link yang dihubungkan.' : 'No source links connected yet.'}</div>`;
    return;
  }

  list.innerHTML = conns
    .map(
      (c) => `
      <div class="connector-item">
        <div>
          <div class="task-title">${escapeHtml(c.name)}</div>
          <div class="task-meta">
            <span class="badge badge-neutral">${escapeHtml(c.type)}</span>
            <span>${escapeHtml((c.url || '').slice(0, 48))}${(c.url || '').length > 48 ? '...' : ''}</span>
          </div>
        </div>
        <div class="btn-group">
          ${c.type === 'demo' ? '' : `<button type="button" class="btn btn-secondary btn-xs js-conn-edit" data-id="${escapeHtml(c.id)}">Edit</button>`}
          <button type="button" class="btn btn-secondary btn-xs js-conn-toggle" data-id="${escapeHtml(c.id)}" data-next-enabled="${!c.enabled}">
            ${c.enabled ? (isId ? 'Aktif' : 'Active') : (isId ? 'Nonaktif' : 'Paused')}
          </button>
          <button type="button" class="btn btn-danger btn-xs js-conn-delete" data-id="${escapeHtml(c.id)}">${isId ? 'Hapus' : 'Remove'}</button>
        </div>
      </div>
    `
    )
    .join('');
}

function renderWhatsAppState(snap) {
  if (!snap) return;
  appState.whatsapp = snap;
  const isId = appState.config?.language !== 'en';
  const badge = $('waStatusBadge');
  badge.textContent = snap.state;
  badge.className = 'badge ' + (snap.state === 'connected' ? 'badge-success' : snap.state === 'qr_ready' ? 'badge-amber' : 'badge-neutral');

  const qrBox = $('waQrBox');
  if (snap.state === 'qr_ready' && snap.qrDataUrl) {
    qrBox.innerHTML = `
      <img src="${snap.qrDataUrl}" alt="WhatsApp QR Code" />
      <p class="helper-text" style="margin-top:8px;">${isId ? 'Scan QR ini di WhatsApp &rarr; Perangkat Tertaut' : 'Scan this QR in WhatsApp &rarr; Linked Devices'}</p>
    `;
  } else if (snap.state === 'connected') {
    qrBox.innerHTML = `
      <div class="badge badge-success" style="font-size:13px;padding:6px 12px;">
        ${isId ? 'Terhubung' : 'Connected'}: ${escapeHtml(snap.userName || snap.userId || 'WhatsApp')}
      </div>
    `;
  } else if (snap.state === 'connecting') {
    qrBox.innerHTML = `<p class="helper-text">${isId ? 'Menyambungkan ke WhatsApp...' : 'Connecting to WhatsApp...'}</p>`;
  } else {
    qrBox.innerHTML = `<p class="helper-text">${escapeHtml(snap.lastError || (isId ? 'Belum terhubung. Klik "Hubungkan / Scan QR".' : 'Not connected yet. Click "Connect / Show QR".'))}</p>`;
  }
}

function populateFormsFromConfig() {
  const c = appState.config;
  if (!c) return;
  applyLanguage(c.language || 'id');
  $('notionTokenInput').value = c.notionToken || '';
  $('waEnabledInput').checked = Boolean(c.notifiers?.whatsapp?.enabled);
  $('waInteractiveBotInput').checked = c.notifiers?.whatsapp?.interactiveBot !== false;
  $('waTargetInput').value = c.notifiers?.whatsapp?.targetPhone || '';
  $('waCountryCodeInput').value = c.notifiers?.whatsapp?.defaultCountryCode ?? '';

  $('tgEnabledInput').checked = Boolean(c.notifiers?.telegram?.enabled);
  $('tgInteractiveBotInput').checked = c.notifiers?.telegram?.interactiveBot !== false;
  $('tgTokenInput').value = c.notifiers?.telegram?.botToken || '';
  $('tgChatIdInput').value = c.notifiers?.telegram?.chatId || '';

  $('desktopEnabledInput').checked = Boolean(c.notifiers?.desktop?.enabled);
  $('timezoneInput').value = c.timezone || 'UTC';
  $('rolloverHourInput').value = String(c.workdayRolloverHour ?? 6);
  $('scheduleTimesInput').value = (c.scheduleTimes || []).join(', ');
  $('catchupMinutesInput').value = String(c.missedCatchupMinutes ?? 180);
  $('radarDaysInput').value = String(c.radarDaysAhead ?? 4);
  $('urgentDaysInput').value = String(c.urgentThresholdDays ?? 3);

  const ai = c.ai || { provider: 'local', apiKey: '', model: '', baseUrl: '' };
  $('aiProviderSelect').value = ai.provider || 'local';
  $('aiApiKeyInput').value = ai.apiKey || '';
  $('aiModelInput').value = ai.model || '';
  $('aiBaseUrlInput').value = ai.baseUrl || '';
  updateAiFormVisibility();
}

function updateAiFormVisibility() {
  const prov = $('aiProviderSelect').value;
  $('activeAiBadge').textContent = prov === 'local' ? 'Built-in Local' : prov.toUpperCase();
  $('aiProviderBadge').textContent = prov;
  $('aiRemoteFields').classList.toggle('hidden', prov === 'local');
  $('aiApiKeyField').classList.toggle('hidden', prov === 'local' || prov === 'ollama');
  $('aiBaseUrlField').classList.toggle('hidden', prov !== 'openai' && prov !== 'ollama');

  if (!$('aiModelInput').value) {
    if (prov === 'openai') $('aiModelInput').placeholder = 'gpt-4o-mini';
    else if (prov === 'anthropic') $('aiModelInput').placeholder = 'claude-3-5-sonnet-latest';
    else if (prov === 'gemini') $('aiModelInput').placeholder = 'gemini-2.5-flash';
    else if (prov === 'ollama') $('aiModelInput').placeholder = 'llama3.2';
  }
}

function renderMcpSnippet() {
  const s = appState.mcpSnippets;
  if (!s) return;
  const tab = appState.selectedMcpTab;
  if (tab === 'json') $('mcpSnippetBox').textContent = s.mcpJson;
  else if (tab === 'codex') $('mcpSnippetBox').textContent = s.codexToml;
  else if (tab === 'claude-cli') $('mcpSnippetBox').textContent = s.claudeCli;
  else $('mcpSnippetBox').textContent = `${window.location.origin}/api/export/context.md`;
}

function renderMcpClients(clients) {
  const box = $('mcpClientsBox');
  if (!box) return;
  const list = clients || [];
  if (list.length === 0) {
    box.innerHTML = '';
    return;
  }
  const title = tMsg('Install Otomatis 1-Klik ke AI Client Lokal', '1-Click Auto-Install for Local AI Clients');
  box.innerHTML = `
    <div class="mcp-clients-title">${escapeHtml(title)}</div>
    ${list
      .map((c) => {
        const statusBadge = c.installed
          ? `<span class="badge badge-success">${tMsg('Terpasang', 'Installed')}</span>`
          : c.exists
          ? `<span class="badge badge-info">${tMsg('Terdeteksi', 'Detected')}</span>`
          : `<span class="badge badge-neutral">${tMsg('Belum Ada Config', 'Not Found')}</span>`;
        const btnLabel = c.installed ? tMsg('Update Config', 'Reinstall') : tMsg('Install 1-Klik', 'Auto-Install');
        return `
          <div class="mcp-client-row">
            <div class="mcp-client-info">
              <div class="mcp-client-head">
                <strong>${escapeHtml(c.name)}</strong>
                ${statusBadge}
              </div>
              <code class="muted-code">${escapeHtml(c.configPath)}</code>
            </div>
            <button type="button" class="btn ${c.installed ? 'btn-secondary' : 'btn-primary'} btn-xs js-mcp-install" data-client-id="${escapeHtml(c.id)}">${escapeHtml(btnLabel)}</button>
          </div>
        `;
      })
      .join('')}
  `;
}

function renderAutostart(status) {
  const txt = $('autostartStatusText');
  const btn = $('autostartToggleBtn');
  if (!txt || !btn || !status) return;
  const stateLabel = status.enabled
    ? tMsg('Aktif (Jalan otomatis saat login)', 'Enabled (Runs automatically on login)')
    : tMsg('Nonaktif', 'Disabled');
  txt.textContent = `${status.mechanism}: ${stateLabel} · ${status.filePath}`;
  btn.textContent = status.enabled
    ? tMsg('Nonaktifkan Autostart', 'Disable Autostart')
    : tMsg('Aktifkan Autostart', 'Enable Autostart');
  btn.classList.toggle('btn-danger', Boolean(status.enabled));
  btn.classList.toggle('btn-secondary', !status.enabled);
  btn.disabled = !status.supported;
}

function updateConnectorActionButtons() {
  const isNotion = appState.selectedType === 'notion';
  $('createNotionDbBtn')?.classList.toggle('hidden', !isNotion);
  $('createNotionDbHint')?.classList.toggle('hidden', !isNotion);
}

function renderMappingUI(type, result) {
  const box = $('inspectResultBox');
  const mappingDiv = $('mappingFieldsContainer');
  const previewDiv = $('previewTableWrap');
  box.classList.remove('hidden');

  if (type === 'notion') {
    $('inspectDetectedTitle').textContent = `Notion DB: ${result.title}`;
    $('inspectSubInfo').textContent = result.discoveredFromPage
      ? tMsg(
          `Ditemukan otomatis dari halaman Notion (${result.availableChildDatabases?.length || 1} database).`,
          `Auto-discovered from Notion Page (${result.availableChildDatabases?.length || 1} database(s)).`
        )
      : `Database ID: ${result.databaseId} (${result.properties.length} ${tMsg('kolom', 'columns')})`;
    $('connNameInput').value = result.title || 'Notion Tracker';
    const existing = appState.editingConnectorId
      ? (appState.config?.connectors || []).find((c) => c.id === appState.editingConnectorId)
      : null;
    if (existing?.name && existing.databaseId === result.databaseId) {
      $('connNameInput').value = existing.name;
    }

    const optHtml = (selected, includeNone = false) => {
      const none = includeNone ? `<option value="">(${tMsg('Tidak dipakai', 'Unused')})</option>` : '';
      return (
        none +
        result.properties
          .map(
            (p) =>
              `<option value="${escapeHtml(p.name)}" ${p.name === selected ? 'selected' : ''}>${escapeHtml(p.name)} (${escapeHtml(p.type)})</option>`
          )
          .join('')
      );
    };

    const em = existing?.type === 'notion' ? existing.mapping : null;
    const m = result.suggestedMapping;
    const titleSel = em?.titleProp || m.titleProp;
    const dateSel = em?.dateProp || m.dateProp;
    const statusSel = em?.statusProp ?? (m.statusProp || '');
    const doneVals = em?.doneValues?.length ? em.doneValues : m.doneValues || [];
    const notesSel = em?.notesProp ?? (m.notesProp || '');
    const subSel = em?.submittedDateProp ?? (m.submittedDateProp || '');

    const childPickerHtml =
      result.availableChildDatabases && result.availableChildDatabases.length > 1
        ? `<label class="field" style="grid-column: 1 / -1;">
             <span>${tMsg('Pilih Database di Halaman Ini', 'Select Database on This Page')}</span>
             <select id="childDbPicker">
               ${result.availableChildDatabases
                 .map(
                   (db) =>
                     `<option value="${escapeHtml(db.id)}" ${db.id === result.databaseId ? 'selected' : ''}>${escapeHtml(db.title)} (${escapeHtml(db.id.slice(0, 8))}...)</option>`
                 )
                 .join('')}
             </select>
           </label>`
        : '';

    mappingDiv.innerHTML = `
      ${childPickerHtml}
      <label class="field"><span>${tMsg('Kolom Judul / Nama', 'Title Column')}</span><select id="mapNotionTitle">${optHtml(titleSel)}</select></label>
      <label class="field"><span>${tMsg('Kolom Tanggal / Deadline', 'Date / Deadline Column')}</span><select id="mapNotionDate">${optHtml(dateSel, true)}</select></label>
      <label class="field"><span>${tMsg('Kolom Status', 'Status Column')}</span><select id="mapNotionStatus">${optHtml(statusSel, true)}</select></label>
      <label class="field"><span>${tMsg('Nilai Status Selesai (koma)', 'Completed Values (comma)')}</span><input id="mapNotionDone" value="${escapeHtml(doneVals.join(', '))}" /></label>
      <label class="field"><span>${tMsg('Kolom Catatan (opsional)', 'Notes Column (optional)')}</span><select id="mapNotionNotes">${optHtml(notesSel, true)}</select></label>
      <label class="field"><span>${tMsg('Kolom Tgl Masuk / Fast-Track (opsional)', 'Submitted Date Column (optional)')}</span><select id="mapNotionSub">${optHtml(subSel, true)}</select></label>
    `;

    const picker = $('childDbPicker');
    if (picker) {
      picker.addEventListener('change', async () => {
        try {
          const pickedId = picker.value;
          const token = $('notionTokenInput').value.trim();
          const originalPageUrl = $('notionUrlInput').value.trim() || pickedId;
          const res = await api('/api/connectors/inspect', 'POST', { type: 'notion', token, url: pickedId });
          res.result.availableChildDatabases = result.availableChildDatabases;
          res.result.discoveredFromPage = true;
          appState.lastInspect = {
            type: 'notion',
            payload: { type: 'notion', token, url: originalPageUrl },
            result: res.result
          };
          renderMappingUI('notion', res.result);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    if (!result.properties.some((p) => p.type === 'date')) {
      showToast(
        tMsg(
          'Database Notion ini belum punya kolom tipe Date (Deadline/Jadwal). Tambahkan 1 kolom Date di Notion.',
          'This Notion database has no Date property. Add a Date column in Notion to track deadlines.'
        ),
        'error'
      );
    }

    renderSampleTable(previewDiv, result.sampleRows);
    return;
  }

  if (type === 'google-sheet') {
    $('inspectDetectedTitle').textContent = `Google Sheet (${result.headers.length} ${tMsg('kolom', 'columns')})`;
    $('inspectSubInfo').textContent = `${tMsg('Preview tanggal', 'Date preview')}: ${(result.sampleParsedDates || []).join(' | ')}`;
    $('connNameInput').value = 'Google Sheet Tracker';
    const existingSheet = appState.editingConnectorId
      ? (appState.config?.connectors || []).find((c) => c.id === appState.editingConnectorId)
      : null;
    if (existingSheet?.name) $('connNameInput').value = existingSheet.name;

    const optCol = (selected, includeNone = false) => {
      const none = includeNone ? `<option value="">(${tMsg('Tidak dipakai', 'Unused')})</option>` : '';
      return (
        none +
        result.headers
          .map(
            (h) =>
              `<option value="${h.index}" ${h.index === selected ? 'selected' : ''}>[${h.index + 1}] ${escapeHtml(h.name)}</option>`
          )
          .join('')
      );
    };

    const esm = existingSheet?.type === 'google-sheet' ? existingSheet.mapping : null;
    const m = result.suggestedMapping;
    const titleCol = esm?.titleCol ?? m.titleCol;
    const dateCol = esm?.dateCol ?? m.dateCol;
    const statusCol = esm?.statusCol ?? (m.statusCol ?? '');
    const doneVals = esm?.doneValues?.length ? esm.doneValues : m.doneValues || [];
    const subCol = esm?.submittedDateCol ?? (m.submittedDateCol ?? '');
    const startFilter = existingSheet?.type === 'google-sheet' ? existingSheet.startDateFilter || '' : '';

    mappingDiv.innerHTML = `
      <label class="field"><span>${tMsg('Kolom Nama / Judul', 'Title Column')}</span><select id="mapSheetTitle">${optCol(titleCol)}</select></label>
      <label class="field"><span>${tMsg('Kolom Tanggal / Deadline', 'Date Column')}</span><select id="mapSheetDate">${optCol(dateCol)}</select></label>
      <label class="field"><span>${tMsg('Kolom Status (opsional)', 'Status Column (optional)')}</span><select id="mapSheetStatus">${optCol(statusCol, true)}</select></label>
      <label class="field"><span>${tMsg('Nilai Status Selesai (koma)', 'Done Values (comma)')}</span><input id="mapSheetDone" value="${escapeHtml(doneVals.join(', '))}" /></label>
      <label class="field"><span>${tMsg('Kolom Tgl Masuk / Timestamp (opsional)', 'Submitted Date Column (optional)')}</span><select id="mapSheetSub">${optCol(subCol, true)}</select></label>
      <label class="field"><span>${tMsg('Mulai dari Tanggal (opsional)', 'Start Date Filter (optional)')}</span><input id="mapSheetStartFilter" value="${escapeHtml(startFilter)}" placeholder="2026-12-01" /></label>
    `;
    renderSampleTable(previewDiv, result.sampleRows);
    return;
  }

  if (type === 'ical') {
    $('inspectDetectedTitle').textContent = `${tMsg('Kalender', 'Calendar')}: ${result.calendarName}`;
    $('inspectSubInfo').textContent = tMsg(
      `Total ${result.totalEvents} acara ditemukan.`,
      `${result.totalEvents} events detected.`
    );
    $('connNameInput').value = result.calendarName || tMsg('Kalender .ics', 'iCal Feed');
    const existingIcal = appState.editingConnectorId
      ? (appState.config?.connectors || []).find((c) => c.id === appState.editingConnectorId)
      : null;
    if (existingIcal?.name) $('connNameInput').value = existingIcal.name;
    mappingDiv.innerHTML = '';
    renderSampleTable(previewDiv, result.previewEvents);
    return;
  }

  if (type === 'json') {
    $('inspectDetectedTitle').textContent = `JSON Endpoint (${result.totalRecords} ${tMsg('record', 'records')})`;
    $('inspectSubInfo').textContent = `Array path: ${result.resolvedArrayPath}`;
    $('connNameInput').value = 'JSON Feed';
    const existingJson = appState.editingConnectorId
      ? (appState.config?.connectors || []).find((c) => c.id === appState.editingConnectorId)
      : null;
    if (existingJson?.name) $('connNameInput').value = existingJson.name;

    const optField = (selected, includeNone = false) => {
      const none = includeNone ? `<option value="">(${tMsg('Tidak dipakai', 'Unused')})</option>` : '';
      return (
        none +
        result.fields
          .map((f) => `<option value="${escapeHtml(f)}" ${f === selected ? 'selected' : ''}>${escapeHtml(f)}</option>`)
          .join('')
      );
    };
    const ejm = existingJson?.type === 'json' ? existingJson.mapping : null;
    const m = result.suggestedMapping;
    const titleField = ejm?.titleField || m.titleField;
    const dateField = ejm?.dateField || m.dateField;
    const statusField = ejm?.statusField ?? (m.statusField || '');
    const doneVals = ejm?.doneValues?.length ? ejm.doneValues : m.doneValues || [];
    const subField = ejm?.submittedDateField ?? (m.submittedDateField || '');
    mappingDiv.innerHTML = `
      <label class="field"><span>${tMsg('Field Judul', 'Title Field')}</span><select id="mapJsonTitle">${optField(titleField)}</select></label>
      <label class="field"><span>${tMsg('Field Tanggal', 'Date Field')}</span><select id="mapJsonDate">${optField(dateField)}</select></label>
      <label class="field"><span>${tMsg('Field Status (opsional)', 'Status Field (optional)')}</span><select id="mapJsonStatus">${optField(statusField, true)}</select></label>
      <label class="field"><span>${tMsg('Nilai Status Selesai (koma)', 'Done Values (comma)')}</span><input id="mapJsonDone" value="${escapeHtml(doneVals.join(', '))}" /></label>
      <label class="field"><span>${tMsg('Field Tgl Masuk / Fast-Track (opsional)', 'Submitted Date Field (optional)')}</span><select id="mapJsonSub">${optField(subField, true)}</select></label>
    `;
    renderSampleTable(previewDiv, result.sampleRows);
  }
}

function renderSampleTable(container, rows) {
  if (!rows || rows.length === 0) {
    container.innerHTML = `<div class="empty-state" style="padding:10px;">${tMsg('Belum ada baris preview.', 'No preview rows available.')}</div>`;
    return;
  }
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r)))).slice(0, 6);
  container.innerHTML = `
    <table class="preview-table">
      <thead><tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows
          .map(
            (r) =>
              `<tr>${cols.map((c) => `<td>${escapeHtml(typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c] ?? '')}</td>`).join('')}</tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function resetConnectorEditor() {
  appState.editingConnectorId = null;
  appState.lastInspect = null;
  $('inspectResultBox').classList.add('hidden');
  $('cancelEditBtn').classList.add('hidden');
  $('addConnectorHeading').textContent = I18N[appState.config?.language || 'id'].addConnectorTitle;
  $('notionUrlInput').value = '';
  $('sheetUrlInput').value = '';
  $('icalUrlInput').value = '';
  $('jsonUrlInput').value = '';
  $('jsonPathInput').value = '';
}

window.editConnector = (id) => {
  const c = (appState.config?.connectors || []).find((item) => item.id === id);
  if (!c) return;
  const pill = document.querySelector(`#connectorTypePills .type-pill[data-type="${c.type}"]`);
  if (pill) pill.click();
  appState.editingConnectorId = c.id;
  $('cancelEditBtn').classList.remove('hidden');
  $('addConnectorHeading').textContent = `${tMsg('Edit Koneksi', 'Edit Connector')}: ${c.name}`;
  if (c.type === 'notion') {
    $('notionUrlInput').value = c.url || '';
  } else if (c.type === 'google-sheet') {
    $('sheetUrlInput').value = c.url || '';
    $('sheetPreferDmy').checked = c.preferDMY !== false;
  } else if (c.type === 'ical') {
    $('icalUrlInput').value = c.url || '';
  } else if (c.type === 'json') {
    $('jsonUrlInput').value = c.url || '';
    $('jsonPathInput').value = c.arrayPath || '';
  }
  showToast(
    tMsg(
      `Mode edit untuk "${c.name}". Klik "Periksa & Baca Link" untuk memperbarui kolom.`,
      `Editing "${c.name}". Click "Inspect Link" to update columns.`
    ),
    'info'
  );
};

window.toggleConnector = async (id, enabled) => {
  try {
    const res = await api(`/api/connectors/${encodeURIComponent(id)}`, 'PATCH', { enabled });
    appState.config = res.config;
    renderSavedConnectors();
    showToast(tMsg('Status koneksi diperbarui.', 'Connector status updated.'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.deleteConnector = async (id) => {
  try {
    const res = await api(`/api/connectors/${encodeURIComponent(id)}`, 'DELETE');
    appState.config = res.config;
    renderSavedConnectors();
    renderDashboard();
    showToast(tMsg('Koneksi dihapus.', 'Connector removed.'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
};

async function runSync(notify = false) {
  const btn = notify ? $('syncNotifyBtn') : $('syncOnlyBtn');
  btn.disabled = true;
  try {
    const res = await api('/api/sync', 'POST', { notify });
    appState.audit = res.audit;
    renderDashboard();
    if (notify) {
      const okCount = (res.deliveries || []).filter((d) => d.ok).length;
      const failMsgs = (res.deliveries || []).filter((d) => !d.ok).map((d) => `${d.channel}: ${d.error}`);
      if (failMsgs.length > 0) {
        showToast(tMsg(`Terkirim ${okCount}, gagal: ${failMsgs.join('; ')}`, `Sent ${okCount}, failed: ${failMsgs.join('; ')}`), 'error');
      } else {
        showToast(tMsg(`Sync & kirim notifikasi berhasil (${okCount} channel).`, `Synced & notified (${okCount} channel(s)).`), 'success');
      }
    } else {
      showToast(tMsg('Sinkronisasi selesai!', 'Sync completed!'), 'success');
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function init() {
  const status = await api('/api/status');
  appState.config = status.config;
  appState.audit = status.audit;
  appState.workday = status.workday;
  $('dataDirText').textContent = status.dataDir;
  $('platformBadge').textContent = status.platform;

  populateFormsFromConfig();
  renderDashboard();
  renderSavedConnectors();
  renderWhatsAppState(status.whatsapp);

  // Live SSE updates
  if (appState.sse) {
    appState.sse.close();
  }
  const evt = new EventSource('/api/events');
  appState.sse = evt;
  evt.addEventListener('whatsapp', (e) => renderWhatsAppState(JSON.parse(e.data)));
  evt.addEventListener('audit', (e) => {
    const payload = JSON.parse(e.data);
    appState.audit = payload.audit;
    renderDashboard();
  });
  evt.addEventListener('log', (e) => {
    const payload = JSON.parse(e.data);
    appendLog(payload.message);
  });

  // Auto-refresh stale dashboard data when user opens UI (> 15 min old)
  const hasEnabled = (status.config?.connectors || []).some((c) => c.enabled);
  const lastAt = status.audit?.generatedAt ? Date.parse(status.audit.generatedAt) : 0;
  if (hasEnabled && (!lastAt || Date.now() - lastAt > 15 * 60_000)) {
    void runSync(false);
  }

  try {
    appState.mcpSnippets = await api('/api/mcp/config');
    renderMcpSnippet();
  } catch {
    // Non-fatal
  }

  try {
    const clientsRes = await api('/api/mcp/clients');
    appState.mcpClients = clientsRes.clients || [];
    renderMcpClients(appState.mcpClients);
  } catch {
    // Non-fatal
  }

  try {
    const asRes = await api('/api/autostart');
    appState.autostart = asRes.autostart;
    renderAutostart(appState.autostart);
  } catch {
    // Non-fatal
  }

  updateConnectorActionButtons();
}

async function runAsk(questionText) {
  const q = (questionText || '').trim() || 'overview';
  const btn = $('askSubmitBtn');
  btn.disabled = true;
  try {
    const res = await api('/api/ask', 'POST', { question: q, allowFallback: true });
    $('askAnswerBox').classList.remove('hidden');
    const metaLabel = res.usedFallback
      ? `${res.model} (fallback: ${res.fallbackNote})`
      : `${res.provider} · ${res.model}`;
    $('askAnswerMeta').textContent = metaLabel;
    $('askAnswerText').textContent = res.answer;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

document.querySelectorAll('#askShortcutsRow .shortcut-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    const id = pill.dataset.shortcut;
    $('askQuestionInput').value = pill.textContent;
    void runAsk(id);
  });
});

$('askSubmitBtn').addEventListener('click', () => {
  void runAsk($('askQuestionInput').value);
});

$('askQuestionInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    void runAsk($('askQuestionInput').value);
  }
});

$('copyAskPromptBtn').addEventListener('click', async () => {
  try {
    const q =
      $('askQuestionInput').value.trim() ||
      tMsg(
        'Hari ini apa yang sudah, apa yang belum, apa yang sedang kukerjakan, dan apa yang tertinggal?',
        'What have I finished today, what is unfinished, what am I working on, and what is overdue?'
      );
    const res = await api('/api/ask/prompt', 'POST', { question: q });
    await navigator.clipboard.writeText(res.prompt);
    showToast(
      tMsg(
        'Konteks + pertanyaan disalin! Tinggal paste ke Antigravity / ChatGPT / Claude.',
        'Context + question copied! Paste directly into Antigravity / ChatGPT / Claude.'
      ),
      'success'
    );
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('copyAnswerBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('askAnswerText').textContent);
    showToast(tMsg('Jawaban disalin!', 'Answer copied!'), 'success');
  } catch {
    showToast(tMsg('Gagal menyalin otomatis.', 'Failed to copy.'), 'error');
  }
});

$('closeAnswerBtn').addEventListener('click', () => {
  $('askAnswerBox').classList.add('hidden');
});

$('aiProviderSelect').addEventListener('change', updateAiFormVisibility);

$('saveAiBtn').addEventListener('click', async () => {
  try {
    const res = await api('/api/config', 'PUT', {
      ai: {
        provider: $('aiProviderSelect').value,
        apiKey: $('aiApiKeyInput').value.trim(),
        model: $('aiModelInput').value.trim(),
        baseUrl: $('aiBaseUrlInput').value.trim()
      }
    });
    appState.config = res.config;
    $('aiApiKeyInput').value = res.config?.ai?.apiKey || '';
    updateAiFormVisibility();
    showToast(tMsg('Pengaturan AI disimpan!', 'AI settings saved!'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('testAiBtn').addEventListener('click', async () => {
  const btn = $('testAiBtn');
  btn.disabled = true;
  try {
    await api('/api/config', 'PUT', {
      ai: {
        provider: $('aiProviderSelect').value,
        apiKey: $('aiApiKeyInput').value.trim(),
        model: $('aiModelInput').value.trim(),
        baseUrl: $('aiBaseUrlInput').value.trim()
      }
    });
    const res = await api('/api/ask', 'POST', { question: 'todo_today', allowFallback: false });
    showToast(
      tMsg(`Tes AI sukses (${res.provider} · ${res.model})!`, `AI test passed (${res.provider} · ${res.model})!`),
      'success'
    );
    $('askAnswerBox').classList.remove('hidden');
    $('askAnswerMeta').textContent = `${res.provider} · ${res.model}`;
    $('askAnswerText').textContent = res.answer;
    switchTab('dashboard');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

document.querySelectorAll('#mcpClientPills .type-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    appState.selectedMcpTab = pill.dataset.mcp;
    document.querySelectorAll('#mcpClientPills .type-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    renderMcpSnippet();
  });
});

$('copyMcpBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('mcpSnippetBox').textContent);
    showToast(tMsg('Config MCP disalin ke clipboard!', 'MCP config copied to clipboard!'), 'success');
  } catch {
    showToast(tMsg('Gagal menyalin otomatis.', 'Failed to copy.'), 'error');
  }
});

document.querySelectorAll('.nav-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

$('startWizardBtn').addEventListener('click', () => switchTab('connectors'));
$('goChannelsBtn').addEventListener('click', () => switchTab('channels'));

$('langToggleBtn').addEventListener('click', async () => {
  const next = appState.config?.language === 'id' ? 'en' : 'id';
  try {
    const res = await api('/api/config', 'PUT', { language: next });
    appState.config = res.config;
    applyLanguage(next);
    renderSavedConnectors();
    renderWhatsAppState(appState.whatsapp);
    renderMcpClients(appState.mcpClients);
    renderAutostart(appState.autostart);
    if ((appState.config?.connectors || []).some((c) => c.enabled)) {
      await runSync(false);
    } else {
      const st = await api('/api/status');
      appState.workday = st.workday;
      renderDashboard();
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('syncOnlyBtn').addEventListener('click', () => runSync(false));
$('syncNotifyBtn').addEventListener('click', () => runSync(true));

$('copyDigestBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('digestPreview').textContent);
    showToast(tMsg('Ringkasan disalin ke clipboard!', 'Digest copied to clipboard!'), 'success');
  } catch {
    showToast(tMsg('Gagal menyalin otomatis.', 'Failed to copy automatically.'), 'error');
  }
});

$('cancelEditBtn').addEventListener('click', () => {
  resetConnectorEditor();
});

document.querySelectorAll('#connectorTypePills .type-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    appState.selectedType = pill.dataset.type;
    appState.lastInspect = null;
    appState.editingConnectorId = null;
    $('cancelEditBtn').classList.add('hidden');
    $('addConnectorHeading').textContent = I18N[appState.config?.language || 'id'].addConnectorTitle;
    $('inspectResultBox').classList.add('hidden');
    document.querySelectorAll('#connectorTypePills .type-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    document.querySelectorAll('.connector-form').forEach((f) => f.classList.add('hidden'));
    $(`form-${appState.selectedType}`).classList.remove('hidden');
    updateConnectorActionButtons();
  });
});

$('dashboardSearchInput').addEventListener('input', (e) => {
  appState.searchQuery = e.target.value || '';
  renderDashboard();
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const p = btn.dataset.preset;
    if (p === 'creator') {
      $('rolloverHourInput').value = '6';
      $('radarDaysInput').value = '5';
      $('urgentDaysInput').value = '3';
      $('scheduleTimesInput').value = '08:00, 19:30';
      $('catchupMinutesInput').value = '240';
    } else if (p === 'student') {
      $('rolloverHourInput').value = '6';
      $('radarDaysInput').value = '4';
      $('urgentDaysInput').value = '3';
      $('scheduleTimesInput').value = '07:30, 21:00';
      $('catchupMinutesInput').value = '180';
    } else {
      $('rolloverHourInput').value = '0';
      $('radarDaysInput').value = '3';
      $('urgentDaysInput').value = '2';
      $('scheduleTimesInput').value = '09:00, 17:00';
      $('catchupMinutesInput').value = '120';
    }
    showToast(tMsg('Preset diterapkan! Klik Simpan Aturan & Jadwal untuk menyimpan.', 'Preset applied! Click Save Schedule & Rules to persist.'), 'info');
  });
});

$('inspectLinkBtn').addEventListener('click', async () => {
  const btn = $('inspectLinkBtn');
  btn.disabled = true;
  try {
    const type = appState.selectedType;
    let payload = { type };
    if (type === 'notion') {
      payload.token = $('notionTokenInput').value.trim();
      payload.url = $('notionUrlInput').value.trim();
    } else if (type === 'google-sheet') {
      payload.url = $('sheetUrlInput').value.trim();
      payload.preferDMY = $('sheetPreferDmy').checked;
    } else if (type === 'ical') {
      payload.url = $('icalUrlInput').value.trim();
    } else if (type === 'json') {
      payload.url = $('jsonUrlInput').value.trim();
      payload.arrayPath = $('jsonPathInput').value.trim();
    }

    const res = await api('/api/connectors/inspect', 'POST', payload);
    appState.lastInspect = { type, payload, result: res.result };
    renderMappingUI(type, res.result);
    showToast(
      type === 'ical'
        ? tMsg('Kalender berhasil dibaca!', 'Calendar inspected!')
        : tMsg('Link berhasil dibaca! Cek pemetaan kolom di bawah.', 'Link inspected! Review column mappings below.'),
      'success'
    );
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

$('saveConnectorBtn').addEventListener('click', async () => {
  if (!appState.lastInspect) return;
  const { type, payload, result } = appState.lastInspect;
  const name = $('connNameInput').value.trim() || 'Untitled Source';
  const parseCsvWords = (val) => val.split(',').map((s) => s.trim()).filter(Boolean);

  let connector;
  let saveGlobalNotionToken;

  if (type === 'notion') {
    saveGlobalNotionToken = payload.token;
    connector = {
      type: 'notion',
      name,
      enabled: true,
      url: payload.url,
      databaseId: result.databaseId,
      mapping: {
        titleProp: $('mapNotionTitle').value,
        dateProp: $('mapNotionDate').value,
        statusProp: $('mapNotionStatus').value || undefined,
        doneValues: parseCsvWords($('mapNotionDone').value),
        notesProp: $('mapNotionNotes').value || undefined,
        submittedDateProp: $('mapNotionSub').value || undefined
      }
    };
  } else if (type === 'google-sheet') {
    const numOrUndef = (v) => (v === '' ? undefined : Number(v));
    connector = {
      type: 'google-sheet',
      name,
      enabled: true,
      url: payload.url,
      spreadsheetId: result.spreadsheetId,
      gid: result.gid,
      preferDMY: Boolean(payload.preferDMY),
      startDateFilter: $('mapSheetStartFilter').value.trim() || undefined,
      mapping: {
        titleCol: Number($('mapSheetTitle').value),
        dateCol: Number($('mapSheetDate').value),
        statusCol: numOrUndef($('mapSheetStatus').value),
        doneValues: parseCsvWords($('mapSheetDone').value),
        submittedDateCol: numOrUndef($('mapSheetSub').value)
      }
    };
  } else if (type === 'ical') {
    connector = {
      type: 'ical',
      name,
      enabled: true,
      url: result.normalizedUrl
    };
  } else if (type === 'json') {
    connector = {
      type: 'json',
      name,
      enabled: true,
      url: payload.url,
      arrayPath: result.resolvedArrayPath === '(root)' ? undefined : result.resolvedArrayPath,
      mapping: {
        titleField: $('mapJsonTitle').value,
        dateField: $('mapJsonDate').value,
        statusField: $('mapJsonStatus').value || undefined,
        doneValues: parseCsvWords($('mapJsonDone').value),
        submittedDateField: $('mapJsonSub').value || undefined
      }
    };
  }

  try {
    if (appState.editingConnectorId) {
      connector.id = appState.editingConnectorId;
      const prev = (appState.config?.connectors || []).find((c) => c.id === appState.editingConnectorId);
      if (prev) connector.enabled = prev.enabled;
    }
    const res = await api('/api/connectors', 'POST', { connector, saveGlobalNotionToken });
    appState.config = res.config;
    resetConnectorEditor();
    renderSavedConnectors();
    showToast(tMsg('Koneksi disimpan! Mengambil data...', 'Connector saved! Syncing data...'), 'success');
    await runSync(false);
    switchTab('dashboard');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// WhatsApp actions
$('waConnectBtn').addEventListener('click', async () => {
  try {
    const res = await api('/api/notifiers/whatsapp/connect', 'POST', {});
    renderWhatsAppState(res.whatsapp);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('waDisconnectBtn').addEventListener('click', async () => {
  try {
    const res = await api('/api/notifiers/whatsapp/disconnect', 'POST', { clearSession: true });
    renderWhatsAppState(res.whatsapp);
    showToast(tMsg('Sesi WhatsApp diputus.', 'WhatsApp session disconnected.'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('waTestBtn').addEventListener('click', async () => {
  try {
    await api('/api/notifiers/whatsapp/test', 'POST', {
      targetPhone: $('waTargetInput').value.trim(),
      defaultCountryCode: $('waCountryCodeInput').value.trim()
    });
    showToast(tMsg('Pesan tes WhatsApp terkirim!', 'WhatsApp test message sent!'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// Telegram actions
$('tgVerifyBtn').addEventListener('click', async () => {
  try {
    const res = await api('/api/notifiers/telegram/verify', 'POST', { botToken: $('tgTokenInput').value.trim() });
    $('tgBotBadge').textContent = `@${res.bot.username || res.bot.firstName}`;
    showToast(tMsg(`Bot terverifikasi: @${res.bot.username}`, `Bot verified: @${res.bot.username}`), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('tgDetectChatBtn').addEventListener('click', async () => {
  try {
    const res = await api('/api/notifiers/telegram/detect-chat', 'POST', { botToken: $('tgTokenInput').value.trim() });
    const box = $('tgDetectedChats');
    if (!res.chats || res.chats.length === 0) {
      box.innerHTML = `<div class="empty-state">${tMsg('Belum ada chat masuk. Kirim /start ke botmu di Telegram lalu klik lagi.', 'No chats found yet. Send /start to your bot in Telegram and click again.')}</div>`;
      return;
    }
    box.innerHTML = res.chats
      .map(
        (c) => `<button type="button" class="chat-pick-btn" data-chat="${escapeHtml(c.chatId)}">${escapeHtml(c.label)} (${escapeHtml(c.chatId)})</button>`
      )
      .join('');
    box.querySelectorAll('.chat-pick-btn').forEach((b) => {
      b.addEventListener('click', () => {
        $('tgChatIdInput').value = b.dataset.chat;
        showToast(tMsg(`Chat ID ${b.dataset.chat} dipilih.`, `Selected Chat ID ${b.dataset.chat}.`), 'success');
      });
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('tgTestBtn').addEventListener('click', async () => {
  try {
    await api('/api/notifiers/telegram/test', 'POST', {
      botToken: $('tgTokenInput').value.trim(),
      chatId: $('tgChatIdInput').value.trim()
    });
    showToast(tMsg('Pesan tes Telegram terkirim!', 'Telegram test message sent!'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('desktopTestBtn').addEventListener('click', async () => {
  try {
    await api('/api/notifiers/desktop/test', 'POST', {});
    showToast(tMsg('Notifikasi desktop dipicu!', 'Desktop notification triggered!'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('saveChannelsBtn').addEventListener('click', async () => {
  try {
    const res = await api('/api/config', 'PUT', {
      notifiers: {
        whatsapp: {
          enabled: $('waEnabledInput').checked,
          interactiveBot: $('waInteractiveBotInput').checked,
          targetPhone: $('waTargetInput').value.trim(),
          defaultCountryCode: $('waCountryCodeInput').value.trim()
        },
        telegram: {
          enabled: $('tgEnabledInput').checked,
          interactiveBot: $('tgInteractiveBotInput').checked,
          botToken: $('tgTokenInput').value.trim(),
          chatId: $('tgChatIdInput').value.trim()
        },
        desktop: {
          enabled: $('desktopEnabledInput').checked
        }
      }
    });
    appState.config = res.config;
    if (res.config?.notifiers?.telegram) {
      $('tgTokenInput').value = res.config.notifiers.telegram.botToken || '';
    }
    showToast(tMsg('Pengaturan notifikasi disimpan!', 'Notification settings saved!'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('detectTzBtn').addEventListener('click', () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz) $('timezoneInput').value = tz;
});

$('saveSettingsBtn').addEventListener('click', async () => {
  try {
    const times = $('scheduleTimesInput')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await api('/api/config', 'PUT', {
      timezone: $('timezoneInput').value.trim(),
      workdayRolloverHour: Number($('rolloverHourInput').value),
      scheduleTimes: times,
      missedCatchupMinutes: Number($('catchupMinutesInput').value),
      radarDaysAhead: Number($('radarDaysInput').value),
      urgentThresholdDays: Number($('urgentDaysInput').value)
    });
    appState.config = res.config;
    showToast(tMsg('Jadwal & aturan disimpan!', 'Schedule & rules saved!'), 'success');
    const st = await api('/api/status');
    appState.workday = st.workday;
    renderDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

window.itemQuickAction = async (sourceId, itemId, action, dueDate = '') => {
  const res = await api('/api/items/action', 'POST', { sourceId, itemId, action, dueDate });
  appState.audit = res.audit;
  renderDashboard();
  showToast(
    action === 'done'
      ? tMsg('Tugas ditandai selesai!', 'Task marked as done!')
      : tMsg('Deadline digeser +1 hari (besok)!', 'Deadline moved to tomorrow!'),
    'success'
  );
};

window.installMcp = async (clientId) => {
  const res = await api('/api/mcp/install', 'POST', { clientId });
  appState.mcpClients = res.clients || [];
  renderMcpClients(appState.mcpClients);
  const backupNote = res.backupPath ? ` (backup: ${res.backupPath})` : '';
  showToast(
    tMsg(`MCP terpasang di ${res.configPath}${backupNote}`, `MCP installed at ${res.configPath}${backupNote}`),
    'success'
  );
};

document.addEventListener('click', async (e) => {
  const itemBtn = e.target.closest('.js-item-action');
  if (itemBtn) {
    itemBtn.disabled = true;
    try {
      await window.itemQuickAction(
        itemBtn.dataset.source,
        itemBtn.dataset.item,
        itemBtn.dataset.action,
        itemBtn.dataset.due || ''
      );
    } catch (err) {
      showToast(err.message, 'error');
      itemBtn.disabled = false;
    }
    return;
  }

  const mcpBtn = e.target.closest('.js-mcp-install');
  if (mcpBtn) {
    mcpBtn.disabled = true;
    try {
      await window.installMcp(mcpBtn.dataset.clientId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      mcpBtn.disabled = false;
    }
    return;
  }

  const connEditBtn = e.target.closest('.js-conn-edit');
  if (connEditBtn) {
    window.editConnector(connEditBtn.dataset.id);
    return;
  }

  const connToggleBtn = e.target.closest('.js-conn-toggle');
  if (connToggleBtn) {
    await window.toggleConnector(connToggleBtn.dataset.id, connToggleBtn.dataset.nextEnabled === 'true');
    return;
  }

  const connDelBtn = e.target.closest('.js-conn-delete');
  if (connDelBtn) {
    await window.deleteConnector(connDelBtn.dataset.id);
  }
});

$('authUnlockBtn')?.addEventListener('click', async () => {
  const token = $('authTokenInput')?.value.trim() || '';
  if (!token) return;
  try {
    await api('/api/auth/login', 'POST', { token });
    $('authTokenInput').value = '';
    $('authOverlay')?.classList.add('hidden');
    await init();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('tryDemoBtn').addEventListener('click', async () => {
  const btn = $('tryDemoBtn');
  btn.disabled = true;
  try {
    const res = await api('/api/demo', 'POST', {});
    appState.config = res.config;
    appState.audit = res.audit;
    renderDashboard();
    renderSavedConnectors();
    showToast(
      tMsg(
        'Data demo dimuat! Coba klik "✓ Selesai", "+1h", atau Tanya Daybreak.',
        'Demo data loaded! Try "✓ Done", "+1d", or Ask Daybreak.'
      ),
      'success'
    );
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

$('createNotionDbBtn').addEventListener('click', async () => {
  const btn = $('createNotionDbBtn');
  const token = $('notionTokenInput').value.trim();
  const url = $('notionUrlInput').value.trim();
  if (!url) {
    showToast(
      tMsg('Tempel link halaman Notion tempat database ingin dibuat.', 'Paste the Notion page link where the database should be created.'),
      'error'
    );
    return;
  }
  btn.disabled = true;
  try {
    const res = await api('/api/connectors/notion/create-template', 'POST', { token, url });
    appState.config = res.config;
    appState.audit = res.audit;
    populateFormsFromConfig();
    renderSavedConnectors();
    renderDashboard();
    resetConnectorEditor();
    switchTab('dashboard');
    showToast(
      tMsg('Database Notion starter dibuat & disinkronkan!', 'Starter Notion database created & synced!'),
      'success'
    );
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

$('autostartToggleBtn').addEventListener('click', async () => {
  const btn = $('autostartToggleBtn');
  btn.disabled = true;
  try {
    const nextEnabled = !Boolean(appState.autostart?.enabled);
    const res = await api('/api/autostart', 'POST', { enabled: nextEnabled });
    appState.autostart = res.autostart;
    renderAutostart(appState.autostart);
    showToast(
      nextEnabled
        ? tMsg('Autostart diaktifkan!', 'Autostart enabled!')
        : tMsg('Autostart dinonaktifkan.', 'Autostart disabled.'),
      'success'
    );
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
  }
});

init().catch((err) => {
  if (!err?.authRequired) {
    showToast(err.message, 'error');
  }
});
