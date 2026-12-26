import express from 'express';
import { promises as dnsPromises } from 'node:dns';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type DnsProviderRegion = 'iran' | 'global';

interface DnsServerDef {
  id: string;
  nameFa: string;
  nameEn: string;
  primary: string;
  secondary: string;
  dohUrl?: string;
  region: DnsProviderRegion;
  category: 'direct' | 'anti-sanction' | 'gaming' | 'privacy' | 'speed';
  bestFor: string;
  noteFa: string;
}

const TRUSTED_DNS_SERVERS: DnsServerDef[] = [
  {
    id: 'shecan',
    nameFa: 'شکن (Shecan)',
    nameEn: 'Shecan',
    primary: '178.22.122.100',
    secondary: '185.51.200.2',
    dohUrl: 'https://free.shecan.ir/dns-query',
    region: 'iran',
    category: 'anti-sanction',
    bestFor: 'توسعه‌دهندگان، ابزارهای هوش مصنوعی و سایت‌های تحریمی',
    noteFa: 'سرویس ایرانی عبور از تحریم؛ برای سایت‌های بانکی و دولتی استفاده نشود.',
  },
  {
    id: '403',
    nameFa: '۴۰۳ آنلاین (403.online)',
    nameEn: '403.online',
    primary: '10.202.10.202',
    secondary: '10.202.10.102',
    region: 'iran',
    category: 'anti-sanction',
    bestFor: 'سایت‌های بین‌المللی، گیمینگ، مخازن نرم‌افزار و APIها',
    noteFa: 'مبتنی بر شبکه Anycast داخلی ایران با تاخیر پایین در ISPهای ایرانی.',
  },
  {
    id: 'electro',
    nameFa: 'الکترو (Electro)',
    nameEn: 'Electro',
    primary: '78.157.42.100',
    secondary: '78.157.42.101',
    region: 'iran',
    category: 'gaming',
    bestFor: 'بازی‌های آنلاین، استیم، اپیک و سرویس‌های تحریمی',
    noteFa: 'سرعت مناسب روی اپراتورهای همراه و ثابت در ایران.',
  },
  {
    id: 'radar',
    nameFa: 'رادار گیم (Radar)',
    nameEn: 'Radar Game',
    primary: '10.202.10.10',
    secondary: '10.202.10.11',
    region: 'iran',
    category: 'gaming',
    bestFor: 'کاهش پینگ بازی‌های آنلاین و دسترسی پایدار در داخل کشور',
    noteFa: 'فقط روی شبکه داخل ایران مسیر‌دهی مستقیم دارد.',
  },
  {
    id: 'begzar',
    nameFa: 'بگذر (Begzar)',
    nameEn: 'Begzar',
    primary: '185.55.226.26',
    secondary: '185.55.225.25',
    region: 'iran',
    category: 'anti-sanction',
    bestFor: 'وب‌سایت‌های توسعه‌دهندگان و ابزارهای آنلاین',
    noteFa: 'پشتیبان مناسب در کنار شکن و ۴۰۳ برای شبکه داخلی.',
  },
  {
    id: 'shatel',
    nameFa: 'شاتل / داخلی ایران',
    nameEn: 'Shatel Iran DNS',
    primary: '85.15.1.14',
    secondary: '85.15.1.15',
    region: 'iran',
    category: 'direct',
    bestFor: 'سایت‌های ایرانی (.ir)، بانک‌ها، شاپرک، دیجی‌کالا و آپارات',
    noteFa: 'بهترین گزینه برای درگاه‌های بانکی و جلوگیری از خطای IP غیرایرانی.',
  },
  {
    id: 'cloudflare',
    nameFa: 'کلودفلر (Cloudflare DoH)',
    nameEn: 'Cloudflare',
    primary: '1.1.1.1',
    secondary: '1.0.0.1',
    dohUrl: 'https://cloudflare-dns.com/dns-query',
    region: 'global',
    category: 'speed',
    bestFor: 'سرعت بسیار بالا برای وب جهانی و پشتیبانی از DNS-over-HTTPS',
    noteFa: 'رمزنگاری‌شده و پرسرعت؛ گزینه استاندارد برای وب‌گردی بین‌المللی.',
  },
  {
    id: 'google',
    nameFa: 'گوگل (Google DoH)',
    nameEn: 'Google DNS',
    primary: '8.8.8.8',
    secondary: '8.8.4.4',
    dohUrl: 'https://dns.google/dns-query',
    region: 'global',
    category: 'speed',
    bestFor: 'پایداری بالا و شناسایی دقیق IP سرورهای بین‌المللی',
    noteFa: 'سازگاری گسترده با شبکه جهانی و پاسخ‌دهی پایدار.',
  },
  {
    id: 'quad9',
    nameFa: 'کواد ۹ (Quad9 DoH)',
    nameEn: 'Quad9',
    primary: '9.9.9.9',
    secondary: '149.112.112.112',
    dohUrl: 'https://dns.quad9.net/dns-query',
    region: 'global',
    category: 'privacy',
    bestFor: 'امنیت و مسدودسازی دامنه‌های مخرب و فیشینگ',
    noteFa: 'بدون ثبت لاگ شخصی و دارای فیلتر امنیتی بدافزار.',
  },
  {
    id: 'adguard',
    nameFa: 'ادگارد (AdGuard DoH)',
    nameEn: 'AdGuard',
    primary: '94.140.14.14',
    secondary: '94.140.15.15',
    dohUrl: 'https://dns.adguard-dns.com/dns-query',
    region: 'global',
    category: 'privacy',
    bestFor: 'کاهش تبلیغات و ردیاب‌ها در سطح DNS و سبک‌تر شدن صفحات',
    noteFa: 'بارگذاری سریع‌تر صفحات با حذف درخواست‌های تبلیغاتی.',
  },
];

// Hostname validation preventing SSRF, IP literals, and private hostnames
const HOSTNAME_RE =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function normalizeAndValidateDomain(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim().toLowerCase();
  if (!candidate) return null;

  try {
    if (candidate.includes('://')) {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      candidate = parsed.hostname.toLowerCase();
    } else {
      candidate = candidate.split('/')[0].split('?')[0].split('#')[0].split(':')[0];
    }
  } catch {
    return null;
  }

  candidate = candidate.replace(/^www\./, '').replace(/\.$/, '');
  if (!HOSTNAME_RE.test(candidate)) return null;
  if (
    candidate.endsWith('.local') ||
    candidate.endsWith('.localhost') ||
    candidate.endsWith('.internal') ||
    candidate === 'localhost'
  ) {
    return null;
  }
  // Reject bare IPv4-like patterns
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(candidate)) return null;
  return candidate;
}

interface BenchmarkEntry {
  providerId: string;
  nameFa: string;
  nameEn: string;
  primary: string;
  region: DnsProviderRegion;
  category: DnsServerDef['category'];
  protocol: 'DoH' | 'UDP';
  status: 'ok' | 'timeout' | 'error';
  latencyMs: number | null;
  addresses: string[];
  reason?: string;
}

interface DomainBenchmarkResult {
  domain: string;
  checkedAt: string;
  siteClass: 'banking' | 'iran-domestic' | 'dev-sanctioned' | 'global';
  siteClassLabelFa: string;
  recommendedProviderId: string;
  recommendationReasonFa: string;
  fastestReachableId: string | null;
  environmentNoteFa: string;
  results: BenchmarkEntry[];
}

const BENCHMARK_CACHE = new Map<string, { expiresAt: number; data: DomainBenchmarkResult }>();
const CACHE_TTL_MS = 30_000;

const BANKING_HINTS = [
  'shaparak',
  'bmi.ir',
  'bankmellat',
  'mellat',
  'bsi.ir',
  'bpi.ir',
  'sb24',
  'tejaratbank',
  'refah-bank',
  'banksepah',
  'bank-maskan',
  'enbank',
  'sinabank',
  'karafarinbank',
  'blubank',
  'bankino',
  'my.gov.ir',
  'gov.ir',
  'tax.gov.ir',
  'ssaa.ir',
  'epolice.ir',
  'adliran',
  'adliran.ir',
  'tamin.ir',
  'es.tamin.ir',
  'sabteahval.ir',
  'irica.gov.ir',
  'ntsw.ir',
  'sejam.ir',
  'refahi.ir',
  'mojavez.ir',
  'cbi.ir',
  'medu.ir',
  'mcls.gov.ir',
  'behdasht.gov.ir',
  'sanjesh.org',
  'sadadpsp',
  'sep.ir',
  'pep.co.ir',
  'asanpardakht',
  'zarinpal',
  'irancell',
  'mci.ir',
];

const IRAN_DOMESTIC_HINTS = [
  'digikala.com',
  'digistyle.com',
  'fidibo.com',
  'aparat.com',
  'filimo.com',
  'namava.ir',
  'filmnet.ir',
  'divar.ir',
  'sheypoor.com',
  'torob.com',
  'emalls.ir',
  'snapp.ir',
  'tapsi.ir',
  'alibaba.ir',
  'varzesh3.com',
  'zoomit.ir',
  'digiato.com',
  'mehrnews.com',
  'isna.ir',
  'tasnimnews.com',
  'irna.ir',
  'soft98.ir',
  'yasdl.com',
  'downloadha.com',
  'blogfa.com',
  'virgool.io',
  'quera.org',
  'maktabkhooneh.org',
  'ponisha.ir',
  'jobinja.ir',
  'jobvision.ir',
  'basalam.com',
  'technolife.ir',
  'khanoumi.com',
  'okala.com',
];

const DEV_SANCTIONED_HINTS = [
  'github.com',
  'gitlab.com',
  'npmjs.com',
  'docker.com',
  'docker.io',
  'stackoverflow.com',
  'developer.android.com',
  'firebase.google.com',
  'cloud.google.com',
  'nvidia.com',
  'amd.com',
  'intel.com',
  'epicgames.com',
  'steampowered.com',
  'unity.com',
  'unrealengine.com',
  'figma.com',
  'notion.so',
  'slack.com',
  'jetbrains.com',
  'python.org',
  'pypi.org',
  'crates.io',
  'nuget.org',
  'coursera.org',
  'udemy.com',
];

function classifyDomain(domain: string): {
  siteClass: DomainBenchmarkResult['siteClass'];
  siteClassLabelFa: string;
  preferredId: string;
  reasonFa: string;
} {
  if (
    BANKING_HINTS.some((hint) => domain === hint || domain.endsWith(`.${hint}`) || domain.includes(hint))
  ) {
    return {
      siteClass: 'banking',
      siteClassLabelFa: 'بانکی، قضایی، تأمین اجتماعی یا دولتی ایران',
      preferredId: 'shatel',
      reasonFa:
        'برای سامانه‌های دولتی، قضایی (عدل ایران)، تأمین اجتماعی و درگاه‌های بانکی، استفاده از DNS داخلی ایران و اتصال مستقیم از خطای IP غیرایرانی و مسدودی جلوگیری می‌کند.',
    };
  }
  if (
    domain.endsWith('.ir') ||
    IRAN_DOMESTIC_HINTS.some((hint) => domain === hint || domain.endsWith(`.${hint}`))
  ) {
    return {
      siteClass: 'iran-domestic',
      siteClassLabelFa: 'وب‌سایت داخلی ایران',
      preferredId: 'shatel',
      reasonFa:
        'سایت‌های میزبانی‌شده در ایران با DNS داخلی سریع‌ترین مسیر مسیریابی (بدون دور زدن ترافیک) و کمترین تاخیر را دارند.',
    };
  }
  if (
    DEV_SANCTIONED_HINTS.some((hint) => domain === hint || domain.endsWith(`.${hint}`))
  ) {
    return {
      siteClass: 'dev-sanctioned',
      siteClassLabelFa: 'سرویس توسعه‌دهنده / تحریمی',
      preferredId: 'shecan',
      reasonFa:
        'این دامنه برای کاربران داخل ایران معمولاً نیازمند DNS عبور از تحریم (مانند شکن، ۴۰۳ یا الکترو) است.',
    };
  }
  return {
    siteClass: 'global',
    siteClassLabelFa: 'وب‌سایت بین‌المللی',
    preferredId: 'cloudflare',
    reasonFa:
      'برای دامنه‌های بین‌المللی بدون محدودیت، استفاده از DNS-over-HTTPS پرسرعت و رمزنگاری‌شده مانند Cloudflare بیشترین سرعت و امنیت را می‌دهد.',
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('TIMEOUT')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function queryDoh(dohUrl: string, domain: string, timeoutMs = 2200): Promise<{
  status: 'ok' | 'timeout' | 'error';
  latencyMs: number | null;
  addresses: string[];
  reason?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();

  try {
    const target = `${dohUrl}?name=${encodeURIComponent(domain)}&type=A`;
    const response = await fetch(target, {
      method: 'GET',
      headers: { Accept: 'application/dns-json' },
      signal: controller.signal,
    });
    const elapsed = Math.round(performance.now() - started);
    if (!response.ok) {
      return {
        status: 'error',
        latencyMs: null,
        addresses: [],
        reason: `پاسخ HTTP ${response.status}`,
      };
    }
    const json = (await response.json()) as {
      Answer?: Array<{ type?: number; data?: string }>;
    };
    const addresses = (json.Answer ?? [])
      .filter((ans) => ans.type === 1 && typeof ans.data === 'string')
      .map((ans) => ans.data as string)
      .slice(0, 4);

    if (addresses.length === 0) {
      return {
        status: 'ok',
        latencyMs: elapsed,
        addresses: [],
        reason: 'رکورد IPv4 بازگردانده نشد',
      };
    }
    return { status: 'ok', latencyMs: elapsed, addresses };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      status: isAbort ? 'timeout' : 'error',
      latencyMs: null,
      addresses: [],
      reason: isAbort
        ? 'عدم پاسخ در محدوده زمانی (معمولاً به دلیل محدودیت مسیر شبکه)'
        : 'عدم دسترسی مستقیم از میزبان فعلی',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function queryUdp(serverIp: string, domain: string, timeoutMs = 1500): Promise<{
  status: 'ok' | 'timeout' | 'error';
  latencyMs: number | null;
  addresses: string[];
  reason?: string;
}> {
  const resolver = new dnsPromises.Resolver();
  resolver.setServers([serverIp]);
  const started = performance.now();
  try {
    const addresses = await withTimeout(resolver.resolve4(domain), timeoutMs);
    const elapsed = Math.round(performance.now() - started);
    return {
      status: 'ok',
      latencyMs: elapsed,
      addresses: addresses.slice(0, 4),
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.message === 'TIMEOUT';
    return {
      status: isTimeout ? 'timeout' : 'error',
      latencyMs: null,
      addresses: [],
      reason: isTimeout
        ? 'درخواست از شبکه فعلی پاسخ نگرفت (روی ویندوز داخل ایران فعال می‌شود)'
        : 'در شبکه فعلی قابل دسترسی نبود',
    };
  }
}

async function testDnsProvider(provider: DnsServerDef, domain: string): Promise<BenchmarkEntry> {
  // Prefer DoH for global encrypted resolvers & Shecan DoH; fallback to UDP for local resolvers
  const useDoh = Boolean(provider.dohUrl && provider.region === 'global');
  const raw = useDoh
    ? await queryDoh(provider.dohUrl!, domain)
    : await queryUdp(provider.primary, domain, provider.region === 'iran' ? 1100 : 1400);

  let finalResult = raw;
  let protocol: 'DoH' | 'UDP' = useDoh ? 'DoH' : 'UDP';

  // If Shecan UDP timed out, also try its official DoH endpoint
  if (raw.status !== 'ok' && provider.dohUrl && !useDoh) {
    const dohAttempt = await queryDoh(provider.dohUrl, domain, 1600);
    if (dohAttempt.status === 'ok') {
      finalResult = dohAttempt;
      protocol = 'DoH';
    }
  }

  return {
    providerId: provider.id,
    nameFa: provider.nameFa,
    nameEn: provider.nameEn,
    primary: provider.primary,
    region: provider.region,
    category: provider.category,
    protocol,
    status: finalResult.status,
    latencyMs: finalResult.latencyMs,
    addresses: finalResult.addresses,
    reason: finalResult.reason,
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/dns/providers', (_req, res) => {
  res.json({ providers: TRUSTED_DNS_SERVERS });
});

app.get('/api/dns/benchmark', async (req, res) => {
  const domain = normalizeAndValidateDomain(req.query.domain);
  if (!domain) {
    res.status(400).json({ error: 'دامنه واردشده معتبر نیست. مثال: digikala.com یا aparat.com' });
    return;
  }

  const bypassCache = req.query.fresh === '1';
  const cached = BENCHMARK_CACHE.get(domain);
  if (!bypassCache && cached && cached.expiresAt > Date.now()) {
    res.json({ ...cached.data, cached: true });
    return;
  }

  try {
    const classification = classifyDomain(domain);
    const results = await Promise.all(
      TRUSTED_DNS_SERVERS.map((server) => testDnsProvider(server, domain)),
    );

    const reachable = results
      .filter((r) => r.status === 'ok' && typeof r.latencyMs === 'number')
      .sort((a, b) => (a.latencyMs ?? 9999) - (b.latencyMs ?? 9999));

    const fastestReachable = reachable[0] ?? null;
    const iranReachable = reachable.filter((r) => r.region === 'iran');

    // Recommend smartly: Iranian banking/domestic stays on domestic if reachable (or always recommended for Windows PC in Iran)
    let recommendedId = classification.preferredId;
    if (classification.siteClass === 'global' && fastestReachable) {
      recommendedId = fastestReachable.providerId;
    } else if (classification.siteClass === 'iran-domestic' && iranReachable[0]) {
      recommendedId = iranReachable[0].providerId;
    }

    const environmentNoteFa =
      iranReachable.length === 0
        ? 'تست زنده از طریق سرور ابری انجام شد؛ سرورهای داخلی و Anycast ایران (مثل ۴۰۳ و رادار گیم) در محیط ویندوز داخل ایران با پینگ پایین متصل می‌شوند.'
        : 'تمامی DNSهای قابل‌دسترس به صورت زنده برای این دامنه اندازه‌گیری شدند.';

    const payload: DomainBenchmarkResult = {
      domain,
      checkedAt: new Date().toISOString(),
      siteClass: classification.siteClass,
      siteClassLabelFa: classification.siteClassLabelFa,
      recommendedProviderId: recommendedId,
      recommendationReasonFa: classification.reasonFa,
      fastestReachableId: fastestReachable?.providerId ?? null,
      environmentNoteFa,
      results: [...results].sort((a, b) => {
        if (a.status === 'ok' && b.status !== 'ok') return -1;
        if (a.status !== 'ok' && b.status === 'ok') return 1;
        if (a.status === 'ok' && b.status === 'ok') {
          return (a.latencyMs ?? 9999) - (b.latencyMs ?? 9999);
        }
        if (a.region === 'iran' && b.region !== 'iran') return -1;
        if (a.region !== 'iran' && b.region === 'iran') return 1;
        return 0;
      }),
    };

    BENCHMARK_CACHE.set(domain, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: payload,
    });

    res.json({ ...payload, cached: false });
  } catch {
    res.status(500).json({ error: 'در اجرای تست زنده DNS خطایی رخ داد.' });
  }
});

app.post('/api/dns/cache/clear', (_req, res) => {
  const cleared = BENCHMARK_CACHE.size;
  BENCHMARK_CACHE.clear();
  res.json({ cleared });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In the packaged desktop build, server.mjs lives inside dist/ beside index.html.
    // When running the source server from the project root, static assets remain in dist/.
    const distDir = fs.existsSync(path.join(__dirname, 'index.html'))
      ? __dirname
      : path.resolve(__dirname, 'dist');
    if (fs.existsSync(path.join(distDir, 'index.html'))) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sepehr Browser server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
