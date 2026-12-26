import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Monitor,
  Terminal,
} from 'lucide-react';
import {
  downloadWindowsZipBundle,
  generatePacFile,
  generatePowerShellDnsScript,
  generateWindowsBundleFiles,
  triggerTextDownload,
} from '../lib/windowsBuilder';
import type {
  BookmarkItem,
  BrowserSettings,
  DnsProvider,
  DomainDnsRule,
} from '../types/browser';

interface WindowsBuilderPageProps {
  providers: DnsProvider[];
  rules: DomainDnsRule[];
  bookmarks: BookmarkItem[];
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onLogDownload: (filename: string, descriptionFa: string, sizeLabel: string) => void;
}

export function WindowsBuilderPage({
  providers,
  rules,
  bookmarks,
  settings,
  onUpdateSettings,
  onLogDownload,
}: WindowsBuilderPageProps) {
  const files = useMemo(
    () => generateWindowsBundleFiles(providers, rules, bookmarks, settings),
    [providers, rules, bookmarks, settings],
  );
  const [selectedPath, setSelectedPath] = useState(files[0]?.path ?? 'main.js');
  const [building, setBuilding] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [psProviderId, setPsProviderId] = useState(providers[0]?.id ?? 'shatel');

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  async function handleDownloadZip() {
    setBuilding(true);
    setStatusMsg(null);
    try {
      const result = await downloadWindowsZipBundle(providers, rules, bookmarks, settings);
      onLogDownload(
        result.filename,
        'پروژه کامل مرورگر سپهر برای ویندوز ۱۰/۱۱ (آماده تبدیل به .EXE)',
        `${(result.sizeBytes / 1024).toFixed(1)} KB`,
      );
      setStatusMsg('بسته ویندوز با قوانین DNS و نشانک‌های فعلی شما ساخته و دانلود شد.');
    } catch {
      setStatusMsg('در ساخت فایل فشرده خطایی رخ داد.');
    } finally {
      setBuilding(false);
    }
  }

  function handleDownloadPowerShell() {
    const provider = providers.find((p) => p.id === psProviderId) ?? providers[0];
    const script = generatePowerShellDnsScript(provider);
    const filename = `sepehr-dns-${provider.id}.ps1`;
    triggerTextDownload(filename, script);
    onLogDownload(filename, `اسکریپت تعویض سریع DNS ویندوز (${provider.nameFa})`, `${script.length} B`);
    setStatusMsg(`اسکریپت PowerShell برای ${provider.nameFa} دانلود شد.`);
  }

  function handleDownloadPac() {
    const pac = generatePacFile(rules, providers);
    const filename = 'sepehr-routing.pac';
    triggerTextDownload(filename, pac);
    onLogDownload(filename, 'فایل مسیریابی خودکار سایت‌های داخلی ایران (PAC)', `${pac.length} B`);
    setStatusMsg('فایل PAC مسیریابی داخلی ایران دانلود شد.');
  }

  async function handleCopyFile() {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-8 dark:bg-[#0F1520]">
      <div className="mx-auto max-w-[1040px]">
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#0B63CE] dark:text-[#4C9AFF]">
              <Monitor className="h-4 w-4" />
              <span>نسخه دسکتاپ ویندوز ۱۰ و ۱۱</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              ساخت و دانلود بسته بومی ویندوز (.EXE)
            </h1>
            <p className="mt-1.5 max-w-[66ch] text-sm leading-6 text-[#475569] dark:text-[#94A3B8]">
              تمام قوانین DNS، نشانک‌ها و تنظیمات سرعت شما در یک پروژه سبک Electron قرار
              می‌گیرد که با یک کلیک روی ویندوز اجرا یا به فایل <span className="font-mono">.exe</span> پرتابل تبدیل می‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={building}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0B63CE] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0951A8] disabled:opacity-60 whitespace-nowrap dark:bg-[#4C9AFF] dark:text-[#0B1220]"
          >
            <Download className="h-4 w-4" />
            {building ? 'در حال بسته‌بندی...' : 'دانلود پروژه ویندوز (ZIP)'}
          </button>
        </header>

        {statusMsg && (
          <p className="mt-4 rounded-lg bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#047857] dark:bg-[#102B22] dark:text-[#6EE7B7]">
            {statusMsg}
          </p>
        )}

        {/* Build Parameters */}
        <section className="mt-6 grid grid-cols-1 gap-4 border-b border-[#E5EAF2] pb-6 sm:grid-cols-3 dark:border-[#232C3D]">
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#DCE3EE] bg-[#F8FAFD] p-4 dark:border-[#263042] dark:bg-[#131A26]">
            <label className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
              سقف حافظه رم (JavaScript Heap)
            </label>
            <select
              value={settings.windowsHeapMb}
              onChange={(e) => onUpdateSettings({ windowsHeapMb: Number(e.target.value) })}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
            >
              <option value={256}>256 MB (فوق سبک)</option>
              <option value={512}>512 MB (پیشنهادی)</option>
              <option value={1024}>1024 MB (تعدادی تب زیاد)</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE3EE] bg-[#F8FAFD] p-4 dark:border-[#263042] dark:bg-[#131A26]">
            <div>
              <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                فعال‌سازی DNS-over-HTTPS
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                تعویض DNS داخل خود برنامه
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.windowsEnableDoh}
              onClick={() => onUpdateSettings({ windowsEnableDoh: !settings.windowsEnableDoh })}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                settings.windowsEnableDoh
                  ? 'bg-[#0B63CE] dark:bg-[#4C9AFF]'
                  : 'bg-[#CBD5E1] dark:bg-[#334155]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings.windowsEnableDoh ? 'right-0.5' : 'right-[22px]'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE3EE] bg-[#F8FAFD] p-4 dark:border-[#263042] dark:bg-[#131A26]">
            <div>
              <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                شتاب‌دهنده سخت‌افزاری GPU
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                پخش روان‌تر ویدیو در آپارات و وب
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.windowsHwAccel}
              onClick={() => onUpdateSettings({ windowsHwAccel: !settings.windowsHwAccel })}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                settings.windowsHwAccel
                  ? 'bg-[#0B63CE] dark:bg-[#4C9AFF]'
                  : 'bg-[#CBD5E1] dark:bg-[#334155]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings.windowsHwAccel ? 'right-0.5' : 'right-[22px]'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Quick Windows Utilities */}
        <section className="mt-6 flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 md:flex-row md:items-center dark:border-[#232C3D]">
          <div className="flex items-start gap-3">
            <Terminal className="mt-0.5 h-5 w-5 shrink-0 text-[#0B63CE] dark:text-[#4C9AFF]" />
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                ابزارهای سریع DNS برای ویندوز
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                در صورت نیاز می‌توانید اسکریپت PowerShell تعویض DNS یا فایل مسیریابی PAC را جداگانه دانلود کنید.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={psProviderId}
              onChange={(e) => setPsProviderId(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameFa}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleDownloadPowerShell}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap dark:border-[#334155] dark:bg-[#161D29] dark:text-[#F1F5F9]"
            >
              دانلود .ps1
            </button>
            <button
              type="button"
              onClick={handleDownloadPac}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap dark:border-[#334155] dark:bg-[#161D29] dark:text-[#F1F5F9]"
            >
              دانلود .pac
            </button>
          </div>
        </section>

        {/* File Inspector */}
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              پیش‌نمایش فایل‌های تولیدشده ({files.length} فایل)
            </h2>
            <button
              type="button"
              onClick={() => void handleCopyFile()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B63CE] hover:underline dark:text-[#4C9AFF]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'کپی شد' : 'کپی محتوای فایل'}
            </button>
          </div>

          <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#DCE3EE] md:grid-cols-[240px_1fr] dark:border-[#263042]">
            <nav className="divide-y divide-[#EEF2F7] border-b border-[#DCE3EE] bg-[#F8FAFD] md:border-b-0 md:border-l dark:divide-[#1F2736] dark:border-[#263042] dark:bg-[#131A26]">
              {files.map((file) => {
                const active = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`flex w-full items-start gap-2 px-3.5 py-2.5 text-right transition-colors ${
                      active
                        ? 'bg-[#EFF6FF] text-[#0B63CE] dark:bg-[#1C2A42] dark:text-[#6EADFF]'
                        : 'text-[#334155] hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#1B2434]'
                    }`}
                  >
                    <FileCode2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-medium" dir="ltr">
                        {file.path}
                      </div>
                      <div className="truncate text-[11px] opacity-80">{file.titleFa}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <pre
              className="max-h-[420px] overflow-auto bg-[#0F172A] p-4 font-mono text-xs leading-6 text-[#E2E8F0]"
              dir="ltr"
            >
              <code>{activeFile?.content}</code>
            </pre>
          </div>
        </section>

        {/* Simple 3-step run instructions */}
        <section className="mt-8 border-t border-[#E5EAF2] pt-6 dark:border-[#232C3D]">
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            راهنمای اجرای سریع روی ویندوز
          </h2>
          <ol className="mt-3 space-y-2 text-xs leading-6 text-[#475569] dark:text-[#CBD5E1]">
            <li>۰۱. فایل فشرده ZIP را دانلود کرده و در یک پوشه روی ویندوز از حالت فشرده خارج کنید.</li>
            <li>۰۲. روی فایل <span className="font-mono font-medium">build-windows.bat</span> دوبار کلیک کنید تا مرورگر با قوانین DNS شما اجرا شود.</li>
            <li>۰۳. برای ساخت فایل نصبی و پرتابل مستقل، در همان پوشه دستور <span className="font-mono font-medium">npm run build:win</span> را اجرا کنید.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
