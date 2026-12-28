import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  Car,
  Sparkles,
  FileText,
  Settings,
  LogOut,
  ExternalLink,
  Database,
  Loader2,
  RefreshCw,
  Menu,
  X,
} from 'lucide-react';
import { SITE_CONFIG } from '../../../shared/siteConfig';
import type {
  AdminAuthStatusResponse,
  AdminUserInfo,
  AppSettings,
  CatalogAddon,
  CatalogArticle,
  CatalogTour,
  CatalogVehicle,
  DbMode,
} from '../../../shared/types';
import { useCatalog } from '../../context/CatalogContext';
import AdminAuthGate from './AdminAuthGate';
import AdminToursTab from './AdminToursTab';
import AdminVehiclesTab from './AdminVehiclesTab';
import AdminAddonsTab from './AdminAddonsTab';
import AdminArticlesTab from './AdminArticlesTab';
import AdminSettingsTab from './AdminSettingsTab';
import { NoticeBanner, type ToastNotice } from './AdminHelpers';

type AdminTab = 'tours' | 'rental' | 'addons' | 'articles' | 'settings';

interface AdminAppProps {
  onBackToSite: () => void;
}

export default function AdminApp({ onBackToSite }: AdminAppProps) {
  const { refreshCatalog } = useCatalog();

  // Auth token is kept strictly in React memory state (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUserInfo | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatusResponse | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [dbMode, setDbMode] = useState<DbMode>('memory');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const availableTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [];
  if (SITE_CONFIG.modules.tours) {
    availableTabs.push({ id: 'tours', label: 'Paket Tour', icon: <Compass className="h-4 w-4" /> });
  }
  if (SITE_CONFIG.modules.rental) {
    availableTabs.push({ id: 'rental', label: 'Armada Sewa', icon: <Car className="h-4 w-4" /> });
  }
  if (SITE_CONFIG.modules.addons) {
    availableTabs.push({ id: 'addons', label: 'Add-on VIP', icon: <Sparkles className="h-4 w-4" /> });
  }
  if (SITE_CONFIG.modules.articles) {
    availableTabs.push({ id: 'articles', label: 'Artikel', icon: <FileText className="h-4 w-4" /> });
  }
  if (SITE_CONFIG.modules.settings) {
    availableTabs.push({ id: 'settings', label: 'Pengaturan', icon: <Settings className="h-4 w-4" /> });
  }

  const [activeTab, setActiveTab] = useState<AdminTab>(availableTabs[0]?.id ?? 'settings');

  const [tours, setTours] = useState<CatalogTour[]>([]);
  const [vehicles, setVehicles] = useState<CatalogVehicle[]>([]);
  const [addons, setAddons] = useState<CatalogAddon[]>([]);
  const [articles, setArticles] = useState<CatalogArticle[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    brandName: SITE_CONFIG.brandName,
    adminWhatsapp: SITE_CONFIG.defaultAdminWhatsapp,
    usdToIdrRate: SITE_CONFIG.defaultUsdToIdrRate,
    globalDiscountPercent: 0,
  });

  const [loadingData, setLoadingData] = useState(false);
  const [notice, setNotice] = useState<ToastNotice | null>(null);

  const fetchAuthStatus = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const res = await fetch('/api/admin/auth/status', { cache: 'no-store' });
      const data = (await res.json()) as AdminAuthStatusResponse;
      setAuthStatus(data);
      setDbMode(data.dbMode);
    } catch {
      setAuthStatus({
        hasAdmin: false,
        envPasswordConfigured: false,
        setupLocked: true,
        dbMode: 'memory',
        authenticated: false,
        user: null,
      });
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setUser(null);
    setNotice({ type: 'error', message: 'Sesi Anda telah berakhir. Silakan login kembali.' });
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const loadAdminData = useCallback(
    async (activeToken: string, syncStorefront = false) => {
      setLoadingData(true);
      try {
        const headers = { Authorization: `Bearer ${activeToken}` };
        const requests: Promise<void>[] = [];

        if (SITE_CONFIG.modules.tours) {
          requests.push(
            fetch('/api/admin/tours', { headers, cache: 'no-store' }).then(async (r) => {
              if (r.status === 401) throw new Error('UNAUTHORIZED');
              if (!r.ok) return;
              const d = (await r.json()) as { tours?: CatalogTour[]; dbMode?: DbMode };
              if (Array.isArray(d.tours)) setTours(d.tours);
              if (d.dbMode) setDbMode(d.dbMode);
            })
          );
        }

        if (SITE_CONFIG.modules.rental) {
          requests.push(
            fetch('/api/admin/vehicles', { headers, cache: 'no-store' }).then(async (r) => {
              if (r.status === 401) throw new Error('UNAUTHORIZED');
              if (!r.ok) return;
              const d = (await r.json()) as { vehicles?: CatalogVehicle[] };
              if (Array.isArray(d.vehicles)) setVehicles(d.vehicles);
            })
          );
        }

        if (SITE_CONFIG.modules.addons) {
          requests.push(
            fetch('/api/admin/addons', { headers, cache: 'no-store' }).then(async (r) => {
              if (r.status === 401) throw new Error('UNAUTHORIZED');
              if (!r.ok) return;
              const d = (await r.json()) as { addons?: CatalogAddon[] };
              if (Array.isArray(d.addons)) setAddons(d.addons);
            })
          );
        }

        if (SITE_CONFIG.modules.articles) {
          requests.push(
            fetch('/api/admin/articles', { headers, cache: 'no-store' }).then(async (r) => {
              if (r.status === 401) throw new Error('UNAUTHORIZED');
              if (!r.ok) return;
              const d = (await r.json()) as { articles?: CatalogArticle[] };
              if (Array.isArray(d.articles)) setArticles(d.articles);
            })
          );
        }

        if (SITE_CONFIG.modules.settings) {
          requests.push(
            fetch('/api/admin/settings', { headers, cache: 'no-store' }).then(async (r) => {
              if (r.status === 401) throw new Error('UNAUTHORIZED');
              if (!r.ok) return;
              const d = (await r.json()) as { settings?: AppSettings; dbMode?: DbMode };
              if (d.settings) setSettings(d.settings);
              if (d.dbMode) setDbMode(d.dbMode);
            })
          );
        }

        await Promise.all(requests);
        if (syncStorefront) {
          await refreshCatalog();
        }
      } catch (err) {
        if (err instanceof Error && err.message === 'UNAUTHORIZED') {
          handleUnauthorized();
        } else {
          setNotice({ type: 'error', message: 'Gagal memuat data admin dari server.' });
        }
      } finally {
        setLoadingData(false);
      }
    },
    [handleUnauthorized, refreshCatalog]
  );

  const handleAuthenticated = (newToken: string, newUser: AdminUserInfo, mode: DbMode) => {
    setToken(newToken);
    setUser(newUser);
    setDbMode(mode);
    setNotice(null);
    void loadAdminData(newToken, false);
  };

  const handleLogout = async () => {
    const currentToken = token;
    setToken(null);
    setUser(null);
    setNotice(null);
    if (currentToken) {
      try {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    void fetchAuthStatus();
  };

  const getTabCount = (tabId: AdminTab): number | null => {
    if (tabId === 'tours') return tours.length;
    if (tabId === 'rental') return vehicles.length;
    if (tabId === 'addons') return addons.length;
    if (tabId === 'articles') return articles.length;
    return null;
  };

  const currentTabMeta = availableTabs.find((t) => t.id === activeTab);

  if (checkingAuth && !token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memeriksa status sesi admin...
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <AdminAuthGate
        status={
          authStatus ?? {
            hasAdmin: false,
            envPasswordConfigured: false,
            setupLocked: false,
            dbMode,
            authenticated: false,
            user: null,
          }
        }
        onAuthenticated={handleAuthenticated}
        onBackToSite={onBackToSite}
      />
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow-sm"
            style={{ backgroundColor: SITE_CONFIG.adminAccentColor }}
          >
            {SITE_CONFIG.bookingPrefix}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-900">
              {settings.brandName}
            </div>
            <div className="truncate text-[11px] text-slate-500">
              {SITE_CONFIG.adminSubtitle} · {user.username}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Buttons on Left */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu Admin">
        <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Menu Manajemen
        </div>
        {availableTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = getTabCount(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setNotice(null);
                setMobileSidebarOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-sky-50 text-sky-800 shadow-xs ring-1 ring-sky-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
              style={isActive ? { color: SITE_CONFIG.adminAccentColor } : undefined}
            >
              <span className="flex items-center gap-2.5">
                {tab.icon}
                <span>{tab.label}</span>
              </span>
              {count !== null && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    isActive
                      ? 'bg-white text-sky-800 ring-1 ring-sky-200'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}

        {settings.globalDiscountPercent > 0 && (
          <div className="mx-1 mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
            <span className="font-semibold">Diskon Global Aktif:</span>{' '}
            <span className="font-mono font-bold">{settings.globalDiscountPercent}%</span>
          </div>
        )}
      </nav>

      {/* Bottom Footer Actions */}
      <div className="space-y-2 border-t border-slate-200 p-3">
        <div
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
            dbMode === 'd1'
              ? 'border-sky-200 bg-sky-50 text-sky-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <Database className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{dbMode === 'd1' ? 'Cloudflare D1' : 'Memory Fallback'}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Website</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative flex w-64 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                {currentTabMeta?.label ?? 'Dashboard Admin'}
              </h1>
              <p className="truncate text-[11px] text-slate-500">
                Kelola katalog, diskon, artikel, dan pengaturan {settings.brandName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAdminData(token, true)}
            disabled={loadingData}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            title="Muat ulang data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6 sm:px-6">
          <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

          {activeTab === 'tours' && SITE_CONFIG.modules.tours && (
            <AdminToursTab
              token={token}
              tours={tours}
              usdToIdrRate={settings.usdToIdrRate}
              globalDiscountPercent={settings.globalDiscountPercent}
              onReload={() => loadAdminData(token, true)}
              onNotice={setNotice}
              onUnauthorized={handleUnauthorized}
            />
          )}

          {activeTab === 'rental' && SITE_CONFIG.modules.rental && (
            <AdminVehiclesTab
              token={token}
              vehicles={vehicles}
              onReload={() => loadAdminData(token, true)}
              onNotice={setNotice}
              onUnauthorized={handleUnauthorized}
            />
          )}

          {activeTab === 'addons' && SITE_CONFIG.modules.addons && (
            <AdminAddonsTab
              token={token}
              addons={addons}
              usdToIdrRate={settings.usdToIdrRate}
              onReload={() => loadAdminData(token, true)}
              onNotice={setNotice}
              onUnauthorized={handleUnauthorized}
            />
          )}

          {activeTab === 'articles' && SITE_CONFIG.modules.articles && (
            <AdminArticlesTab
              token={token}
              articles={articles}
              onReload={() => loadAdminData(token, true)}
              onNotice={setNotice}
              onUnauthorized={handleUnauthorized}
            />
          )}

          {activeTab === 'settings' && SITE_CONFIG.modules.settings && (
            <AdminSettingsTab
              token={token}
              settings={settings}
              dbMode={dbMode}
              onReload={() => loadAdminData(token, true)}
              onNotice={setNotice}
              onUnauthorized={handleUnauthorized}
            />
          )}
        </main>
      </div>
    </div>
  );
}
