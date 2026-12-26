import { useEffect, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Gauge,
  Globe,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { isSafeHttpUrl } from '../data/defaults';
import type {
  DnsProvider,
  DomainBenchmarkResult,
} from '../types/browser';

interface SiteViewportProps {
  url: string;
  domain: string;
  viewMode: 'iframe' | 'diagnostic' | 'reader';
  activeProvider: DnsProvider;
  activeReasonFa: string;
  forceVazirmatn: boolean;
  onChangeViewMode: (mode: 'iframe' | 'diagnostic' | 'reader') => void;
  onOpenDnsPopover: () => void;
  onOpenDnsCenter: () => void;
  onApplyRecommendedDns: (domain: string, providerId: string) => void;
  onOpenWindowsBuilder: () => void;
}

export function SiteViewport({
  url,
  domain,
  viewMode,
  activeProvider,
  activeReasonFa,
  forceVazirmatn,
  onChangeViewMode,
  onOpenDnsPopover,
  onOpenDnsCenter,
  onApplyRecommendedDns,
  onOpenWindowsBuilder,
}: SiteViewportProps) {
  const [benchmark, setBenchmark] = useState<DomainBenchmarkResult | null>(null);
  const [loadingBench, setLoadingBench] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const safeUrl = isSafeHttpUrl(url) ? url : '';

  async function loadBenchmark(fresh = false) {
    if (!domain) return;
    setLoadingBench(true);
    try {
      const res = await fetch(
        `/api/dns/benchmark?domain=${encodeURIComponent(domain)}${fresh ? '&fresh=1' : ''}`,
      );
      if (res.ok) {
        const data = (await res.json()) as DomainBenchmarkResult;
        setBenchmark(data);
      }
    } catch {
      // keep silent; UI offers manual retry
    } finally {
      setLoadingBench(false);
    }
  }

  useEffect(() => {
    setIframeLoaded(false);
    if (domain) {
      void loadBenchmark(false);
    }
  }, [domain, url]);

  if (!safeUrl) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          آدرس واردشده معتبر نیست. تنها آدرس‌های http و https پشتیبانی می‌شوند.
        </p>
      </div>
    );
  }

  const maxLatency = Math.max(
    100,
    ...(benchmark?.results
      .filter((r) => r.status === 'ok' && r.latencyMs !== null)
      .map((r) => r.latencyMs as number) ?? [100]),
  );

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F1520]">
      {/* Compact Per-Site Smart DNS Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF2] bg-[#F8FAFD] px-4 py-2 text-xs dark:border-[#232C3D] dark:bg-[#131A26]">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[#475569] dark:text-[#94A3B8]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0B63CE] dark:text-[#4C9AFF]" />
          <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
            {activeProvider.nameFa}
          </span>
          <span className="font-mono text-[11px] tabular-nums" dir="ltr">
            {activeProvider.primary}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{activeReasonFa}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 rounded-lg bg-[#E9EEF6] p-0.5 dark:bg-[#1E2738]">
            <button
              type="button"
              onClick={() => onChangeViewMode('iframe')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                viewMode === 'iframe'
                  ? 'bg-white text-[#0F172A] shadow-sm dark:bg-[#2B374E] dark:text-white'
                  : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
            >
              <Globe className="h-3 w-3" />
              وب‌سایت
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('diagnostic')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                viewMode === 'diagnostic'
                  ? 'bg-white text-[#0F172A] shadow-sm dark:bg-[#2B374E] dark:text-white'
                  : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
            >
              <Gauge className="h-3 w-3" />
              تحلیل DNS
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('reader')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                viewMode === 'reader'
                  ? 'bg-white text-[#0F172A] shadow-sm dark:bg-[#2B374E] dark:text-white'
                  : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
            >
              <BookOpen className="h-3 w-3" />
              حالت مطالعه
            </button>
          </div>

          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-[#0B63CE] px-2.5 py-1.5 text-[11px] font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0951A8] dark:bg-[#4C9AFF] dark:text-[#0B1220]"
          >
            <ExternalLink className="h-3 w-3" />
            باز کردن مستقیم
          </a>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'iframe' && (
        <div className="relative flex flex-1 flex-col overflow-hidden">
          <iframe
            key={safeUrl}
            src={safeUrl}
            title={domain || 'نمایش وب‌سایت'}
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            onLoad={() => setIframeLoaded(true)}
            className="h-full w-full flex-1 border-0 bg-white"
          />

          {/* Quiet helpful overlay strip because major Iranian sites block iframe embedding */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5EAF2] bg-[#F4F7FC] px-4 py-2.5 text-xs text-[#334155] dark:border-[#232C3D] dark:bg-[#131A26] dark:text-[#CBD5E1]">
            <p>
              {iframeLoaded
                ? 'برخی سایت‌های بانکی و پرمخاطب ایرانی (مانند دیجی‌کالا و دیوار) نمایش داخل قاب وب را محدود می‌کنند.'
                : 'در حال تلاش برای بارگذاری صفحه... اگر صفحه سفید ماند، از دکمه «باز کردن مستقیم» یا نسخه بومی ویندوز استفاده کنید.'}
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onChangeViewMode('diagnostic')}
                className="font-medium text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#4C9AFF]"
              >
                مشاهده تحلیل DNS این سایت
              </button>
              <button
                type="button"
                onClick={onOpenWindowsBuilder}
                className="font-medium text-[#0F172A] hover:underline whitespace-nowrap dark:text-[#F1F5F9]"
              >
                اجرا در نسخه بومی ویندوز
              </button>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'diagnostic' && (
        <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8">
          <div className="mx-auto max-w-[900px]">
            <div className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
              <div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  تحلیل زنده DNS و مسیریابی هوشمند
                </p>
                <h2 className="mt-1 font-mono text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]" dir="ltr">
                  {domain}
                </h2>
                {benchmark && (
                  <p className="mt-2 max-w-[60ch] text-sm leading-6 text-[#475569] dark:text-[#94A3B8]">
                    {benchmark.recommendationReasonFa}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void loadBenchmark(true)}
                  disabled={loadingBench}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60 whitespace-nowrap dark:border-[#334155] dark:bg-[#161D29] dark:text-[#F1F5F9] dark:hover:bg-[#1E2738]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingBench ? 'animate-spin' : ''}`} />
                  بنچمارک مجدد
                </button>
                <button
                  type="button"
                  onClick={onOpenDnsPopover}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B63CE] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0951A8] whitespace-nowrap dark:bg-[#4C9AFF] dark:text-[#0B1220]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  تغییر DNS سایت
                </button>
              </div>
            </div>

            {benchmark && (
              <div className="mt-6 grid grid-cols-1 gap-4 border-b border-[#E5EAF2] pb-6 sm:grid-cols-3 dark:border-[#232C3D]">
                <div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">دسته‌بندی سایت</p>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {benchmark.siteClassLabelFa}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">بهترین DNS پیشنهادی</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#0B63CE] dark:text-[#4C9AFF]">
                      {benchmark.results.find((r) => r.providerId === benchmark.recommendedProviderId)?.nameFa ??
                        activeProvider.nameFa}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyRecommendedDns(domain, benchmark.recommendedProviderId)
                      }
                      className="text-xs font-medium text-[#059669] hover:underline dark:text-[#34D399]"
                    >
                      اعمال دائمی
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    سریع‌ترین پاسخ در این محیط
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]" dir="ltr">
                    {(() => {
                      const fast = benchmark.results.find(
                        (r) => r.providerId === benchmark.fastestReachableId,
                      );
                      return fast && fast.latencyMs !== null
                        ? `${fast.nameEn} · ${fast.latencyMs}ms`
                        : '—';
                    })()}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  مقایسه واقعی زمان پاسخ DNSها
                </h3>
                <button
                  type="button"
                  onClick={onOpenDnsCenter}
                  className="text-xs font-medium text-[#0B63CE] hover:underline dark:text-[#4C9AFF]"
                >
                  باز کردن مرکز کامل DNS
                </button>
              </div>

              <div className="divide-y divide-[#E5EAF2] border-y border-[#E5EAF2] dark:divide-[#232C3D] dark:border-[#232C3D]">
                {loadingBench && !benchmark && (
                  <p className="py-8 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                    در حال ارسال درخواست زنده به سرورهای DNS...
                  </p>
                )}

                {benchmark?.results.map((entry) => {
                  const pct =
                    entry.status === 'ok' && entry.latencyMs !== null
                      ? Math.max(8, Math.round((entry.latencyMs / maxLatency) * 100))
                      : 0;
                  const isWinner = entry.providerId === benchmark.recommendedProviderId;

                  return (
                    <div
                      key={entry.providerId}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-[200px]">
                        <div className="flex items-center gap-2 text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                          <span>{entry.nameFa}</span>
                          {isWinner && (
                            <span className="text-xs text-[#059669] dark:text-[#34D399]">
                              · پیشنهادی
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                          <span className="font-mono tabular-nums" dir="ltr">
                            {entry.primary}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.protocol}</span>
                          {entry.addresses[0] && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums" dir="ltr">
                                IP: {entry.addresses[0]}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-1 items-center gap-3 sm:max-w-[340px]">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E9EEF6] dark:bg-[#1E2738]">
                          {entry.status === 'ok' && (
                            <div
                              className={`h-full rounded-full ${
                                isWinner
                                  ? 'bg-[#059669] dark:bg-[#34D399]'
                                  : 'bg-[#0B63CE] dark:bg-[#4C9AFF]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          )}
                        </div>
                        <span
                          className={`w-[74px] text-left font-mono text-xs font-medium tabular-nums ${
                            entry.status === 'ok'
                              ? 'text-[#0F172A] dark:text-[#F1F5F9]'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                          dir="ltr"
                        >
                          {entry.status === 'ok' && entry.latencyMs !== null
                            ? `${entry.latencyMs} ms`
                            : 'داخلی / timeout'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {benchmark?.environmentNoteFa && (
                <p className="mt-4 text-xs leading-5 text-[#64748B] dark:text-[#94A3B8]">
                  {benchmark.environmentNoteFa}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'reader' && (
        <div className="flex-1 overflow-y-auto px-6 py-10">
          <article
            className={`mx-auto max-w-[68ch] ${
              forceVazirmatn ? 'font-sans' : 'font-serif'
            }`}
          >
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              حالت مطالعه سبک سپهر · بهینه‌شده برای خوانایی فارسی
            </p>
            <h2 className="mt-2 text-2xl font-bold leading-snug text-[#0F172A] dark:text-[#F8FAFC]">
              خلاصه دسترسی به {domain}
            </h2>
            <p className="mt-5 text-[15px] leading-8 text-[#334155] dark:text-[#CBD5E1]">
              در حالت مطالعه سپهر، عناصر سنگین و تبلیغات جانبی کنار گذاشته می‌شوند تا
              صفحات فارسی با فونت استاندارد وزیرمتن و کمترین مصرف حافظه نمایش داده شوند.
            </p>
            <p className="mt-4 text-[15px] leading-8 text-[#334155] dark:text-[#CBD5E1]">
              هم‌اکنون برای دامنه <span className="font-mono font-medium">{domain}</span>،
              سرویس‌دهنده <strong>{activeProvider.nameFa}</strong> با نشانی{' '}
              <span className="font-mono tabular-nums" dir="ltr">
                {activeProvider.primary}
              </span>{' '}
              انتخاب شده است ({activeReasonFa}).
            </p>
            {benchmark?.results.some((r) => r.addresses.length > 0) && (
              <div className="mt-6 border-t border-[#E5EAF2] pt-5 dark:border-[#232C3D]">
                <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  نشانی‌های IP شناسایی‌شده
                </h3>
                <ul className="mt-2 space-y-1 font-mono text-sm text-[#475569] tabular-nums dark:text-[#CBD5E1]" dir="ltr">
                  {Array.from(
                    new Set(benchmark.results.flatMap((r) => r.addresses)),
                  ).map((ip) => (
                    <li key={ip}>{ip}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#E5EAF2] pt-6 dark:border-[#232C3D]">
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#0951A8] dark:bg-[#4C9AFF] dark:text-[#0B1220]"
              >
                <ExternalLink className="h-4 w-4" />
                مشاهده متن کامل در پنجره مستقل
              </a>
              <button
                type="button"
                onClick={() => onChangeViewMode('iframe')}
                className="rounded-lg border border-[#CBD5E1] px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#1E2738]"
              >
                بازگشت به نمای وب‌سایت
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
