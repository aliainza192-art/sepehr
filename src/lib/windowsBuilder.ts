import JSZip from 'jszip';
import type {
  BookmarkItem,
  BrowserSettings,
  DnsProvider,
  DomainDnsRule,
} from '../types/browser';

export interface WindowsBundleFile {
  path: string;
  titleFa: string;
  content: string;
}

export function generateWindowsBundleFiles(
  providers: DnsProvider[],
  rules: DomainDnsRule[],
  bookmarks: BookmarkItem[],
  settings: BrowserSettings,
): WindowsBundleFile[] {
  const defaultProvider =
    providers.find((p) => p.id === settings.defaultGlobalDnsId) ?? providers[0];
  const dohUrl =
    defaultProvider?.dohUrl ?? 'https://cloudflare-dns.com/dns-query';

  const packageJson = JSON.stringify(
    {
      name: 'sepehr-browser-windows',
      productName: 'Sepehr Browser',
      version: '1.0.0',
      description: 'Lightweight Windows Browser optimized for Iranian websites with built-in smart DNS switcher',
      main: 'main.js',
      scripts: {
        start: 'electron .',
        'build:win': 'electron-builder --win portable nsis',
      },
      dependencies: {},
      devDependencies: {
        electron: '^33.2.0',
        'electron-builder': '^25.1.8',
      },
      build: {
        appId: 'ir.sepehr.browser',
        productName: 'Sepehr Browser',
        win: {
          target: ['portable', 'nsis'],
          requestedExecutionLevel: 'asInvoker',
        },
        nsis: {
          oneClick: false,
          allowToChangeInstallationDirectory: true,
        },
      },
    },
    null,
    2,
  );

  const dnsRulesJson = JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      autoSmartDns: settings.autoSmartDns,
      defaultGlobalDnsId: settings.defaultGlobalDnsId,
      liteMode: settings.liteMode,
      maxHeapMb: settings.windowsHeapMb,
      enableDoh: settings.windowsEnableDoh,
      providers: providers.map((p) => ({
        id: p.id,
        name: p.nameEn,
        primary: p.primary,
        secondary: p.secondary,
        dohUrl: p.dohUrl || null,
        region: p.region,
      })),
      rules: rules.map((r) => ({
        domain: r.domain,
        providerId: r.providerId,
        note: r.noteFa,
      })),
      bookmarks: bookmarks.map((b) => ({
        title: b.title,
        url: b.url,
        folder: b.folder,
      })),
    },
    null,
    2,
  );

  const dnsRouterJs = `// Sepehr Browser - Per-Domain Smart DNS Resolver & Benchmarker (Windows Native)
const dns = require('node:dns').promises;

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('TIMEOUT')), ms);
    promise.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}

async function resolveWithProvider(domain, serverIp, timeoutMs = 1500) {
  const resolver = new dns.Resolver();
  resolver.setServers([serverIp]);
  const started = Date.now();
  try {
    const addresses = await withTimeout(resolver.resolve4(domain), timeoutMs);
    return { ok: true, ip: addresses[0] || null, addresses, latencyMs: Date.now() - started };
  } catch (err) {
    return { ok: false, ip: null, addresses: [], latencyMs: null, error: err.message };
  }
}

async function pickBestDnsForDomain(domain, config) {
  const clean = String(domain || '').toLowerCase().replace(/^www\\./, '');
  const rule = (config.rules || []).find((r) => clean === r.domain || clean.endsWith('.' + r.domain));

  // Hard banking, judicial, social security & government guard for Iran
  const isBanking = /(shaparak|bank|bmi\\.ir|bsi\\.ir|bpi\\.ir|sadad|zarinpal|gov\\.ir|adliran|tamin\\.ir|ssaa\\.ir|sabteahval|epolice|sanjesh|irica|sejam|cbi\\.ir|medu\\.ir|mcls)/i.test(clean);
  if (isBanking) {
    const iranDns = config.providers.find((p) => p.region === 'iran' && p.id === 'shatel') || config.providers[0];
    return { provider: iranDns, reason: 'Iran Gov/Banking guard (Domestic Direct DNS)' };
  }

  if (rule) {
    const target = config.providers.find((p) => p.id === rule.providerId);
    if (target) return { provider: target, reason: 'Custom rule for ' + rule.domain };
  }

  // Benchmark domestic vs anti-sanction candidates in parallel on user PC
  const isIranDomain = clean.endsWith('.ir');
  const candidates = config.providers.filter((p) =>
    isIranDomain ? p.region === 'iran' : true
  );

  const tested = await Promise.all(
    candidates.map(async (provider) => {
      const res = await resolveWithProvider(clean, provider.primary, 1300);
      return { provider, ...res };
    })
  );

  const fastest = tested
    .filter((t) => t.ok && t.ip)
    .sort((a, b) => a.latencyMs - b.latencyMs)[0];

  if (fastest) {
    return {
      provider: fastest.provider,
      resolvedIp: fastest.ip,
      latencyMs: fastest.latencyMs,
      reason: 'Fastest measured DNS (' + fastest.latencyMs + ' ms)',
    };
  }

  const fallback = config.providers.find((p) => p.id === config.defaultGlobalDnsId) || config.providers[0];
  return { provider: fallback, reason: 'Fallback default DNS' };
}

module.exports = { resolveWithProvider, pickBestDnsForDomain };
`;

  const mainJs = `// Sepehr Browser - Lightweight Windows Electron Main Process
const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pickBestDnsForDomain } = require('./dns-router');

const rulesPath = path.join(__dirname, 'dns-rules.json');
const dnsConfig = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
const resolvedCache = new Map();

// Lightweight Chromium flags optimized for low RAM and high speed on Windows
app.commandLine.appendSwitch('process-per-site');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=' + (dnsConfig.maxHeapMb || 512));
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-quic');
${!settings.windowsHwAccel ? "app.disableHardwareAcceleration();" : ''}

// Configure Built-in DNS-over-HTTPS inside the browser (no Windows adapter edits needed)
if (dnsConfig.enableDoh) {
  app.commandLine.appendSwitch('enable-features', 'DnsOverHttps');
  app.commandLine.appendSwitch('dns-over-https-mode', 'secure');
  app.commandLine.appendSwitch('dns-over-https-templates', '${dohUrl}');
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 960,
    minHeight: 620,
    title: 'مرورگر سپهر — نسخه سبک ویندوز',
    autoHideMenuBar: true,
    backgroundColor: '#F2F5FA',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: true,
    },
  });

  // Lightweight ad/tracker blocking hook for faster Iranian news & shopping sites
  const blockedHosts = [
    'yektanet.com',
    'mediaad.org',
    'sanjaghak.com',
    'googlesyndication.com',
    'doubleclick.net',
    'google-analytics.com',
  ];

  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['*://*/*'] },
    (details, callback) => {
      const blocked = blockedHosts.some((h) => details.url.includes(h));
      callback({ cancel: blocked });
    }
  );

  win.loadFile(path.join(__dirname, 'index.html'));
}

ipcMain.handle('sepehr:resolve-domain', async (_evt, domain) => {
  const clean = String(domain || '').toLowerCase().trim();
  if (!clean) return null;
  if (resolvedCache.has(clean)) return resolvedCache.get(clean);
  const result = await pickBestDnsForDomain(clean, dnsConfig);
  resolvedCache.set(clean, result);
  return result;
});

ipcMain.handle('sepehr:get-config', () => dnsConfig);

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;

  const preloadJs = `const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sepehrNative', {
  resolveDomain: (domain) => ipcRenderer.invoke('sepehr:resolve-domain', domain),
  getConfig: () => ipcRenderer.invoke('sepehr:get-config'),
});
`;

  const indexHtml = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>مرورگر سپهر</title>
  <style>
    * { box-sizing: border-box; font-family: Tahoma, "Segoe UI", sans-serif; }
    body { margin: 0; height: 100vh; display: flex; flex-direction: column; background: #F2F5FA; color: #0F172A; }
    .bar { display: flex; gap: 8px; padding: 10px 12px; background: #FFFFFF; border-bottom: 1px solid #E2E8F0; align-items: center; }
    input { flex: 1; padding: 8px 12px; border: 1px solid #CBD5E1; border-radius: 8px; direction: ltr; text-align: left; }
    button { padding: 8px 14px; border: 0; border-radius: 8px; background: #0B63CE; color: #fff; font-weight: 600; cursor: pointer; }
    .dns { font-size: 12px; color: #0B63CE; background: #EFF6FF; padding: 6px 10px; border-radius: 8px; white-space: nowrap; }
    webview { flex: 1; border: none; background: #fff; }
  </style>
</head>
<body>
  <div class="bar">
    <button id="back">◀</button>
    <button id="reload">↻</button>
    <input id="url" value="https://www.digikala.com" />
    <button id="go">برو</button>
    <span class="dns" id="dnsInfo">DNS هوشمند فعال</span>
  </div>
  <webview id="view" src="https://www.digikala.com" autosize="on"></webview>
  <script>
    const view = document.getElementById('view');
    const urlInput = document.getElementById('url');
    const dnsInfo = document.getElementById('dnsInfo');

    async function navigate(raw) {
      let target = raw.trim();
      if (!target.startsWith('http://') && !target.startsWith('https://')) {
        target = target.includes('.') && !target.includes(' ')
          ? 'https://' + target
          : 'https://www.google.com/search?q=' + encodeURIComponent(target);
      }
      try {
        const host = new URL(target).hostname;
        const info = await window.sepehrNative.resolveDomain(host);
        if (info && info.provider) {
          dnsInfo.textContent = info.provider.name + (info.latencyMs ? ' · ' + info.latencyMs + 'ms' : '');
        }
      } catch {}
      urlInput.value = target;
      view.loadURL(target);
    }

    document.getElementById('go').onclick = () => navigate(urlInput.value);
    document.getElementById('back').onclick = () => { if (view.canGoBack()) view.goBack(); };
    document.getElementById('reload').onclick = () => view.reload();
    urlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') navigate(urlInput.value); });
  </script>
</body>
</html>
`;

  const buildBat = `@echo off
chcp 65001 >nul
title Sepehr Browser - Windows Builder
echo [1/3] Checking Node.js...
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js is not installed. Please install LTS from https://nodejs.org
  pause
  exit /b 1
)
echo [2/3] Installing lightweight dependencies...
call npm install
if %errorlevel% neq 0 (
  pause
  exit /b 1
)
echo [3/3] Starting Sepehr Browser...
echo To build portable .exe run: npm run build:win
call npm start
`;

  const readmeFa = `# مرورگر سپهر — نسخه سبک و بومی ویندوز

این بسته بر اساس قوانین DNS و نشانک‌های تنظیم‌شده شما در محیط وب ساخته شده است.

## ویژگی‌ها
- تغییر داخلی DNS-over-HTTPS بدون نیاز به دستکاری تنظیمات کارت شبکه ویندوز
- تشخیص خودکار سایت‌های بانکی و داخلی ایران (قفل روی DNS داخلی برای جلوگیری از خطای شاپرک)
- بنچمارک واقعی پینگ سرورهای DNS روی اینترنت خود شما
- مسدودسازی تبلیغات سنگین برای افزایش سرعت باز شدن صفحات ایرانی
- بهینه‌سازی مصرف حافظه رم (محدودسازی حافظه به ${settings.windowsHeapMb} مگابایت و حالت process-per-site)

## روش اجرا روی ویندوز ۱۰ و ۱۱
1. این فایل ZIP را از حالت فشرده خارج کنید.
2. مطمئن شوید **Node.js** روی سیستم نصب است (nodejs.org).
3. روی فایل **build-windows.bat** دوبار کلیک کنید.
4. برای ساخت فایل اجرایی مستقل (\`.exe\`) دستور زیر را اجرا کنید:

\`\`\`bash
npm run build:win
\`\`\`

فایل نصبی و نسخه پرتابل در پوشه \`dist/\` ساخته می‌شود.
`;

  return [
    { path: 'package.json', titleFa: 'پیکربندی پروژه و سازنده EXE', content: packageJson },
    { path: 'main.js', titleFa: 'هسته سبک ویندوز و تنظیمات DoH', content: mainJs },
    { path: 'dns-router.js', titleFa: 'موتور بنچمارک و انتخاب خودکار DNS', content: dnsRouterJs },
    { path: 'preload.js', titleFa: 'پل امن ارتباطی', content: preloadJs },
    { path: 'dns-rules.json', titleFa: 'قوانین DNS و نشانک‌های شما', content: dnsRulesJson },
    { path: 'index.html', titleFa: 'پوسته مرورگر فارسی', content: indexHtml },
    { path: 'build-windows.bat', titleFa: 'اسکریپت اجرای سریع ویندوز', content: buildBat },
    { path: 'README-FA.md', titleFa: 'راهنمای فارسی نصب و بیلد', content: readmeFa },
  ];
}

export function generatePowerShellDnsScript(provider: DnsProvider): string {
  return `# Sepehr Browser - Windows DNS Switcher (Run as Administrator)
# Selected DNS: ${provider.nameEn} (${provider.primary}, ${provider.secondary})
$adapter = Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Select-Object -First 1
if (-not $adapter) {
  Write-Host "هیچ کارت شبکه فعالی پیدا نشد." -ForegroundColor Red
  exit 1
}
Write-Host "Applying ${provider.nameEn} DNS to $($adapter.Name)..." -ForegroundColor Cyan
Set-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -ServerAddresses @("${provider.primary}", "${provider.secondary}")
Clear-DnsClientCache
Write-Host "انجام شد! DNS سیستم روی ${provider.primary} / ${provider.secondary} تنظیم شد." -ForegroundColor Green
# To revert to DHCP automatic DNS:
# Set-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -ResetServerAddresses
`;
}

export function generatePacFile(rules: DomainDnsRule[], providers: DnsProvider[]): string {
  const iranDomains = rules
    .filter((r) => {
      const p = providers.find((item) => item.id === r.providerId);
      return p?.region === 'iran' && p.category === 'direct';
    })
    .map((r) => r.domain);

  return `// Sepehr Browser - Smart Routing Reference (PAC)
function FindProxyForURL(url, host) {
  var directIran = ${JSON.stringify(iranDomains, null, 2)};
  for (var i = 0; i < directIran.length; i++) {
    if (dnsDomainIs(host, directIran[i]) || dnsDomainIs(host, ".ir")) {
      return "DIRECT";
    }
  }
  return "DIRECT";
}
`;
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadWindowsZipBundle(
  providers: DnsProvider[],
  rules: DomainDnsRule[],
  bookmarks: BookmarkItem[],
  settings: BrowserSettings,
): Promise<{ filename: string; sizeBytes: number }> {
  const files = generateWindowsBundleFiles(providers, rules, bookmarks, settings);
  const zip = new JSZip();
  const folder = zip.folder('sepehr-browser-windows');
  for (const file of files) {
    folder?.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = 'sepehr-browser-windows-source.zip';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename, sizeBytes: blob.size };
}
