import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  Download,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  DNS_PROFILE_MODES,
  extractDomain,
  getDomainAccentColor,
} from '../data/defaults';
import type {
  DnsProfileMode,
  DnsProvider,
  ShortcutItem,
} from '../types/browser';

const LIGHT_WALLPAPER = '/src/assets/images/sepehr_wallpaper_light_1798271016894.jpg';
const DARK_WALLPAPER = '/src/assets/images/sepehr_wallpaper_dark_1798271016912.jpg';

interface NewTabPageProps {
  isDark: boolean;
  shortcuts: ShortcutItem[];
  dnsProfileMode: DnsProfileMode;
  activeDefaultProvider: DnsProvider;
  searchEngineNameFa: string;
  liteMode: boolean;
  blockedCount: number;
  tabCount: number;
  onNavigate: (input: string) => void;
  onChangeDnsProfile: (mode: DnsProfileMode) => void;
  onAddShortcut: (shortcut: ShortcutItem) => void;
  onRemoveShortcut: (id: string) => void;
  onOpenInternal: (page: 'dns' | 'windows' | 'extensions' | 'settings') => void;
}

export function NewTabPage({
  isDark,
  shortcuts,
  dnsProfileMode,
  activeDefaultProvider,
  searchEngineNameFa,
  liteMode,
  blockedCount,
  tabCount,
  onNavigate,
  onChangeDnsProfile,
  onAddShortcut,
  onRemoveShortcut,
  onOpenInternal,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const [addingShortcut, setAddingShortcut] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const wallpaperSrc = isDark ? DARK_WALLPAPER : LIGHT_WALLPAPER;

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    onNavigate(query.trim());
  }

  function handleCreateShortcut(e: FormEvent) {
    e.preventDefault();
    const rawUrl = newUrl.trim();
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const domain = extractDomain(normalizedUrl);
    if (!domain || !domain.includes('.')) {
      setShortcutError('آدرس سایت معتبر وارد کنید. مثال: aparat.com');
      return;
    }
    const title = newTitle.trim() || domain;
    const shortLabel = title.replace(/\s+/g, '').slice(0, 2);
    onAddShortcut({
      id: `sc-${Date.now()}`,
      title,
      url: normalizedUrl,
      domain,
      shortLabel,
      accentColor: getDomainAccentColor(domain),
      hintFa: domain.endsWith('.ir') ? 'DNS داخلی ایران' : 'انتخاب خودکار DNS',
    });
    setNewTitle('');
    setNewUrl('');
    setShortcutError(null);
    setAddingShortcut(false);
  }

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden">
      {/* Subtle Architectural Wallpaper Backdrop */}
      {!imgFailed ? (
        <img
          src={wallpaperSrc}
          alt="پس‌زمینه مینیمال مرورگر سپهر"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#E7EEF8] via-[#F4F7FC] to-[#DCE6F5] dark:from-[#0C121D] dark:via-[#111927] dark:to-[#0A1019]"
        />
      )}

      {/* Contrast Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/70 via-white/55 to-white/85 dark:from-[#0D1320]/70 dark:via-[#0D1320]/55 dark:to-[#0D1320]/90"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1040px] flex-1 flex-col justify-center px-5 py-10 sm:px-8">
        {/* Hero Brand & Search */}
        <div className="mx-auto w-full max-w-[680px] text-center">
          <h1
            className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl dark:text-[#F8FAFC]"
            style={{ textWrap: 'balance' }}
          >
            مرورگر سپهر
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-[#334155] sm:text-[15px] dark:text-[#CBD5E1]">
            سریع، سبک و بهینه‌شده برای وب ایران با تعویض هوشمند DNS داخل مرورگر
          </p>

          <form onSubmit={handleSearchSubmit} className="mt-7">
            <div className="flex items-center gap-2 rounded-2xl border border-[#CBD5E1]/90 bg-white/95 p-2 shadow-lg shadow-slate-900/5 backdrop-blur-md transition-colors focus-within:border-[#0B63CE] dark:border-[#2E3A4F] dark:bg-[#141B27]/95 dark:shadow-black/30 dark:focus-within:border-[#4C9AFF]">
              <Search className="mr-2 h-5 w-5 shrink-0 text-[#64748B] dark:text-[#94A3B8]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`جستجو در ${searchEngineNameFa} یا ورود آدرس سایت ایرانی...`}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8]"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0951A8] whitespace-nowrap dark:bg-[#4C9AFF] dark:text-[#0B1220] dark:hover:bg-[#6EADFF]"
              >
                باز کن
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </form>

          {/* DNS Mode Segmented Control */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-white/75 p-1.5 backdrop-blur-sm dark:bg-[#141B27]/80">
            {DNS_PROFILE_MODES.map((mode) => {
              const active = dnsProfileMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeDnsProfile(mode.id)}
                  title={mode.descFa}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0B63CE] text-white shadow-sm dark:bg-[#4C9AFF] dark:text-[#0B1220]'
                      : 'text-[#334155] hover:bg-white hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#222C3E] dark:hover:text-white'
                  }`}
                >
                  {mode.labelFa}
                </button>
              );
            })}
          </div>
        </div>

        {/* Iranian Speed Dial Grid */}
        <section className="mx-auto mt-10 w-full max-w-[820px]" aria-label="میانبرهای سریع سایت‌های ایرانی">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              دسترسی سریع سایت‌های پرکاربرد
            </h2>
            <button
              type="button"
              onClick={() => setAddingShortcut((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#4C9AFF]"
            >
              <Plus className="h-3.5 w-3.5" />
              افزودن میانبر
            </button>
          </div>

          {addingShortcut && (
            <form
              onSubmit={handleCreateShortcut}
              className="mb-4 flex flex-col gap-2.5 rounded-xl border border-[#D8E0EB] bg-white/95 p-3.5 backdrop-blur-md sm:flex-row sm:items-end dark:border-[#2A3446] dark:bg-[#161D29]/95"
            >
              <div className="flex-1">
                <label className="mb-1 block text-xs text-[#475569] dark:text-[#94A3B8]">
                  نام سایت
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="مثلاً: دیجیاتو"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs text-[#475569] dark:text-[#94A3B8]">
                  آدرس اینترنتی
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="digiato.com"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B63CE] px-4 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-[#0951A8] dark:bg-[#4C9AFF] dark:text-[#0B1220]"
                >
                  افزودن
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingShortcut(false);
                    setShortcutError(null);
                  }}
                  className="rounded-lg px-3 py-2 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#222C3E]"
                >
                  انصراف
                </button>
              </div>
              {shortcutError && (
                <p className="text-xs text-[#DC2626] sm:basis-full dark:text-[#F87171]">
                  {shortcutError}
                </p>
              )}
            </form>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {shortcuts.map((item) => (
              <div
                key={item.id}
                className="group relative flex flex-col items-center rounded-xl border border-[#DCE3EE]/90 bg-white/88 p-4 text-center backdrop-blur-md transition-all duration-150 hover:border-[#0B63CE]/50 hover:bg-white hover:shadow-md dark:border-[#263144] dark:bg-[#151C28]/85 dark:hover:border-[#4C9AFF]/50 dark:hover:bg-[#192231]"
              >
                <button
                  type="button"
                  onClick={() => onRemoveShortcut(item.id)}
                  className="absolute left-2 top-2 rounded-md p-1 text-[#94A3B8] opacity-0 transition-opacity hover:bg-[#FEE2E2] hover:text-[#DC2626] group-hover:opacity-100 focus-visible:opacity-100 dark:hover:bg-[#3B191C] dark:hover:text-[#F87171]"
                  aria-label={`حذف میانبر ${item.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate(item.url)}
                  className="flex w-full flex-col items-center"
                >
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
                    style={{ backgroundColor: item.accentColor }}
                  >
                    {item.shortLabel}
                  </span>
                  <span className="mt-2.5 w-full truncate text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {item.title}
                  </span>
                  <span className="mt-0.5 w-full truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {item.hintFa}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Quiet Summary Row (Unboxed Typographic Metrics + Direct Actions) */}
        <div className="mx-auto mt-10 flex w-full max-w-[820px] flex-col items-start justify-between gap-4 border-t border-[#CBD5E1]/70 pt-5 sm:flex-row sm:items-center dark:border-[#2A3446]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0B63CE] dark:text-[#4C9AFF]" />
              <span>DNS پیش‌فرض:</span>
              <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                {activeDefaultProvider.nameFa}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              حالت سبک: {liteMode ? 'فعال' : 'عادی'} ({tabCount} تب)
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              تبلیغ مسدودشده: {blockedCount}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenInternal('dns')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#4C9AFF]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              مرکز DNS
            </button>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
              /
            </span>
            <button
              type="button"
              onClick={() => onOpenInternal('windows')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] hover:text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#E2E8F0] dark:hover:text-[#4C9AFF]"
            >
              <Download className="h-3.5 w-3.5" />
              دانلود نسخه ویندوز
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
