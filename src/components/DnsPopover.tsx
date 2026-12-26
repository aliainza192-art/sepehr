import { useEffect, useState } from 'react';
import {
  Check,
  Gauge,
  Globe,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  DnsProvider,
  DomainBenchmarkResult,
} from '../types/browser';

interface DnsPopoverProps {
  domain: string;
  activeProvider: DnsProvider;
  activeReasonFa: string;
  hasTabOverride: boolean;
  providers: DnsProvider[];
  autoSmartDns: boolean;
  onSelectForTab: (providerId: string | null) => void;
  onSaveDomainRule: (domain: string, providerId: string) => void;
  onToggleAutoSmart: (value: boolean) => void;
  onOpenDnsCenter: () => void;
  onClose: () => void;
}

export function DnsPopover({
  domain,
  activeProvider,
  activeReasonFa,
  hasTabOverride,
  providers,
  autoSmartDns,
  onSelectForTab,
  onSaveDomainRule,
  onToggleAutoSmart,
  onOpenDnsCenter,
  onClose,
}: DnsPopoverProps) {
  const [testing, setTesting] = useState(false);
  const [benchmark, setBenchmark] = useState<DomainBenchmarkResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const targetDomain = domain || 'digikala.com';

  async function runQuickTest(fresh = false) {
    setTesting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/dns/benchmark?domain=${encodeURIComponent(targetDomain)}${fresh ? '&fresh=1' : ''}`,
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'خطا در اجرای تست DNS');
      } else {
        setBenchmark(data as DomainBenchmarkResult);
      }
    } catch {
      setError('ارتباط با سرویس تست DNS برقرار نشد.');
    } finally {
      setTesting(false);
    }
  }

  useEffect(() => {
    void runQuickTest(false);
  }, [targetDomain]);

  function handleSaveRule(providerId: string, nameFa: string) {
    if (!domain) return;
    onSaveDomainRule(domain, providerId);
    onSelectForTab(null);
    setSavedNotice(`DNS دائمی ${domain} روی ${nameFa} ذخیره شد.`);
    setTimeout(() => setSavedNotice(null), 2600);
  }

  const reachableMap = new Map(
    (benchmark?.results ?? []).map((r) => [r.providerId, r]),
  );

  return (
    <div
      className="fixed inset-x-3 top-[104px] z-50 mx-auto w-auto max-w-[390px] rounded-xl border border-[#D8E0EB] bg-white p-4 shadow-xl dark:border-[#2A3446] dark:bg-[#161D29] sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 sm:w-[390px]"
      role="dialog"
      aria-label="تنظیمات DNS سایت فعلی"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#E5EAF2] pb-3 dark:border-[#263042]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0B63CE] dark:text-[#4C9AFF]" />
            <h3 className="truncate text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              DNS هوشمند برای این سایت
            </h3>
          </div>
          <p className="mt-1 truncate font-mono text-xs text-[#475569] dark:text-[#94A3B8]" dir="ltr">
            {domain || 'sepehr:// (پیش‌فرض مرورگر)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:hover:bg-[#222C3E] dark:hover:text-[#F8FAFC]"
          aria-label="بستن پنجره DNS"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 rounded-lg bg-[#F4F7FC] p-3 dark:bg-[#101622]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#475569] dark:text-[#94A3B8]">DNS فعال فعلی</span>
          <span className="font-mono text-xs font-medium text-[#0B63CE] tabular-nums dark:text-[#4C9AFF]" dir="ltr">
            {activeProvider.primary}
          </span>
        </div>
        <p className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
          {activeProvider.nameFa}
        </p>
        <p className="mt-0.5 text-xs leading-5 text-[#475569] dark:text-[#94A3B8]">
          {activeReasonFa}
        </p>
        {hasTabOverride && (
          <button
            type="button"
            onClick={() => onSelectForTab(null)}
            className="mt-2 text-xs font-medium text-[#0B63CE] hover:underline dark:text-[#4C9AFF]"
          >
            بازگشت به حالت خودکار برای این تب
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-[#334155] dark:text-[#CBD5E1]">
          <input
            type="checkbox"
            checked={autoSmartDns}
            onChange={(e) => onToggleAutoSmart(e.target.checked)}
            className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0B63CE]"
          />
          انتخاب خودکار بهترین DNS برای سایت‌های ایرانی
        </label>
        <button
          type="button"
          onClick={() => void runQuickTest(true)}
          disabled={testing}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0B63CE] transition-colors hover:bg-[#EFF6FF] disabled:opacity-60 dark:text-[#4C9AFF] dark:hover:bg-[#1E293B]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
          تست سرعت
        </button>
      </div>

      {savedNotice && (
        <p className="mt-2 text-xs font-medium text-[#059669] dark:text-[#34D399]">
          {savedNotice}
        </p>
      )}

      {error && (
        <p className="mt-2 text-xs text-[#DC2626] dark:text-[#F87171]">{error}</p>
      )}

      <div className="mt-3 max-h-[220px] space-y-1 overflow-y-auto pl-1">
        {providers.map((provider) => {
          const isSelected = provider.id === activeProvider.id;
          const isRecommended = benchmark?.recommendedProviderId === provider.id;
          const result = reachableMap.get(provider.id);

          return (
            <div
              key={provider.id}
              className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                isSelected
                  ? 'bg-[#EFF6FF] dark:bg-[#1A2840]'
                  : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1E2736]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectForTab(provider.id)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-right"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    isSelected
                      ? 'border-[#0B63CE] bg-[#0B63CE] text-white dark:border-[#4C9AFF] dark:bg-[#4C9AFF] dark:text-[#0B1220]'
                      : 'border-[#CBD5E1] text-transparent dark:border-[#334155]'
                  }`}
                >
                  <Check className="h-3 w-3" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    <span className="truncate">{provider.nameFa}</span>
                    {isRecommended && (
                      <span className="shrink-0 text-[11px] font-medium text-[#059669] dark:text-[#34D399]">
                        · پیشنهادی
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    <span className="font-mono tabular-nums" dir="ltr">
                      {provider.primary}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{provider.region === 'iran' ? 'ایران' : 'جهانی'}</span>
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                {testing ? (
                  <span className="font-mono text-[11px] text-[#94A3B8]">...</span>
                ) : result?.status === 'ok' && result.latencyMs !== null ? (
                  <span className="font-mono text-xs font-medium text-[#059669] tabular-nums dark:text-[#34D399]" dir="ltr">
                    {result.latencyMs}ms
                  </span>
                ) : (
                  <span className="text-[11px] text-[#94A3B8]">
                    {provider.region === 'iran' ? 'داخلی' : '—'}
                  </span>
                )}

                {domain && (
                  <button
                    type="button"
                    onClick={() => handleSaveRule(provider.id, provider.nameFa)}
                    className="rounded px-1.5 py-1 text-[11px] font-medium text-[#475569] transition-colors hover:bg-[#E2E8F0] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155] dark:hover:text-white"
                    title={`ذخیره دائمی برای ${domain}`}
                  >
                    ذخیره
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {benchmark && (
        <div className="mt-3 flex items-center gap-1.5 border-t border-[#E5EAF2] pt-2.5 text-[11px] leading-4 text-[#64748B] dark:border-[#263042] dark:text-[#94A3B8]">
          <Gauge className="h-3.5 w-3.5 shrink-0" />
          <span>{benchmark.siteClassLabelFa}</span>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5EAF2] pt-3 dark:border-[#263042]">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenDnsCenter();
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B63CE] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0951A8] dark:bg-[#4C9AFF] dark:text-[#0B1220] dark:hover:bg-[#6EADFF]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          مدیریت کامل قوانین و بنچمارک DNS
        </button>
      </div>
      <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
        <Globe className="h-3 w-3 shrink-0" />
        <span>تغییر DNS فقط داخل سپهر اعمال می‌شود و به ویندوز دست نمی‌زند.</span>
      </div>
    </div>
  );
}
