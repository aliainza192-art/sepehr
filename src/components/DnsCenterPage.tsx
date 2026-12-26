import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Check,
  Download,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { triggerTextDownload } from '../lib/windowsBuilder';
import type {
  DnsProvider,
  DomainBenchmarkResult,
  DomainDnsRule,
} from '../types/browser';

interface DnsCenterPageProps {
  providers: DnsProvider[];
  rules: DomainDnsRule[];
  autoSmartDns: boolean;
  defaultGlobalDnsId: string;
  onToggleAutoSmart: (value: boolean) => void;
  onChangeDefaultDns: (providerId: string) => void;
  onAddOrUpdateRule: (domain: string, providerId: string, categoryFa?: string, noteFa?: string) => void;
  onDeleteRule: (ruleId: string) => void;
  onAddCustomProvider: (provider: DnsProvider) => void;
  onRemoveCustomProvider: (providerId: string) => void;
  onLogDownload: (filename: string, descriptionFa: string, sizeLabel: string) => void;
}

const SAMPLE_DOMAINS = [
  { domain: 'adliran.ir', label: 'عدل ایران' },
  { domain: 'tamin.ir', label: 'تأمین اجتماعی' },
  { domain: 'my.gov.ir', label: 'دولت من' },
  { domain: 'tax.gov.ir', label: 'امور مالیاتی' },
  { domain: 'shaparak.ir', label: 'شاپرک' },
  { domain: 'digikala.com', label: 'دیجی‌کالا' },
  { domain: 'aparat.com', label: 'آپارات' },
  { domain: 'github.com', label: 'گیت‌هاب' },
];

export function DnsCenterPage({
  providers,
  rules,
  autoSmartDns,
  defaultGlobalDnsId,
  onToggleAutoSmart,
  onChangeDefaultDns,
  onAddOrUpdateRule,
  onDeleteRule,
  onAddCustomProvider,
  onRemoveCustomProvider,
  onLogDownload,
}: DnsCenterPageProps) {
  const [testDomain, setTestDomain] = useState('digikala.com');
  const [benchmark, setBenchmark] = useState<DomainBenchmarkResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  const [ruleDomain, setRuleDomain] = useState('');
  const [ruleProviderId, setRuleProviderId] = useState(providers[0]?.id ?? 'shatel');
  const [ruleNote, setRuleNote] = useState('');

  const [customName, setCustomName] = useState('');
  const [customPrimary, setCustomPrimary] = useState('');
  const [customSecondary, setCustomSecondary] = useState('');
  const [customDoh, setCustomDoh] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'benchmark' | 'rules' | 'servers'>('benchmark');

  async function runBenchmark(domainToTest: string, fresh = false) {
    setLoading(true);
    setError(null);
    setTestDomain(domainToTest);
    try {
      const res = await fetch(
        `/api/dns/benchmark?domain=${encodeURIComponent(domainToTest)}${fresh ? '&fresh=1' : ''}`,
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'خطا در اجرای بنچمارک DNS');
      } else {
        setBenchmark(data as DomainBenchmarkResult);
      }
    } catch {
      setError('ارتباط با سرویس اندازه‌گیری DNS برقرار نشد.');
    } finally {
      setLoading(false);
    }
  }

  function handleBenchmarkSubmit(e: FormEvent) {
    e.preventDefault();
    if (!testDomain.trim()) return;
    void runBenchmark(testDomain.trim(), true);
  }

  async function handleClearCache() {
    try {
      const res = await fetch('/api/dns/cache/clear', { method: 'POST' });
      const data = (await res.json()) as { cleared?: number };
      setCacheNotice(`کش DNS پاک‌سازی شد (${data.cleared ?? 0} رکورد).`);
      setTimeout(() => setCacheNotice(null), 2600);
    } catch {
      setCacheNotice('پاک‌سازی کش ناموفق بود.');
    }
  }

  function handleAddRule(e: FormEvent) {
    e.preventDefault();
    const cleaned = ruleDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0];
    if (!cleaned || !cleaned.includes('.')) return;
    onAddOrUpdateRule(cleaned, ruleProviderId, 'قانون کاربری', ruleNote.trim() || `مسیر‌دهی دستی برای ${cleaned}`);
    setRuleDomain('');
    setRuleNote('');
  }

  function handleExportRules() {
    const content = JSON.stringify({ exportedAt: new Date().toISOString(), rules }, null, 2);
    triggerTextDownload('sepehr-dns-rules.json', content, 'application/json;charset=utf-8');
    onLogDownload(
      'sepehr-dns-rules.json',
      'خروجی قوانین اختصاصی DNS مرورگر سپهر',
      `${(content.length / 1024).toFixed(1)} KB`,
    );
  }

  function handleAddCustom(e: FormEvent) {
    e.preventDefault();
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!customName.trim() || !ipRegex.test(customPrimary.trim())) {
      setCustomError('نام و IP اولیه معتبر (مثلاً 178.22.122.100) الزامی است.');
      return;
    }
    const id = `custom-${Date.now()}`;
    onAddCustomProvider({
      id,
      nameFa: customName.trim(),
      nameEn: customName.trim(),
      primary: customPrimary.trim(),
      secondary: ipRegex.test(customSecondary.trim()) ? customSecondary.trim() : customPrimary.trim(),
      dohUrl: customDoh.trim().startsWith('https://') ? customDoh.trim() : undefined,
      region: 'global',
      category: 'speed',
      bestFor: 'سرور DNS سفارشی تعریف‌شده توسط کاربر',
      noteFa: 'قابل انتخاب در تمام تب‌ها و قوانین دامنه (بنچمارک ابری برای IPهای عمومی معتبر است).',
      isCustom: true,
    });
    setCustomName('');
    setCustomPrimary('');
    setCustomSecondary('');
    setCustomDoh('');
    setCustomError(null);
  }

  const maxLatency = Math.max(
    100,
    ...(benchmark?.results
      .filter((r) => r.status === 'ok' && r.latencyMs !== null)
      .map((r) => r.latencyMs as number) ?? [100]),
  );

  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-8 dark:bg-[#0F1520]">
      <div className="mx-auto max-w-[1040px]">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-[#E5EAF2] pb-6 sm:flex-row sm:items-end dark:border-[#232C3D]">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              مرکز هوشمند DNS و بهینه‌ساز وب ایران
            </h1>
            <p className="mt-1.5 max-w-[65ch] text-sm leading-6 text-[#475569] dark:text-[#94A3B8]">
              بهترین DNS را برای سایت‌های ایرانی و بین‌المللی بدون تغییر تنظیمات شبکه ویندوز
              اندازه‌گیری و مدیریت کنید.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleClearCache()}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap dark:border-[#334155] dark:bg-[#161D29] dark:text-[#F1F5F9] dark:hover:bg-[#1E2738]"
            >
              پاک‌سازی کش DNS
            </button>
            <button
              type="button"
              onClick={handleExportRules}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B63CE] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0951A8] whitespace-nowrap dark:bg-[#4C9AFF] dark:text-[#0B1220]"
            >
              <Download className="h-3.5 w-3.5" />
              خروجی قوانین
            </button>
          </div>
        </header>

        {cacheNotice && (
          <p className="mt-3 text-xs font-medium text-[#059669] dark:text-[#34D399]">
            {cacheNotice}
          </p>
        )}

        {/* Controls Bar */}
        <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1 self-start rounded-xl bg-[#EEF2F8] p-1 dark:bg-[#172030]">
            {[
              { id: 'benchmark', label: 'تست زنده و انتخاب خودکار' },
              { id: 'rules', label: `قوانین دامنه‌ها (${rules.length})` },
              { id: 'servers', label: `سرورهای DNS (${providers.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'bg-white text-[#0F172A] shadow-sm dark:bg-[#263248] dark:text-white'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
            <input
              type="checkbox"
              checked={autoSmartDns}
              onChange={(e) => onToggleAutoSmart(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0B63CE]"
            />
            مسیریابی خودکار سایت‌های بانکی و داخلی ایران
          </label>
        </div>

        {/* Tab 1: Live Benchmark */}
        {activeTab === 'benchmark' && (
          <section className="mt-6">
            <form onSubmit={handleBenchmarkSubmit} className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                dir="ltr"
                value={testDomain}
                onChange={(e) => setTestDomain(e.target.value)}
                placeholder="digikala.com"
                className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 font-mono text-sm text-[#0F172A] focus:border-[#0B63CE] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B63CE] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0951A8] disabled:opacity-60 whitespace-nowrap dark:bg-[#4C9AFF] dark:text-[#0B1220]"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                اجرای تست سرعت زنده
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <span>آزمایش سریع:</span>
              {SAMPLE_DOMAINS.map((sample) => (
                <button
                  key={sample.domain}
                  type="button"
                  onClick={() => void runBenchmark(sample.domain, false)}
                  className="font-medium text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#4C9AFF]"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            {error && (
              <p className="mt-4 rounded-lg bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#DC2626] dark:bg-[#35181A] dark:text-[#FCA5A5]">
                {error}
              </p>
            )}

            {!benchmark && !loading && !error && (
              <div className="mt-8 border-t border-[#E5EAF2] pt-8 text-center dark:border-[#232C3D]">
                <ShieldCheck className="mx-auto h-9 w-9 text-[#0B63CE] dark:text-[#4C9AFF]" />
                <p className="mt-3 text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  نام یک سایت ایرانی یا بین‌المللی را برای بررسی بهترین DNS وارد کنید
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  نتایج پینگ واقعی از سرورهای DoH و UDP اندازه‌گیری و مرتب‌سازی می‌شوند.
                </p>
              </div>
            )}

            {benchmark && (
              <div className="mt-8">
                <div className="flex flex-col justify-between gap-4 border-y border-[#E5EAF2] py-5 sm:flex-row sm:items-center dark:border-[#232C3D]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-mono font-medium text-[#0F172A] dark:text-[#F1F5F9]" dir="ltr">
                        {benchmark.domain}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{benchmark.siteClassLabelFa}</span>
                    </div>
                    <p className="mt-1.5 max-w-[66ch] text-sm leading-6 text-[#334155] dark:text-[#CBD5E1]">
                      {benchmark.recommendationReasonFa}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAddOrUpdateRule(
                        benchmark.domain,
                        benchmark.recommendedProviderId,
                        benchmark.siteClassLabelFa,
                        benchmark.recommendationReasonFa,
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-medium text-white hover:bg-[#047857] whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    ثبت DNS پیشنهادی برای این سایت
                  </button>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E5EAF2] text-right text-xs font-medium text-[#64748B] dark:border-[#232C3D] dark:text-[#94A3B8]">
                        <th className="py-3 pl-4 font-medium">سرویس‌دهنده DNS</th>
                        <th className="py-3 px-3 font-medium">نشانی IP</th>
                        <th className="py-3 px-3 font-medium">پروتکل</th>
                        <th className="py-3 px-3 font-medium">پاسخ IPv4</th>
                        <th className="py-3 px-3 font-medium">زمان پاسخ</th>
                        <th className="py-3 pr-3 text-left font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F7] dark:divide-[#1F2736]">
                      {benchmark.results.map((entry) => {
                        const pct =
                          entry.status === 'ok' && entry.latencyMs !== null
                            ? Math.max(8, Math.round((entry.latencyMs / maxLatency) * 100))
                            : 0;
                        const isRec = entry.providerId === benchmark.recommendedProviderId;

                        return (
                          <tr
                            key={entry.providerId}
                            className="transition-colors hover:bg-[#F8FAFD] dark:hover:bg-[#141B27]"
                          >
                            <td className="py-3 pl-4">
                              <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                                {entry.nameFa}
                                {isRec && (
                                  <span className="mr-2 text-xs font-normal text-[#059669] dark:text-[#34D399]">
                                    · پیشنهادی
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono text-xs text-[#475569] tabular-nums dark:text-[#94A3B8]" dir="ltr">
                              {entry.primary}
                            </td>
                            <td className="py-3 px-3 font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                              {entry.protocol}
                            </td>
                            <td className="py-3 px-3 font-mono text-xs text-[#475569] tabular-nums dark:text-[#CBD5E1]" dir="ltr">
                              {entry.addresses[0] ?? '—'}
                            </td>
                            <td className="py-3 px-3">
                              {entry.status === 'ok' && entry.latencyMs !== null ? (
                                <div className="flex items-center gap-2.5">
                                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E9EEF6] dark:bg-[#1E2738]">
                                    <div
                                      className={`h-full rounded-full ${
                                        isRec
                                          ? 'bg-[#059669] dark:bg-[#34D399]'
                                          : 'bg-[#0B63CE] dark:bg-[#4C9AFF]'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="font-mono text-xs font-medium text-[#0F172A] tabular-nums dark:text-[#F1F5F9]" dir="ltr">
                                    {entry.latencyMs}ms
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                                  {entry.region === 'iran' ? 'مخصوص شبکه ایران' : 'عدم پاسخ'}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3 text-left">
                              <button
                                type="button"
                                onClick={() =>
                                  onAddOrUpdateRule(
                                    benchmark.domain,
                                    entry.providerId,
                                    benchmark.siteClassLabelFa,
                                  )
                                }
                                className="text-xs font-medium text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#4C9AFF]"
                              >
                                استفاده برای این دامنه
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 text-xs leading-5 text-[#64748B] dark:text-[#94A3B8]">
                  {benchmark.environmentNoteFa}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Per-Domain Rules */}
        {activeTab === 'rules' && (
          <section className="mt-6">
            <form
              onSubmit={handleAddRule}
              className="grid grid-cols-1 gap-3 border-b border-[#E5EAF2] pb-6 sm:grid-cols-4 dark:border-[#232C3D]"
            >
              <input
                type="text"
                dir="ltr"
                value={ruleDomain}
                onChange={(e) => setRuleDomain(e.target.value)}
                placeholder="example.ir"
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
              />
              <select
                value={ruleProviderId}
                onChange={(e) => setRuleProviderId(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameFa}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={ruleNote}
                onChange={(e) => setRuleNote(e.target.value)}
                placeholder="یادداشت (اختیاری)"
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#141B27] dark:text-[#F8FAFC]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#0951A8] whitespace-nowrap dark:bg-[#4C9AFF] dark:text-[#0B1220]"
              >
                <Plus className="h-4 w-4" />
                افزودن قانون
              </button>
            </form>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5EAF2] text-right text-xs font-medium text-[#64748B] dark:border-[#232C3D] dark:text-[#94A3B8]">
                    <th className="py-3 pl-4 font-medium">دامنه</th>
                    <th className="py-3 px-3 font-medium">DNS اختصاصی</th>
                    <th className="py-3 px-3 font-medium">توضیح</th>
                    <th className="py-3 pr-3 text-left font-medium">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7] dark:divide-[#1F2736]">
                  {rules.map((rule) => {
                    const provider = providers.find((p) => p.id === rule.providerId);
                    return (
                      <tr key={rule.id} className="hover:bg-[#F8FAFD] dark:hover:bg-[#141B27]">
                        <td className="py-3 pl-4 font-mono text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]" dir="ltr">
                          {rule.domain}
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-xs font-medium text-[#0B63CE] dark:text-[#4C9AFF]">
                            {provider?.nameFa ?? rule.providerId}
                          </span>
                          {provider && (
                            <span className="mr-2 font-mono text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]" dir="ltr">
                              {provider.primary}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#475569] dark:text-[#94A3B8]">
                          {rule.noteFa}
                        </td>
                        <td className="py-3 pr-3 text-left">
                          <button
                            type="button"
                            onClick={() => onDeleteRule(rule.id)}
                            className="rounded-md p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#3B191C] dark:hover:text-[#F87171]"
                            aria-label={`حذف قانون ${rule.domain}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 3: DNS Directory + Custom DNS */}
        {activeTab === 'servers' && (
          <section className="mt-6">
            <div className="divide-y divide-[#E5EAF2] border-y border-[#E5EAF2] dark:divide-[#232C3D] dark:border-[#232C3D]">
              {providers.map((provider) => {
                const isDefault = provider.id === defaultGlobalDnsId;
                return (
                  <div
                    key={provider.id}
                    className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {provider.nameFa}
                        </h3>
                        <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          · {provider.region === 'iran' ? 'ایران' : 'بین‌المللی'}
                        </span>
                        <span className="font-mono text-xs text-[#475569] tabular-nums dark:text-[#94A3B8]" dir="ltr">
                          {provider.primary} / {provider.secondary}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[#475569] dark:text-[#94A3B8]">
                        {provider.bestFor}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onChangeDefaultDns(provider.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          isDefault
                            ? 'bg-[#0B63CE] text-white dark:bg-[#4C9AFF] dark:text-[#0B1220]'
                            : 'border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-[#E2E8F0] dark:hover:bg-[#1E2738]'
                        }`}
                      >
                        {isDefault ? 'پیش‌فرض مرورگر' : 'تنظیم به عنوان پیش‌فرض'}
                      </button>
                      {provider.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomProvider(provider.id)}
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#3B191C] dark:hover:text-[#F87171]"
                          aria-label={`حذف ${provider.nameFa}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddCustom}
              className="mt-8 rounded-xl border border-[#DCE3EE] bg-[#F8FAFD] p-5 dark:border-[#263042] dark:bg-[#131A26]"
            >
              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                افزودن سرور DNS دلخواه
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="نام دلخواه"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={customPrimary}
                  onChange={(e) => setCustomPrimary(e.target.value)}
                  placeholder="Primary IP (e.g. 1.1.1.1)"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={customSecondary}
                  onChange={(e) => setCustomSecondary(e.target.value)}
                  placeholder="Secondary IP (optional)"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={customDoh}
                  onChange={(e) => setCustomDoh(e.target.value)}
                  placeholder="DoH URL (https://...)"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
                />
              </div>
              {customError && (
                <p className="mt-2 text-xs text-[#DC2626] dark:text-[#F87171]">{customError}</p>
              )}
              <button
                type="submit"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B63CE] px-4 py-2 text-xs font-medium text-white hover:bg-[#0951A8] dark:bg-[#4C9AFF] dark:text-[#0B1220]"
              >
                <Plus className="h-3.5 w-3.5" />
                ذخیره سرور DNS
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
