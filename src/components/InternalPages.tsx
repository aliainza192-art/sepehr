import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Bookmark,
  Download,
  ExternalLink,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  SEARCH_ENGINES,
  extractDomain,
  formatRelativeTimeFa,
  getDomainAccentColor,
} from '../data/defaults';
import { triggerTextDownload } from '../lib/windowsBuilder';
import type {
  BookmarkItem,
  BrowserExtension,
  BrowserSettings,
  DnsProvider,
  DownloadItem,
  HistoryItem,
  SearchEngineId,
  ThemePreference,
} from '../types/browser';

/* ================= BOOKMARKS ================= */
interface BookmarksPageProps {
  bookmarks: BookmarkItem[];
  onOpenUrl: (url: string) => void;
  onAddBookmark: (item: BookmarkItem) => void;
  onDeleteBookmark: (id: string) => void;
  onLogDownload: (filename: string, descriptionFa: string, sizeLabel: string) => void;
}

export function BookmarksPage({
  bookmarks,
  onOpenUrl,
  onAddBookmark,
  onDeleteBookmark,
  onLogDownload,
}: BookmarksPageProps) {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('همه');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [folder, setFolder] = useState('پرکاربرد ایرانی');

  const folders = ['همه', ...Array.from(new Set(bookmarks.map((b) => b.folder)))];
  const filtered = bookmarks.filter((b) => {
    const matchFolder = folderFilter === 'همه' || b.folder === folderFilter;
    const q = search.trim().toLowerCase();
    const matchQuery = !q || b.title.toLowerCase().includes(q) || b.domain.toLowerCase().includes(q);
    return matchFolder && matchQuery;
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    const domain = extractDomain(normalized);
    if (!domain) return;
    const label = title.trim() || domain;
    onAddBookmark({
      id: `bm-${Date.now()}`,
      title: label,
      url: normalized,
      folder: folder.trim() || 'عمومی',
      domain,
      shortLabel: label.replace(/\s+/g, '').slice(0, 2),
      accentColor: getDomainAccentColor(domain),
      createdAt: Date.now(),
    });
    setTitle('');
    setUrl('');
  }

  function handleExport() {
    const json = JSON.stringify(bookmarks, null, 2);
    triggerTextDownload('sepehr-bookmarks.json', json, 'application/json;charset=utf-8');
    onLogDownload('sepehr-bookmarks.json', 'پشتیبان نشانک‌های مرورگر سپهر', `${(json.length / 1024).toFixed(1)} KB`);
  }

  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-8 dark:bg-[#0F1520]">
      <div className="mx-auto max-w-[960px]">
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">نشانک‌ها</h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">
              {bookmarks.length} سایت ذخیره‌شده با دسترسی یک‌کلیک در نوار نشانک‌ها
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#1E2738]"
          >
            <Download className="h-3.5 w-3.5" />
            خروجی JSON
          </button>
        </header>

        <form onSubmit={handleAdd} className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان سایت"
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
          />
          <input
            type="text"
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://varzesh3.com"
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
          />
          <input
            type="text"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="نام پوشه"
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#0951A8] dark:bg-[#4C9AFF] dark:text-[#0B1220]"
          >
            <Plus className="h-4 w-4" />
            افزودن نشانک
          </button>
        </form>

        <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EEF2F8] p-1 dark:bg-[#172030]">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  folderFilter === f
                    ? 'bg-white text-[#0F172A] shadow-sm dark:bg-[#263248] dark:text-white'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در نشانک‌ها..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pl-3 pr-9 text-xs text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
            />
          </div>
        </div>

        <div className="mt-4 divide-y divide-[#E5EAF2] border-y border-[#E5EAF2] dark:divide-[#232C3D] dark:border-[#232C3D]">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <Bookmark className="mx-auto h-8 w-8 text-[#94A3B8]" />
              <p className="mt-2 text-sm text-[#64748B] dark:text-[#94A3B8]">
                نشانکی مطابق جستجوی شما پیدا نشد.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 py-3 hover:bg-[#F8FAFD] dark:hover:bg-[#141B27]"
              >
                <button
                  type="button"
                  onClick={() => onOpenUrl(item.url)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-right"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: item.accentColor }}
                  >
                    {item.shortLabel}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-mono" dir="ltr">
                        {item.domain}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.folder}</span>
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenUrl(item.url)}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#0B63CE] dark:hover:bg-[#1E293B] dark:hover:text-[#4C9AFF]"
                    aria-label={`باز کردن ${item.title}`}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBookmark(item.id)}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#3B191C] dark:hover:text-[#F87171]"
                    aria-label={`حذف ${item.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= HISTORY ================= */
interface HistoryPageProps {
  history: HistoryItem[];
  providers: DnsProvider[];
  onOpenUrl: (url: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryPage({
  history,
  providers,
  onOpenUrl,
  onDeleteEntry,
  onClearAll,
}: HistoryPageProps) {
  const [search, setSearch] = useState('');
  const filtered = history.filter((h) => {
    const q = search.trim().toLowerCase();
    return !q || h.title.toLowerCase().includes(q) || h.domain.toLowerCase().includes(q);
  });

  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-8 dark:bg-[#0F1520]">
      <div className="mx-auto max-w-[960px]">
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">تاریخچه مرور</h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">
              صفحات بازدیدشده به همراه سرویس DNS استفاده‌شده برای هر سایت
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="rounded-lg border border-[#FCA5A5] px-3.5 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] whitespace-nowrap dark:border-[#7F1D1D] dark:text-[#F87171] dark:hover:bg-[#35181A]"
            >
              پاک‌سازی کامل تاریخچه
            </button>
          )}
        </header>

        <div className="relative mt-6 max-w-sm">
          <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در تاریخچه..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pl-3 pr-9 text-xs text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
          />
        </div>

        <div className="mt-5 divide-y divide-[#E5EAF2] border-y border-[#E5EAF2] dark:divide-[#232C3D] dark:border-[#232C3D]">
          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
              تاریخچه‌ای ثبت نشده است. با مرور سایت‌ها، فهرست اینجا نمایش داده می‌شود.
            </p>
          ) : (
            filtered.map((item) => {
              const dnsName = providers.find((p) => p.id === item.dnsUsedId)?.nameFa ?? item.dnsUsedId;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3 hover:bg-[#F8FAFD] dark:hover:bg-[#141B27]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenUrl(item.url)}
                    className="min-w-0 flex-1 text-right"
                  >
                    <div className="truncate text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-mono" dir="ltr">
                        {item.domain}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>DNS: {dnsName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatRelativeTimeFa(item.visitedAt)}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(item.id)}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#3B191C] dark:hover:text-[#F87171]"
                    aria-label="حذف از تاریخچه"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= DOWNLOADS ================= */
interface DownloadsPageProps {
  downloads: DownloadItem[];
  onClearAll: () => void;
  onOpenWindowsBuilder: () => void;
}

export function DownloadsPage({
  downloads,
  onClearAll,
  onOpenWindowsBuilder,
}: DownloadsPageProps) {
  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-8 dark:bg-[#0F1520]">
      <div className="mx-auto max-w-[960px]">
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">دانلودها</h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">
              بسته‌های ویندوز، اسکریپت‌های DNS و پشتیبان‌های ذخیره‌شده
            </p>
          </div>
          {downloads.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] whitespace-nowrap dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
            >
              پاک‌سازی فهرست
            </button>
          )}
        </header>

        <div className="mt-6 divide-y divide-[#E5EAF2] border-y border-[#E5EAF2] dark:divide-[#232C3D] dark:border-[#232C3D]">
          {downloads.length === 0 ? (
            <div className="py-12 text-center">
              <Download className="mx-auto h-8 w-8 text-[#94A3B8]" />
              <p className="mt-3 text-sm text-[#475569] dark:text-[#94A3B8]">
                هنوز فایلی دانلود نشده است.
              </p>
              <button
                type="button"
                onClick={onOpenWindowsBuilder}
                className="mt-4 rounded-lg bg-[#0B63CE] px-4 py-2 text-xs font-medium text-white hover:bg-[#0951A8] dark:bg-[#4C9AFF] dark:text-[#0B1220]"
              >
                ساخت و دانلود بسته بومی ویندوز
              </button>
            </div>
          ) : (
            downloads.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <div className="truncate font-mono text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]" dir="ltr">
                    {item.filename}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <span>{item.descriptionFa}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums" dir="ltr">
                      {item.sizeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTimeFa(item.createdAt)}</span>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-medium text-[#059669] dark:text-[#34D399]">
                  تکمیل شده
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= EXTENSIONS ================= */
interface ExtensionsPageProps {
  extensions: BrowserExtension[];
  onToggleExtension: (id: string) => void;
}

export function ExtensionsPage({
  extensions,
  onToggleExtension,
}: ExtensionsPageProps) {
  const activeCount = extensions.filter((e) => e.enabled).length;
  const totalKb = extensions.filter((e) => e.enabled).reduce((acc, e) => acc + e.memoryKb, 0);

  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-8 dark:bg-[#0F1520]">
      <div className="mx-auto max-w-[960px]">
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              افزونه‌های داخلی و سپر سرعت
            </h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">
              ماژول‌های سبک توکار بدون نیاز به نصب افزونه‌های سنگین جانبی
            </p>
          </div>
          <div className="text-xs text-[#475569] tabular-nums dark:text-[#94A3B8]">
            {activeCount} فعال · {(totalKb / 1024).toFixed(2)} MB مصرف حافظه
          </div>
        </header>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {extensions.map((ext) => (
            <div
              key={ext.id}
              className="flex flex-col justify-between rounded-xl border border-[#DCE3EE] bg-white p-5 transition-colors dark:border-[#263042] dark:bg-[#131A26]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {ext.nameFa}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {ext.categoryFa} · <span className="font-mono tabular-nums">{ext.memoryKb} KB</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ext.enabled}
                    onClick={() => onToggleExtension(ext.id)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                      ext.enabled
                        ? 'bg-[#0B63CE] dark:bg-[#4C9AFF]'
                        : 'bg-[#CBD5E1] dark:bg-[#334155]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        ext.enabled ? 'right-0.5' : 'right-[22px]'
                      }`}
                    />
                  </button>
                </div>
                <p className="mt-3 text-xs leading-6 text-[#475569] dark:text-[#CBD5E1]">
                  {ext.descriptionFa}
                </p>
              </div>
              <div className="mt-4 border-t border-[#EEF2F7] pt-3 text-xs dark:border-[#232C3D]">
                <span
                  className={
                    ext.enabled
                      ? 'font-medium text-[#059669] dark:text-[#34D399]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }
                >
                  {ext.enabled ? 'فعال' : 'غیرفعال'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================= SETTINGS ================= */
interface SettingsPageProps {
  settings: BrowserSettings;
  providers: DnsProvider[];
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onResetAll: () => void;
}

export function SettingsPage({
  settings,
  providers,
  onUpdateSettings,
  onResetAll,
}: SettingsPageProps) {
  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-8 dark:bg-[#0F1520]">
      <div className="mx-auto max-w-[820px]">
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">تنظیمات مرورگر</h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">
              شخصی‌سازی ظاهر، سرعت، موتور جستجو و رفتار هوشمند DNS
            </p>
          </div>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] whitespace-nowrap dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            بازنشانی تنظیمات
          </button>
        </header>

        <div className="divide-y divide-[#E5EAF2] dark:divide-[#232C3D]">
          {/* Theme */}
          <div className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">پوسته ظاهری</h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                حالت روشن، تاریک یا هماهنگ با تنظیمات ویندوز
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#EEF2F8] p-1 dark:bg-[#172030]">
              {(
                [
                  { id: 'light', label: 'روشن' },
                  { id: 'dark', label: 'تاریک' },
                  { id: 'system', label: 'سیستم' },
                ] as Array<{ id: ThemePreference; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: opt.id })}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    settings.theme === opt.id
                      ? 'bg-white text-[#0F172A] shadow-sm dark:bg-[#263248] dark:text-white'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search Engine */}
          <div className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">موتور جستجو</h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                موتور پیش‌فرض نوار آدرس و صفحه جدید
              </p>
            </div>
            <select
              value={settings.searchEngine}
              onChange={(e) => onUpdateSettings({ searchEngine: e.target.value as SearchEngineId })}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
            >
              {Object.values(SEARCH_ENGINES).map((eng) => (
                <option key={eng.id} value={eng.id}>
                  {eng.nameFa}
                </option>
              ))}
            </select>
          </div>

          {/* Default DNS */}
          <div className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                DNS پیش‌فرض بین‌المللی
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                برای سایت‌هایی که قانون اختصاصی یا برچسب ایرانی ندارند
              </p>
            </div>
            <select
              value={settings.defaultGlobalDnsId}
              onChange={(e) => onUpdateSettings({ defaultGlobalDnsId: e.target.value })}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameFa}
                </option>
              ))}
            </select>
          </div>

          {/* Zoom */}
          <div className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                بزرگ‌نمایی صفحات
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                اندازه پیش‌فرض نمایش محتوا در تمام تب‌ها
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ zoomPercent: Math.max(80, settings.zoomPercent - 10) })
                }
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-sm font-semibold dark:border-[#334155]"
              >
                -
              </button>
              <span className="w-12 text-center font-mono text-xs tabular-nums" dir="ltr">
                {settings.zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ zoomPercent: Math.min(130, settings.zoomPercent + 10) })
                }
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-sm font-semibold dark:border-[#334155]"
              >
                +
              </button>
            </div>
          </div>

          {/* Toggles */}
          {[
            {
              key: 'showBookmarksBar' as const,
              title: 'نمایش نوار نشانک‌ها',
              desc: 'نمایش میانبرهای سریع ایرانی زیر نوار آدرس',
            },
            {
              key: 'autoSmartDns' as const,
              title: 'انتخاب خودکار بهترین DNS',
              desc: 'تشخیص سایت‌های بانکی و داخلی و تغییر هوشمند DNS داخل مرورگر',
            },
            {
              key: 'liteMode' as const,
              title: 'حالت فوق‌سبک (کاهش مصرف رم)',
              desc: 'فشرده‌سازی عملکرد رابط و خواب سریع‌تر تب‌های غیرفعال',
            },
            {
              key: 'forceVazirmatn' as const,
              title: 'فونت وزیرمتن در حالت مطالعه',
              desc: 'بهبود خوانایی متون فارسی با تایپوگرافی استاندارد',
            },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 py-5"
            >
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {item.title}
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings[item.key]}
                onClick={() => onUpdateSettings({ [item.key]: !settings[item.key] })}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  settings[item.key]
                    ? 'bg-[#0B63CE] dark:bg-[#4C9AFF]'
                    : 'bg-[#CBD5E1] dark:bg-[#334155]'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    settings[item.key] ? 'right-0.5' : 'right-[22px]'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
