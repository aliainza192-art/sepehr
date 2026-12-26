import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Columns2,
  Download,
  EyeOff,
  Globe,
  History,
  Home,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  Plus,
  Puzzle,
  RotateCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { DnsCenterPage } from './components/DnsCenterPage';
import { DnsPopover } from './components/DnsPopover';
import {
  BookmarksPage,
  DownloadsPage,
  ExtensionsPage,
  HistoryPage,
  SettingsPage,
} from './components/InternalPages';
import { NewTabPage } from './components/NewTabPage';
import { SiteViewport } from './components/SiteViewport';
import { WindowsBuilderPage } from './components/WindowsBuilderPage';
import {
  DEFAULT_BOOKMARKS,
  DEFAULT_DNS_PROVIDERS,
  DEFAULT_DOMAIN_RULES,
  DEFAULT_EXTENSIONS,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  INTERNAL_PAGE_TITLES,
  SEARCH_ENGINES,
  extractDomain,
  getDomainAccentColor,
  getInternalPageId,
  getReadableDomainTitle,
  resolveInputToUrl,
  resolveSmartDnsForDomain,
} from './data/defaults';
import type {
  BookmarkItem,
  BrowserExtension,
  BrowserSettings,
  BrowserTab,
  DnsProfileMode,
  DnsProvider,
  DomainDnsRule,
  DownloadItem,
  HistoryItem,
  InternalPageId,
  ShortcutItem,
} from './types/browser';

const STORAGE_KEY = 'sepehr_browser_state_v1';

function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function createTab(url = 'sepehr://newtab', options?: { private?: boolean; title?: string }): BrowserTab {
  const internalId = getInternalPageId(url);
  const domain = extractDomain(url);
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: options?.title ?? (internalId ? INTERNAL_PAGE_TITLES[internalId] : getReadableDomainTitle(domain) || 'صفحه جدید'),
    url,
    history: [url],
    historyIndex: 0,
    private: Boolean(options?.private),
    sleeping: false,
    dnsOverrideId: null,
    viewMode: 'iframe',
    lastActiveAt: Date.now(),
  };
}

export default function App() {
  const [settings, setSettings] = useState<BrowserSettings>(() =>
    loadSaved<BrowserSettings>('settings', DEFAULT_SETTINGS),
  );
  const [customProviders, setCustomProviders] = useState<DnsProvider[]>(() =>
    loadSaved<DnsProvider[]>('custom_providers', []),
  );
  const [rules, setRules] = useState<DomainDnsRule[]>(() => {
    const saved = loadSaved<DomainDnsRule[]>('rules', DEFAULT_DOMAIN_RULES);
    const existingDomains = new Set(saved.map((r) => r.domain));
    const missingDefaults = DEFAULT_DOMAIN_RULES.filter((r) => !existingDomains.has(r.domain));
    return missingDefaults.length > 0 ? [...saved, ...missingDefaults] : saved;
  });
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(() =>
    loadSaved<ShortcutItem[]>('shortcuts', DEFAULT_SHORTCUTS),
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    const saved = loadSaved<BookmarkItem[]>('bookmarks', DEFAULT_BOOKMARKS);
    const existingUrls = new Set(saved.map((b) => b.domain));
    const missingGov = DEFAULT_BOOKMARKS.filter(
      (b) => b.folder === 'دولتی و قضایی' && !existingUrls.has(b.domain),
    );
    return missingGov.length > 0 ? [...saved, ...missingGov] : saved;
  });
  const [history, setHistory] = useState<HistoryItem[]>(() =>
    loadSaved<HistoryItem[]>('history', []),
  );
  const [downloads, setDownloads] = useState<DownloadItem[]>(() =>
    loadSaved<DownloadItem[]>('downloads', []),
  );
  const [extensions, setExtensions] = useState<BrowserExtension[]>(() =>
    loadSaved<BrowserExtension[]>('extensions', DEFAULT_EXTENSIONS),
  );

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    createTab(`sepehr://${loadSaved<BrowserSettings>('settings', DEFAULT_SETTINGS).startupPage}`),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const [splitTabId, setSplitTabId] = useState<string | null>(null);

  const [omniboxValue, setOmniboxValue] = useState('');
  const [omniboxFocused, setOmniboxFocused] = useState(false);
  const [dnsPopoverOpen, setDnsPopoverOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [blockedCount, setBlockedCount] = useState(14);
  const [toast, setToast] = useState<string | null>(null);

  const omniboxRef = useRef<HTMLInputElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const dnsContainerRef = useRef<HTMLDivElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const allProviders = useMemo(
    () => [...DEFAULT_DNS_PROVIDERS, ...customProviders],
    [customProviders],
  );

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const splitTab = splitTabId ? tabs.find((t) => t.id === splitTabId) ?? null : null;

  const bankGuardEnabled = extensions.find((e) => e.id === 'bank-guard')?.enabled ?? true;
  const adBlockEnabled = extensions.find((e) => e.id === 'adblock-fa')?.enabled ?? true;
  const httpsOnlyEnabled = extensions.find((e) => e.id === 'https-only')?.enabled ?? true;

  const activeDomain = extractDomain(activeTab.url);
  const activeInternalId = getInternalPageId(activeTab.url);

  const activeDnsInfo = useMemo(
    () =>
      resolveSmartDnsForDomain(
        activeDomain,
        rules,
        allProviders,
        settings,
        activeTab.dnsOverrideId,
        bankGuardEnabled,
      ),
    [activeDomain, rules, allProviders, settings, activeTab.dnsOverrideId, bankGuardEnabled],
  );

  const isBookmarked = useMemo(
    () => !activeInternalId && bookmarks.some((b) => b.url === activeTab.url || (activeDomain && b.domain === activeDomain)),
    [activeInternalId, bookmarks, activeTab.url, activeDomain],
  );

  // Sync dark mode class cleanly on <html>
  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && systemPrefersDark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Persist browser data to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_settings`, JSON.stringify(settings));
      localStorage.setItem(`${STORAGE_KEY}_custom_providers`, JSON.stringify(customProviders));
      localStorage.setItem(`${STORAGE_KEY}_rules`, JSON.stringify(rules));
      localStorage.setItem(`${STORAGE_KEY}_shortcuts`, JSON.stringify(shortcuts));
      localStorage.setItem(`${STORAGE_KEY}_bookmarks`, JSON.stringify(bookmarks));
      localStorage.setItem(`${STORAGE_KEY}_history`, JSON.stringify(history.slice(0, 150)));
      localStorage.setItem(`${STORAGE_KEY}_downloads`, JSON.stringify(downloads.slice(0, 50)));
      localStorage.setItem(`${STORAGE_KEY}_extensions`, JSON.stringify(extensions));
    } catch {
      // storage full or unavailable
    }
  }, [settings, customProviders, rules, shortcuts, bookmarks, history, downloads, extensions]);

  // Sync omnibox display value when switching tabs
  useEffect(() => {
    if (!omniboxFocused) {
      setOmniboxValue(activeTab.url === 'sepehr://newtab' ? '' : activeTab.url);
    }
  }, [activeTab.id, activeTab.url, omniboxFocused]);

  // Track fullscreen changes
  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (dnsPopoverOpen && dnsContainerRef.current && !dnsContainerRef.current.contains(target)) {
        setDnsPopoverOpen(false);
      }
      if (menuOpen && menuContainerRef.current && !menuContainerRef.current.contains(target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [dnsPopoverOpen, menuOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        omniboxRef.current?.focus();
        omniboxRef.current?.select();
      } else if (mod && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleNewTab('sepehr://newtab', e.shiftKey);
      } else if (mod && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        handleCloseTab(activeTab.id);
      } else if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen(true);
        setTimeout(() => findInputRef.current?.focus(), 10);
      } else if (mod && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        navigateTab(activeTab.id, 'sepehr://history');
      } else if (mod && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        navigateTab(activeTab.id, 'sepehr://downloads');
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleToggleBookmark();
      } else if (e.key === 'Escape') {
        setDnsPopoverOpen(false);
        setMenuOpen(false);
        setFindOpen(false);
        setOmniboxFocused(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }

  function navigateTab(tabId: string, rawInput: string) {
    const resolvedUrl = resolveInputToUrl(rawInput, settings.searchEngine, httpsOnlyEnabled);
    const internalId = getInternalPageId(resolvedUrl);
    const domain = extractDomain(resolvedUrl);
    const title = internalId
      ? INTERNAL_PAGE_TITLES[internalId]
      : getReadableDomainTitle(domain) || domain;

    let isPrivate = false;
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== tabId) return tab;
        isPrivate = Boolean(tab.private);
        const nextHistory = [...tab.history.slice(0, tab.historyIndex + 1), resolvedUrl];
        return {
          ...tab,
          url: resolvedUrl,
          title,
          history: nextHistory,
          historyIndex: nextHistory.length - 1,
          sleeping: false,
          viewMode: 'iframe',
          lastActiveAt: Date.now(),
        };
      }),
    );

    setOmniboxFocused(false);
    setOmniboxValue(resolvedUrl === 'sepehr://newtab' ? '' : resolvedUrl);
    setDnsPopoverOpen(false);

    if (!internalId && domain && !isPrivate) {
      const dnsDecision = resolveSmartDnsForDomain(
        domain,
        rules,
        allProviders,
        settings,
        null,
        bankGuardEnabled,
      );
      setHistory((prev) => [
        {
          id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          url: resolvedUrl,
          domain,
          dnsUsedId: dnsDecision.provider.id,
          visitedAt: Date.now(),
        },
        ...prev,
      ]);
      if (adBlockEnabled) {
        setBlockedCount((c) => c + Math.floor(Math.random() * 4) + 1);
      }
    }
  }

  function handleNewTab(url = 'sepehr://newtab', isPrivate = false) {
    const fresh = createTab(url, { private: isPrivate });
    setTabs((prev) => [...prev, fresh]);
    setActiveTabId(fresh.id);
    if (url === 'sepehr://newtab') {
      setTimeout(() => omniboxRef.current?.focus(), 20);
    }
  }

  function handleCloseTab(tabId: string) {
    setTabs((prev) => {
      if (prev.length === 1) {
        const replacement = createTab('sepehr://newtab');
        setActiveTabId(replacement.id);
        setSplitTabId(null);
        return [replacement];
      }
      const idx = prev.findIndex((t) => t.id === tabId);
      const remaining = prev.filter((t) => t.id !== tabId);
      if (activeTabId === tabId) {
        const nextActive = remaining[Math.max(0, idx - 1)] ?? remaining[0];
        setActiveTabId(nextActive.id);
      }
      if (splitTabId === tabId) {
        setSplitTabId(null);
      }
      return remaining;
    });
  }

  function handleBack() {
    if (activeTab.historyIndex <= 0) return;
    const nextIdx = activeTab.historyIndex - 1;
    const nextUrl = activeTab.history[nextIdx];
    const internalId = getInternalPageId(nextUrl);
    const domain = extractDomain(nextUrl);
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              historyIndex: nextIdx,
              url: nextUrl,
              title: internalId ? INTERNAL_PAGE_TITLES[internalId] : getReadableDomainTitle(domain),
            }
          : t,
      ),
    );
  }

  function handleForward() {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const nextUrl = activeTab.history[nextIdx];
    const internalId = getInternalPageId(nextUrl);
    const domain = extractDomain(nextUrl);
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              historyIndex: nextIdx,
              url: nextUrl,
              title: internalId ? INTERNAL_PAGE_TITLES[internalId] : getReadableDomainTitle(domain),
            }
          : t,
      ),
    );
  }

  function handleReload() {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id ? { ...t, lastActiveAt: Date.now(), sleeping: false } : t,
      ),
    );
    showToast('صفحه تازه‌سازی شد');
  }

  function handleToggleBookmark() {
    if (activeInternalId || !activeDomain) return;
    if (isBookmarked) {
      setBookmarks((prev) => prev.filter((b) => b.url !== activeTab.url && b.domain !== activeDomain));
      showToast('از نشانک‌ها حذف شد');
    } else {
      const label = getReadableDomainTitle(activeDomain);
      setBookmarks((prev) => [
        {
          id: `bm-${Date.now()}`,
          title: label,
          url: activeTab.url,
          folder: activeDomain.endsWith('.ir') ? 'پرکاربرد ایرانی' : 'ذخیره‌شده',
          domain: activeDomain,
          shortLabel: label.replace(/\s+/g, '').slice(0, 2),
          accentColor: getDomainAccentColor(activeDomain),
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      showToast('به نشانک‌ها اضافه شد');
    }
  }

  function handleToggleSplitView() {
    if (splitTabId) {
      setSplitTabId(null);
      return;
    }
    const existingDns = tabs.find((t) => t.id !== activeTab.id && t.url === 'sepehr://dns');
    if (existingDns) {
      setSplitTabId(existingDns.id);
      return;
    }
    const otherTab = tabs.find((t) => t.id !== activeTab.id);
    if (otherTab) {
      setSplitTabId(otherTab.id);
      return;
    }
    const dnsTab = createTab('sepehr://dns');
    setTabs((prev) => [...prev, dnsTab]);
    setSplitTabId(dnsTab.id);
  }

  function handleSleepInactiveTabs() {
    let count = 0;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id && t.id !== splitTabId && !t.sleeping) {
          count += 1;
          return { ...t, sleeping: true };
        }
        return t;
      }),
    );
    showToast(count > 0 ? `${count} تب غیرفعال برای آزادسازی رم به خواب رفتند.` : 'تب غیرفعالی وجود ندارد.');
    setMenuOpen(false);
  }

  function handleAddOrUpdateRule(
    domain: string,
    providerId: string,
    categoryFa = 'قانون کاربری',
    noteFa?: string,
  ) {
    const clean = domain.toLowerCase().replace(/^www\./, '');
    const provider = allProviders.find((p) => p.id === providerId);
    setRules((prev) => {
      const idx = prev.findIndex((r) => r.domain === clean);
      const entry: DomainDnsRule = {
        id: idx >= 0 ? prev[idx].id : `rule-${Date.now()}`,
        domain: clean,
        providerId,
        categoryFa,
        noteFa: noteFa || `مسیر‌دهی ثابت به ${provider?.nameFa ?? providerId}`,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = entry;
        return copy;
      }
      return [entry, ...prev];
    });
    showToast(`DNS دامنه ${clean} روی ${provider?.nameFa ?? providerId} ذخیره شد.`);
  }

  function handleLogDownload(filename: string, descriptionFa: string, sizeLabel: string) {
    setDownloads((prev) => [
      {
        id: `dl-${Date.now()}`,
        filename,
        descriptionFa,
        sizeLabel,
        sourceUrl: activeTab.url,
        status: 'completed',
        createdAt: Date.now(),
      },
      ...prev,
    ]);
  }

  function handleToggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function handleOmniboxSubmit(e: FormEvent) {
    e.preventDefault();
    navigateTab(activeTab.id, omniboxValue);
  }

  function handleFindSubmit(e: FormEvent) {
    e.preventDefault();
    if (!findQuery.trim()) return;
    // Standard browser in-page text search
    const win = window as unknown as { find?: (str: string) => boolean };
    win.find?.(findQuery.trim());
  }

  function updateSettings(patch: Partial<BrowserSettings>) {
    setSettings((prev) => ({ ...prev, ...patch }));
  }

  function handleChangeDnsProfile(mode: DnsProfileMode) {
    updateSettings({ dnsProfileMode: mode });
    const labels: Record<DnsProfileMode, string> = {
      smart: 'حالت هوشمند خودکار فعال شد',
      'iran-direct': 'اولویت روی DNS داخلی ایران قرار گرفت',
      'anti-sanction': 'اولویت روی شکن / ۴۰۳ قرار گرفت',
      gaming: 'اولویت روی الکترو / رادار گیم قرار گرفت',
      privacy: 'حالت حریم خصوصی (ادگارد DoH) فعال شد',
    };
    showToast(labels[mode]);
  }

  function handleResetAll() {
    setSettings(DEFAULT_SETTINGS);
    setRules(DEFAULT_DOMAIN_RULES);
    setShortcuts(DEFAULT_SHORTCUTS);
    setBookmarks(DEFAULT_BOOKMARKS);
    setExtensions(DEFAULT_EXTENSIONS);
    setCustomProviders([]);
    showToast('تنظیمات مرورگر به حالت پیش‌فرض بازگشت.');
  }

  // Omnibox suggestions
  const suggestions = useMemo(() => {
    const q = omniboxValue.trim().toLowerCase();
    const internalItems: Array<{ label: string; url: string; hint: string }> = [
      { label: 'مرکز هوشمند DNS', url: 'sepehr://dns', hint: 'sepehr://dns' },
      { label: 'ساخت نسخه ویندوز (.EXE)', url: 'sepehr://windows', hint: 'sepehr://windows' },
      { label: 'نشانک‌ها', url: 'sepehr://bookmarks', hint: 'sepehr://bookmarks' },
      { label: 'تاریخچه', url: 'sepehr://history', hint: 'sepehr://history' },
      { label: 'افزونه‌ها و سپر سرعت', url: 'sepehr://extensions', hint: 'sepehr://extensions' },
      { label: 'تنظیمات', url: 'sepehr://settings', hint: 'sepehr://settings' },
    ];
    const bookmarkItems = bookmarks.map((b) => ({
      label: b.title,
      url: b.url,
      hint: b.domain,
    }));
    const pool = [...bookmarkItems, ...internalItems];
    if (!q) return pool.slice(0, 6);
    return pool
      .filter((item) => item.label.toLowerCase().includes(q) || item.url.toLowerCase().includes(q))
      .slice(0, 6);
  }, [omniboxValue, bookmarks]);

  function renderTabContent(tab: BrowserTab) {
    const internalId = getInternalPageId(tab.url) as InternalPageId | null;
    const domain = extractDomain(tab.url);
    const dnsDecision = resolveSmartDnsForDomain(
      domain,
      rules,
      allProviders,
      settings,
      tab.dnsOverrideId,
      bankGuardEnabled,
    );

    if (internalId === 'newtab' || !tab.url) {
      return (
        <NewTabPage
          isDark={isDark}
          shortcuts={shortcuts}
          dnsProfileMode={settings.dnsProfileMode}
          activeDefaultProvider={
            allProviders.find((p) => p.id === settings.defaultGlobalDnsId) ?? allProviders[0]
          }
          searchEngineNameFa={SEARCH_ENGINES[settings.searchEngine].nameFa}
          liteMode={settings.liteMode}
          blockedCount={blockedCount}
          tabCount={tabs.length}
          onNavigate={(input) => navigateTab(tab.id, input)}
          onChangeDnsProfile={handleChangeDnsProfile}
          onAddShortcut={(sc) => setShortcuts((prev) => [...prev, sc])}
          onRemoveShortcut={(id) => setShortcuts((prev) => prev.filter((s) => s.id !== id))}
          onOpenInternal={(page) => navigateTab(tab.id, `sepehr://${page}`)}
        />
      );
    }

    if (internalId === 'dns') {
      return (
        <DnsCenterPage
          providers={allProviders}
          rules={rules}
          autoSmartDns={settings.autoSmartDns}
          defaultGlobalDnsId={settings.defaultGlobalDnsId}
          onToggleAutoSmart={(val) => updateSettings({ autoSmartDns: val })}
          onChangeDefaultDns={(id) => {
            updateSettings({ defaultGlobalDnsId: id });
            showToast('DNS پیش‌فرض مرورگر تغییر کرد.');
          }}
          onAddOrUpdateRule={handleAddOrUpdateRule}
          onDeleteRule={(id) => setRules((prev) => prev.filter((r) => r.id !== id))}
          onAddCustomProvider={(p) => setCustomProviders((prev) => [...prev, p])}
          onRemoveCustomProvider={(id) =>
            setCustomProviders((prev) => prev.filter((p) => p.id !== id))
          }
          onLogDownload={handleLogDownload}
        />
      );
    }

    if (internalId === 'bookmarks') {
      return (
        <BookmarksPage
          bookmarks={bookmarks}
          onOpenUrl={(url) => navigateTab(tab.id, url)}
          onAddBookmark={(bm) => setBookmarks((prev) => [bm, ...prev])}
          onDeleteBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
          onLogDownload={handleLogDownload}
        />
      );
    }

    if (internalId === 'history') {
      return (
        <HistoryPage
          history={history}
          providers={allProviders}
          onOpenUrl={(url) => navigateTab(tab.id, url)}
          onDeleteEntry={(id) => setHistory((prev) => prev.filter((h) => h.id !== id))}
          onClearAll={() => {
            setHistory([]);
            showToast('تاریخچه پاک شد');
          }}
        />
      );
    }

    if (internalId === 'downloads') {
      return (
        <DownloadsPage
          downloads={downloads}
          onClearAll={() => setDownloads([])}
          onOpenWindowsBuilder={() => navigateTab(tab.id, 'sepehr://windows')}
        />
      );
    }

    if (internalId === 'extensions') {
      return (
        <ExtensionsPage
          extensions={extensions}
          onToggleExtension={(id) =>
            setExtensions((prev) =>
              prev.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e)),
            )
          }
        />
      );
    }

    if (internalId === 'settings') {
      return (
        <SettingsPage
          settings={settings}
          providers={allProviders}
          onUpdateSettings={updateSettings}
          onResetAll={handleResetAll}
        />
      );
    }

    if (internalId === 'windows') {
      return (
        <WindowsBuilderPage
          providers={allProviders}
          rules={rules}
          bookmarks={bookmarks}
          settings={settings}
          onUpdateSettings={updateSettings}
          onLogDownload={handleLogDownload}
        />
      );
    }

    return (
      <SiteViewport
        url={tab.url}
        domain={domain}
        viewMode={tab.viewMode ?? 'iframe'}
        activeProvider={dnsDecision.provider}
        activeReasonFa={dnsDecision.reasonFa}
        forceVazirmatn={settings.forceVazirmatn}
        onChangeViewMode={(mode) =>
          setTabs((prev) =>
            prev.map((t) => (t.id === tab.id ? { ...t, viewMode: mode } : t)),
          )
        }
        onOpenDnsPopover={() => setDnsPopoverOpen(true)}
        onOpenDnsCenter={() => navigateTab(tab.id, 'sepehr://dns')}
        onApplyRecommendedDns={(d, providerId) => handleAddOrUpdateRule(d, providerId)}
        onOpenWindowsBuilder={() => navigateTab(tab.id, 'sepehr://windows')}
      />
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#E7ECF4] text-[#0F172A] dark:bg-[#0A0E16] dark:text-[#E8EDF5]">
      {/* Windows 11-Inspired Tab Bar */}
      <header className="flex h-[42px] shrink-0 items-end justify-between gap-2 px-2 pt-1.5 select-none">
        <div className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto">
          {/* Minimal Brand Mark */}
          <button
            type="button"
            onClick={() => navigateTab(activeTab.id, 'sepehr://newtab')}
            className="mb-1 ml-1.5 flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-[#0B63CE] transition-colors hover:bg-white/70 dark:text-[#4C9AFF] dark:hover:bg-[#161D29]"
            title="صفحه اصلی مرورگر سپهر"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.18" />
              <path
                d="M12 4.5 19.5 12 12 19.5 4.5 12Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="2.2" fill="currentColor" />
            </svg>
            <span>سپهر</span>
          </button>

          {/* Tabs */}
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            const isSplit = tab.id === splitTabId;
            return (
              <div
                key={tab.id}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    handleCloseTab(tab.id);
                  }
                }}
                className={`group flex h-[34px] min-w-[130px] max-w-[220px] shrink-0 items-center gap-2 rounded-t-lg border-x border-t px-2.5 text-xs transition-colors ${
                  isActive
                    ? 'border-[#CFD8E5] bg-white font-semibold text-[#0F172A] dark:border-[#242E40] dark:bg-[#141B27] dark:text-[#F8FAFC]'
                    : isSplit
                      ? 'border-[#0B63CE]/40 bg-[#EFF6FF] text-[#0B63CE] dark:border-[#4C9AFF]/40 dark:bg-[#18263C] dark:text-[#93C5FD]'
                      : 'border-transparent bg-transparent text-[#475569] hover:bg-white/55 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#141B27]/60 dark:hover:text-[#F1F5F9]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveTabId(tab.id);
                    if (tab.sleeping) {
                      setTabs((prev) =>
                        prev.map((item) =>
                          item.id === tab.id ? { ...item, sleeping: false } : item,
                        ),
                      );
                    }
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-right"
                >
                  {tab.private ? (
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
                  ) : (
                    <Globe className={`h-3.5 w-3.5 shrink-0 ${tab.sleeping ? 'opacity-40' : ''}`} />
                  )}
                  <span className={`truncate ${tab.sleeping ? 'opacity-60' : ''}`}>
                    {tab.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCloseTab(tab.id);
                  }}
                  className="rounded p-0.5 text-[#64748B] opacity-70 transition-colors hover:bg-[#E2E8F0] hover:text-[#0F172A] hover:opacity-100 dark:hover:bg-[#2A3548] dark:hover:text-white"
                  aria-label={`بستن تب ${tab.title}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => handleNewTab('sepehr://newtab')}
            className="mb-1 mr-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-white/75 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1A2332] dark:hover:text-white"
            title="تب جدید (Ctrl+T)"
            aria-label="باز کردن تب جدید"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Desktop Window Controls */}
        <div className="mb-1 flex shrink-0 items-center gap-1 pl-1">
          <button
            type="button"
            onClick={() => handleNewTab('sepehr://newtab', true)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-white/75 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1A2332] dark:hover:text-white"
            title="تب ناشناس (Incognito)"
            aria-label="باز کردن تب ناشناس"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-white/75 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1A2332] dark:hover:text-white"
            title={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
            aria-label={isFullscreen ? 'خروج از حالت تمام‌صفحه' : 'ورود به حالت تمام‌صفحه'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Navigation Toolbar & Smart Omnibox */}
      <div className="relative z-30 flex items-center gap-1.5 border-b border-[#DCE3EE] bg-white px-2.5 py-2 dark:border-[#222C3E] dark:bg-[#141B27]">
        {/* Back / Forward / Reload / Home */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={handleBack}
            disabled={activeTab.historyIndex <= 0}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-[#F1F5F9] disabled:opacity-35 dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
            title="بازگشت"
            aria-label="بازگشت به صفحه قبل"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleForward}
            disabled={activeTab.historyIndex >= activeTab.history.length - 1}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-[#F1F5F9] disabled:opacity-35 dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
            title="جلو"
            aria-label="رفتن به صفحه بعد"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleReload}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
            title="تازه‌سازی"
            aria-label="تازه‌سازی صفحه"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigateTab(activeTab.id, 'sepehr://newtab')}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-[#F1F5F9] sm:flex dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
            title="صفحه اصلی"
            aria-label="صفحه اصلی"
          >
            <Home className="h-4 w-4" />
          </button>
        </div>

        {/* Omnibox + Inline Smart DNS Switcher */}
        <div className="relative flex min-w-0 flex-1 items-center" ref={dnsContainerRef}>
          <form
            onSubmit={handleOmniboxSubmit}
            className={`flex w-full items-center gap-1.5 rounded-xl border px-2.5 py-1 transition-colors ${
              omniboxFocused
                ? 'border-[#0B63CE] bg-white shadow-sm dark:border-[#4C9AFF] dark:bg-[#0F1520]'
                : 'border-[#DCE3EE] bg-[#F2F5FA] hover:border-[#CBD5E1] dark:border-[#263042] dark:bg-[#0F1520] dark:hover:border-[#334155]'
            }`}
          >
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#94A3B8]" />
            <input
              ref={omniboxRef}
              type="text"
              dir="ltr"
              value={omniboxValue}
              onChange={(e) => setOmniboxValue(e.target.value)}
              onFocus={() => {
                setOmniboxFocused(true);
                omniboxRef.current?.select();
              }}
              onBlur={() => setTimeout(() => setOmniboxFocused(false), 160)}
              placeholder="آدرس سایت ایرانی یا عبارت جستجو... (Ctrl+L)"
              className="min-w-0 flex-1 bg-transparent py-1 text-left font-mono text-xs text-[#0F172A] placeholder:text-right placeholder:font-sans placeholder:text-[#64748B] focus:outline-none dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8]"
            />

            {/* Inline DNS Switcher Trigger */}
            <button
              type="button"
              onClick={() => setDnsPopoverOpen((prev) => !prev)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                dnsPopoverOpen
                  ? 'bg-[#0B63CE] text-white dark:bg-[#4C9AFF] dark:text-[#0B1220]'
                  : 'bg-white text-[#0B63CE] hover:bg-[#EFF6FF] dark:bg-[#192334] dark:text-[#6EADFF] dark:hover:bg-[#223048]'
              }`}
              title="تغییر DNS همین سایت"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden max-w-[115px] truncate md:inline">
                {activeDnsInfo.provider.nameEn}
              </span>
            </button>

            {/* Bookmark Star */}
            {!activeInternalId && activeDomain && (
              <button
                type="button"
                onClick={handleToggleBookmark}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#E2E8F0] dark:hover:bg-[#222C3E]"
                title={isBookmarked ? 'حذف از نشانک‌ها' : 'افزودن به نشانک‌ها (Ctrl+D)'}
                aria-label="نشانک‌کردن صفحه"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    isBookmarked ? 'fill-[#D97706] text-[#D97706]' : ''
                  }`}
                />
              </button>
            )}
          </form>

          {/* Autocomplete Dropdown */}
          {omniboxFocused && suggestions.length > 0 && !dnsPopoverOpen && (
            <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-[#D8E0EB] bg-white py-1 shadow-xl dark:border-[#2A3446] dark:bg-[#161D29]">
              {suggestions.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    navigateTab(activeTab.id, item.url);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-right text-xs transition-colors hover:bg-[#F2F6FC] dark:hover:bg-[#1F293B]"
                >
                  <span className="flex items-center gap-2 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    <Search className="h-3.5 w-3.5 text-[#94A3B8]" />
                    {item.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]" dir="ltr">
                    {item.hint}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Smart Per-Site DNS Switcher Popover */}
          {dnsPopoverOpen && (
            <DnsPopover
              domain={activeDomain}
              activeProvider={activeDnsInfo.provider}
              activeReasonFa={activeDnsInfo.reasonFa}
              hasTabOverride={Boolean(activeTab.dnsOverrideId)}
              providers={allProviders}
              autoSmartDns={settings.autoSmartDns}
              onSelectForTab={(providerId) => {
                setTabs((prev) =>
                  prev.map((t) =>
                    t.id === activeTab.id ? { ...t, dnsOverrideId: providerId } : t,
                  ),
                );
                if (providerId) {
                  const chosen = allProviders.find((p) => p.id === providerId);
                  showToast(`DNS تب فعلی روی ${chosen?.nameFa ?? providerId} تنظیم شد.`);
                }
              }}
              onSaveDomainRule={(domain, providerId) => handleAddOrUpdateRule(domain, providerId)}
              onToggleAutoSmart={(value) => updateSettings({ autoSmartDns: value })}
              onOpenDnsCenter={() => navigateTab(activeTab.id, 'sepehr://dns')}
              onClose={() => setDnsPopoverOpen(false)}
            />
          )}
        </div>

        {/* Right Toolbar Actions */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => navigateTab(activeTab.id, 'sepehr://extensions')}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-[#F1F5F9] sm:flex dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
            title="سپر تبلیغات و افزونه‌ها"
            aria-label="افزونه‌ها و سپر تبلیغات"
          >
            <Shield
              className={`h-4 w-4 ${
                adBlockEnabled ? 'text-[#059669] dark:text-[#34D399]' : 'text-[#64748B]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={handleToggleSplitView}
            className={`hidden h-8 w-8 items-center justify-center rounded-lg transition-colors lg:flex ${
              splitTabId
                ? 'bg-[#EFF6FF] text-[#0B63CE] dark:bg-[#1B2B44] dark:text-[#6EADFF]'
                : 'text-[#334155] hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]'
            }`}
            title="نمای دوتایی (Split View)"
            aria-label="فعال‌سازی نمای دوتایی"
          >
            <Columns2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
            title={isDark ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
            aria-label="تغییر پوسته روشن یا تاریک"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Browser Menu */}
          <div className="relative" ref={menuContainerRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#1E2738]"
              title="منوی مرورگر"
              aria-label="باز کردن منوی مرورگر"
            >
              <Menu className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 w-60 rounded-xl border border-[#D8E0EB] bg-white py-1.5 shadow-xl dark:border-[#2A3446] dark:bg-[#161D29]">
                {[
                  { icon: Plus, label: 'تب جدید', shortcut: 'Ctrl+T', action: () => handleNewTab('sepehr://newtab') },
                  { icon: EyeOff, label: 'تب ناشناس', shortcut: 'Ctrl+Shift+T', action: () => handleNewTab('sepehr://newtab', true) },
                  { icon: SlidersHorizontal, label: 'مرکز هوشمند DNS', action: () => navigateTab(activeTab.id, 'sepehr://dns') },
                  { icon: Monitor, label: 'ساخت نسخه ویندوز (.EXE)', action: () => navigateTab(activeTab.id, 'sepehr://windows') },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      item.action();
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-right text-xs text-[#0F172A] transition-colors hover:bg-[#F2F6FC] dark:text-[#F1F5F9] dark:hover:bg-[#1F293B]"
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8]" />
                      {item.label}
                    </span>
                    {item.shortcut && (
                      <span className="font-mono text-[10px] text-[#94A3B8]" dir="ltr">
                        {item.shortcut}
                      </span>
                    )}
                  </button>
                ))}

                <div className="my-1.5 border-t border-[#E5EAF2] dark:border-[#263042]" />

                {[
                  { icon: Bookmark, label: 'نشانک‌ها', action: () => navigateTab(activeTab.id, 'sepehr://bookmarks') },
                  { icon: History, label: 'تاریخچه', shortcut: 'Ctrl+H', action: () => navigateTab(activeTab.id, 'sepehr://history') },
                  { icon: Download, label: 'دانلودها', shortcut: 'Ctrl+J', action: () => navigateTab(activeTab.id, 'sepehr://downloads') },
                  { icon: Puzzle, label: 'افزونه‌ها و سپر سرعت', action: () => navigateTab(activeTab.id, 'sepehr://extensions') },
                  { icon: Search, label: 'جستجو در صفحه', shortcut: 'Ctrl+F', action: () => { setFindOpen(true); setTimeout(() => findInputRef.current?.focus(), 10); } },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      item.action();
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-right text-xs text-[#0F172A] transition-colors hover:bg-[#F2F6FC] dark:text-[#F1F5F9] dark:hover:bg-[#1F293B]"
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8]" />
                      {item.label}
                    </span>
                    {item.shortcut && (
                      <span className="font-mono text-[10px] text-[#94A3B8]" dir="ltr">
                        {item.shortcut}
                      </span>
                    )}
                  </button>
                ))}

                <div className="my-1.5 border-t border-[#E5EAF2] dark:border-[#263042]" />

                <button
                  type="button"
                  onClick={handleSleepInactiveTabs}
                  className="flex w-full items-center justify-between px-3.5 py-2 text-right text-xs text-[#0F172A] hover:bg-[#F2F6FC] dark:text-[#F1F5F9] dark:hover:bg-[#1F293B]"
                >
                  <span>خواباندن تب‌های غیرفعال</span>
                  <span className="text-[11px] text-[#64748B] tabular-nums">{tabs.length - 1} تب</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ showBookmarksBar: !settings.showBookmarksBar });
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-2 text-right text-xs text-[#0F172A] hover:bg-[#F2F6FC] dark:text-[#F1F5F9] dark:hover:bg-[#1F293B]"
                >
                  <span>نوار نشانک‌ها</span>
                  <span className="text-[11px] text-[#64748B]">
                    {settings.showBookmarksBar ? 'روشن' : 'خاموش'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigateTab(activeTab.id, 'sepehr://settings');
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-xs text-[#0F172A] hover:bg-[#F2F6FC] dark:text-[#F1F5F9] dark:hover:bg-[#1F293B]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8]" />
                  تنظیمات
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bookmarks Bar */}
      {settings.showBookmarksBar && (
        <nav
          aria-label="نوار نشانک‌ها"
          className="flex h-[34px] shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-[#E5EAF2] bg-[#FAFBFD] px-3 text-xs dark:border-[#1E2636] dark:bg-[#111722]"
        >
          <div className="flex items-center gap-1">
            {bookmarks.slice(0, 8).map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => navigateTab(activeTab.id, bm.url)}
                className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium text-[#334155] whitespace-nowrap transition-colors hover:bg-[#E9EEF6] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#1E2738] dark:hover:text-white"
              >
                <span
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[9px] font-bold text-white"
                  style={{ backgroundColor: bm.accentColor }}
                  aria-hidden="true"
                >
                  {bm.shortLabel.slice(0, 1)}
                </span>
                {bm.title}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-2 shrink-0 sm:flex">
            <button
              type="button"
              onClick={() => navigateTab(activeTab.id, 'sepehr://dns')}
              className="text-[11px] font-medium text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#4C9AFF]"
            >
              مرکز DNS
            </button>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
              ·
            </span>
            <button
              type="button"
              onClick={() => navigateTab(activeTab.id, 'sepehr://windows')}
              className="text-[11px] font-medium text-[#334155] hover:text-[#0B63CE] hover:underline whitespace-nowrap dark:text-[#CBD5E1] dark:hover:text-[#4C9AFF]"
            >
              نسخه ویندوز (.EXE)
            </button>
          </div>
        </nav>
      )}

      {/* Find-in-Page Bar */}
      {findOpen && (
        <form
          onSubmit={handleFindSubmit}
          className="flex shrink-0 items-center justify-end gap-2 border-b border-[#DCE3EE] bg-[#F4F7FC] px-4 py-1.5 dark:border-[#232C3D] dark:bg-[#161D29]"
        >
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="جستجو در این صفحه..."
            className="w-56 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1 text-xs text-[#0F172A] dark:border-[#334155] dark:bg-[#0F1520] dark:text-[#F8FAFC]"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0B63CE] px-3 py-1 text-xs font-medium text-white dark:bg-[#4C9AFF] dark:text-[#0B1220]"
          >
            بیاب
          </button>
          <button
            type="button"
            onClick={() => setFindOpen(false)}
            className="rounded p-1 text-[#64748B] hover:bg-[#E2E8F0] dark:hover:bg-[#222C3E]"
            aria-label="بستن جستجو"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* Main Viewport (Single or Split-View) */}
      <main
        className={`relative flex min-h-0 flex-1 overflow-hidden ${
          splitTab ? 'grid grid-cols-1 divide-y lg:grid-cols-2 lg:divide-x lg:divide-x-reverse lg:divide-y-0 divide-[#DCE3EE] dark:divide-[#232C3D]' : ''
        }`}
        style={settings.zoomPercent !== 100 ? { fontSize: `${settings.zoomPercent}%` } : undefined}
      >
        <div className="min-h-0 min-w-0 flex-1 overflow-auto">
          {renderTabContent(activeTab)}
        </div>

        {splitTab && (
          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5EAF2] bg-[#F4F7FC] px-3 py-1.5 text-xs dark:border-[#232C3D] dark:bg-[#131A26]">
              <span className="truncate font-medium text-[#334155] dark:text-[#CBD5E1]">
                نمای دوم: {splitTab.title}
              </span>
              <button
                type="button"
                onClick={() => setSplitTabId(null)}
                className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] dark:hover:bg-[#222C3E]"
                aria-label="بستن نمای دوم"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {renderTabContent(splitTab)}
            </div>
          </div>
        )}
      </main>

      {/* Transient Toast Notice */}
      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-medium text-white shadow-lg dark:bg-[#F1F5F9] dark:text-[#0F172A]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
