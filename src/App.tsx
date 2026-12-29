import React, { Component, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type {
  Article,
  BenefactorPartner,
  CommitteeMember,
  DeityRecord,
  FestivalEvent,
  HistoryMilestone,
  MediaCollection,
  MediaItem,
  SacPhongRecord,
  SiteSettings,
  StaffAccount,
} from './types.ts';
import { auth, logOut, testConnection } from './lib/firebase.ts';
import {
  DEFAULT_SITE_SETTINGS,
  fetchPublicArticles,
  fetchPublicBenefactors,
  fetchPublicCollections,
  fetchPublicCommitteeMembers,
  fetchPublicDeityRecords,
  fetchPublicFestivals,
  fetchPublicHistoryMilestones,
  fetchPublicMediaItems,
  fetchPublicSacPhongRecords,
  fetchSiteSettings,
  resolveStaffAccountOnLogin,
} from './lib/db.ts';
import { SiteHeader } from './components/SiteHeader.tsx';
import { SiteFooter } from './components/SiteFooter.tsx';
import { MediaLightboxModal } from './components/MediaLightboxModal.tsx';
import { GlobalSearchModal } from './components/GlobalSearchModal.tsx';
import { GuestIdentityProvider } from './lib/guestProfile.tsx';
import { HomePage } from './pages/public/HomePage.tsx';
import { AboutPage } from './pages/public/AboutPage.tsx';
import { HistoryPage } from './pages/public/HistoryPage.tsx';
import { DeityPage } from './pages/public/DeityPage.tsx';
import { SacPhongPage } from './pages/public/SacPhongPage.tsx';
import { FestivalsPage } from './pages/public/FestivalsPage.tsx';
import { NewsPage } from './pages/public/NewsPage.tsx';
import { LibraryPage } from './pages/public/LibraryPage.tsx';
import { ContactPage } from './pages/public/ContactPage.tsx';
import { AdminLoginPage } from './pages/admin/AdminLoginPage.tsx';
import { AdminLayout } from './pages/admin/AdminLayout.tsx';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F3EA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFFFF] border border-[#DFD3BF] rounded-sm p-8 text-center space-y-4 shadow-sm">
            <h1 className="font-serif-heritage text-2xl font-semibold text-[#5E1B16]">
              Đình Thần Mỹ Thọ
            </h1>
            <p className="text-sm text-[#624E42] leading-relaxed">
              Trang hiện gặp sự cố hiển thị ngoài ý muốn. Quý vị vui lòng tải lại trang hoặc quay về trang chủ.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.history.pushState({}, '', '/');
                window.location.reload();
              }}
              className="px-6 py-2.5 rounded-sm bg-[#5E1B16] hover:bg-[#7A281E] text-[#FFFFFF] text-sm font-medium transition-colors"
            >
              Tải lại trang chủ
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Trang chủ',
  '/gioi-thieu': 'Giới thiệu',
  '/lich-su': 'Lịch sử đình',
  '/than-tich-tho-tu': 'Thần tích & thờ tự',
  '/than-tich': 'Thần tích & thờ tự',
  '/sac-phong-tu-lieu': 'Sắc phong & tư liệu cổ',
  '/sac-phong': 'Sắc phong & tư liệu cổ',
  '/le-hoi': 'Lễ hội & sự kiện',
  '/tin-tuc': 'Tin tức hoạt động',
  '/thu-vien': 'Thư viện tư liệu số',
  '/lien-he': 'Liên hệ & Đóng góp tư liệu',
  '/admin/login': 'Đăng nhập Quản trị',
  '/admin': 'Hệ thống Quản trị & Lưu trữ',
};

function AppShell() {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const [publicLoading, setPublicLoading] = useState<boolean>(true);
  const [publicError, setPublicError] = useState<string>('');
  const [milestones, setMilestones] = useState<HistoryMilestone[]>([]);
  const [deityRecords, setDeityRecords] = useState<DeityRecord[]>([]);
  const [sacPhongList, setSacPhongList] = useState<SacPhongRecord[]>([]);
  const [festivals, setFestivals] = useState<FestivalEvent[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [collections, setCollections] = useState<MediaCollection[]>([]);
  const [committeeMembers, setCommitteeMembers] = useState<CommitteeMember[]>([]);
  const [benefactors, setBenefactors] = useState<BenefactorPartner[]>([]);

  // Global search & deep-link selection state
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedSacPhongId, setSelectedSacPhongId] = useState<string | null>(null);
  const deepLinkHandledRef = useRef(false);
  const pendingMediaIdRef = useRef<string | null>(null);

  // Lightbox with Prev/Next support
  const [lightboxList, setLightboxList] = useState<MediaItem[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number>(-1);

  const openMedia = useCallback((item: MediaItem, list?: MediaItem[]) => {
    const activeList = list && list.length > 0 ? list : [item];
    const foundIdx = activeList.findIndex((m) =>
      m.id && item.id ? m.id === item.id : m.fileUrl === item.fileUrl && m.title === item.title
    );
    setLightboxList(activeList);
    setLightboxIndex(foundIdx >= 0 ? foundIdx : 0);
  }, []);

  const closeMedia = useCallback(() => {
    setLightboxIndex(-1);
    setLightboxList([]);
  }, []);

  const selectedMedia = lightboxIndex >= 0 ? lightboxList[lightboxIndex] || null : null;

  // Admin auth state
  const [authReady, setAuthReady] = useState(false);
  const [staffUser, setStaffUser] = useState<StaffAccount | null>(null);

  const navigate = useCallback(
    (path: string) => {
      const clean = path.startsWith('/') ? path : `/${path}`;
      if (clean !== currentPath) {
        window.history.pushState({}, '', clean);
        setCurrentPath(clean);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentPath]
  );

  useEffect(() => {
    const handlePop = () => setCurrentPath(window.location.pathname || '/');
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  // Keyboard shortcut Ctrl/Cmd+K for global search on public pages
  useEffect(() => {
    if (currentPath.startsWith('/admin')) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentPath]);

  const loadPublicPortalData = useCallback(async () => {
    setPublicLoading(true);
    setPublicError('');
    try {
      const [s, his, dei, sp, fes, art, med, col, com, ben] = await Promise.all([
        fetchSiteSettings(),
        fetchPublicHistoryMilestones().catch(() => []),
        fetchPublicDeityRecords().catch(() => []),
        fetchPublicSacPhongRecords().catch(() => []),
        fetchPublicFestivals().catch(() => []),
        fetchPublicArticles(40).catch(() => []),
        fetchPublicMediaItems(120).catch(() => []),
        fetchPublicCollections().catch(() => []),
        fetchPublicCommitteeMembers().catch(() => []),
        fetchPublicBenefactors().catch(() => []),
      ]);
      setSettings(s);
      setMilestones(his);
      setDeityRecords(dei);
      setSacPhongList(sp);
      setFestivals(fes);
      setArticles(art);
      setMediaItems(med);
      setCollections(col);
      setCommitteeMembers(com);
      setBenefactors(ben);
    } catch {
      setPublicError('Không thể tải dữ liệu từ hệ thống. Quý vị vui lòng thử tải lại trang.');
    } finally {
      setPublicLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    loadPublicPortalData();
  }, [loadPublicPortalData]);

  // Parse shared deep-link query params once on initial load
  useEffect(() => {
    if (deepLinkHandledRef.current || currentPath.startsWith('/admin')) return;
    deepLinkHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const articleId = params.get('bai-viet');
    const eventId = params.get('su-kien');
    const sacPhongId = params.get('tu-lieu');
    const mediaId = params.get('media');
    if (articleId) {
      setSelectedArticleId(articleId);
      if (currentPath !== '/tin-tuc') {
        window.history.replaceState({}, '', `/tin-tuc${window.location.search}`);
        setCurrentPath('/tin-tuc');
      }
    } else if (eventId) {
      setSelectedEventId(eventId);
      if (currentPath !== '/le-hoi') {
        window.history.replaceState({}, '', `/le-hoi${window.location.search}`);
        setCurrentPath('/le-hoi');
      }
    } else if (sacPhongId) {
      setSelectedSacPhongId(sacPhongId);
      if (currentPath !== '/sac-phong-tu-lieu' && currentPath !== '/sac-phong') {
        window.history.replaceState({}, '', `/sac-phong-tu-lieu${window.location.search}`);
        setCurrentPath('/sac-phong-tu-lieu');
      }
    } else if (mediaId) {
      pendingMediaIdRef.current = mediaId;
    }
  }, [currentPath]);

  // Open media lightbox once mediaItems finish loading for ?media= deep link
  useEffect(() => {
    const mediaId = pendingMediaIdRef.current;
    if (!mediaId || mediaItems.length === 0) return;
    const found = mediaItems.find((m) => m.id === mediaId);
    pendingMediaIdRef.current = null;
    if (found) {
      openMedia(found, mediaItems);
    }
  }, [mediaItems, openMedia]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser || !fbUser.emailVerified) {
        setStaffUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const res = await resolveStaffAccountOnLogin(fbUser);
        if (res.state === 'active') {
          setStaffUser(res.account);
        } else {
          setStaffUser(null);
        }
      } catch {
        setStaffUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Dynamic SEO Document Title & Meta
  useEffect(() => {
    const prefix = ROUTE_TITLES[currentPath] || 'Trang chủ';
    document.title =
      currentPath === '/'
        ? settings.seoTitle || `${settings.siteName} – Di tích lịch sử – văn hóa và tín ngưỡng truyền thống`
        : `${prefix} | ${settings.siteName}`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && settings.seoDescription) {
      metaDesc.setAttribute('content', settings.seoDescription);
    }
  }, [currentPath, settings]);

  // Admin route handling (100% preserved)
  if (currentPath === '/admin/login') {
    if (authReady && staffUser) {
      return (
        <AdminLayout
          currentUser={staffUser}
          settings={settings}
          onSettingsUpdated={(next) => setSettings(next)}
          onNavigatePublic={(p) => {
            loadPublicPortalData();
            navigate(p);
          }}
          onLogout={async () => {
            await logOut();
            setStaffUser(null);
            navigate('/admin/login');
          }}
        />
      );
    }
    return (
      <AdminLoginPage
        settings={settings}
        onNavigate={navigate}
        onLoginSuccess={(acc) => {
          setStaffUser(acc);
          navigate('/admin');
        }}
      />
    );
  }

  if (currentPath.startsWith('/admin')) {
    if (!authReady) {
      return (
        <div className="min-h-screen bg-[#F8F3EA] flex items-center justify-center p-6 text-sm text-[#624E42]">
          Đang kiểm tra phiên đăng nhập quản trị...
        </div>
      );
    }
    if (!staffUser) {
      return (
        <AdminLoginPage
          settings={settings}
          onNavigate={navigate}
          onLoginSuccess={(acc) => {
            setStaffUser(acc);
            navigate('/admin');
          }}
        />
      );
    }
    return (
      <AdminLayout
        currentUser={staffUser}
        settings={settings}
        onSettingsUpdated={(next) => setSettings(next)}
        onNavigatePublic={(p) => {
          loadPublicPortalData();
          navigate(p);
        }}
        onLogout={async () => {
          await logOut();
          setStaffUser(null);
          navigate('/admin/login');
        }}
      />
    );
  }

  // Public Website Routes (preserving legacy aliases /than-tich & /sac-phong)
  const renderPublicPage = () => {
    switch (currentPath) {
      case '/gioi-thieu':
        return (
          <AboutPage
            settings={settings}
            committeeMembers={committeeMembers}
            benefactors={benefactors}
            mediaItems={mediaItems}
            loading={publicLoading}
            onSelectMedia={openMedia}
            onNavigate={navigate}
          />
        );
      case '/lich-su':
        return (
          <HistoryPage
            milestones={milestones}
            mediaItems={mediaItems}
            loading={publicLoading}
            onSelectMedia={openMedia}
            onNavigate={navigate}
          />
        );
      case '/than-tich-tho-tu':
      case '/than-tich':
        return (
          <DeityPage
            records={deityRecords}
            mediaItems={mediaItems}
            loading={publicLoading}
            onSelectMedia={openMedia}
            onNavigate={navigate}
          />
        );
      case '/sac-phong-tu-lieu':
      case '/sac-phong':
        return (
          <SacPhongPage
            records={sacPhongList}
            mediaItems={mediaItems}
            loading={publicLoading}
            initialSelectedId={selectedSacPhongId}
            onClearInitialSelected={() => setSelectedSacPhongId(null)}
            onSelectMedia={openMedia}
            onNavigate={navigate}
          />
        );
      case '/le-hoi':
        return (
          <FestivalsPage
            festivals={festivals}
            mediaItems={mediaItems}
            articles={articles}
            loading={publicLoading}
            initialSelectedId={selectedEventId}
            onClearInitialSelected={() => setSelectedEventId(null)}
            onSelectMedia={openMedia}
            onSelectArticle={(id) => {
              setSelectedArticleId(id);
              navigate('/tin-tuc');
            }}
            onNavigate={navigate}
          />
        );
      case '/tin-tuc':
        return (
          <NewsPage
            articles={articles}
            festivals={festivals}
            mediaItems={mediaItems}
            loading={publicLoading}
            initialSelectedId={selectedArticleId}
            onClearInitialSelected={() => setSelectedArticleId(null)}
            onSelectEvent={(id) => {
              setSelectedEventId(id);
              navigate('/le-hoi');
            }}
            onSelectMedia={openMedia}
            onNavigate={navigate}
          />
        );
      case '/thu-vien':
        return (
          <LibraryPage
            mediaItems={mediaItems}
            collections={collections}
            festivals={festivals}
            loading={publicLoading}
            onSelectMedia={openMedia}
            onNavigate={navigate}
          />
        );
      case '/lien-he':
        return (
          <ContactPage
            settings={settings}
            committeeMembers={committeeMembers}
            onNavigate={navigate}
          />
        );
      case '/':
      default:
        return (
          <HomePage
            settings={settings}
            milestones={milestones}
            deityRecords={deityRecords}
            festivals={festivals}
            articles={articles}
            mediaItems={mediaItems}
            sacPhongList={sacPhongList}
            loading={publicLoading}
            onNavigate={navigate}
            onSelectArticle={(id) => {
              setSelectedArticleId(id);
              navigate('/tin-tuc');
            }}
            onSelectEvent={(id) => {
              setSelectedEventId(id);
              navigate('/le-hoi');
            }}
            onSelectSacPhong={(id) => {
              setSelectedSacPhongId(id);
              navigate('/sac-phong-tu-lieu');
            }}
            onSelectMedia={openMedia}
          />
        );
    }
  };

  return (
    <GuestIdentityProvider staffUser={staffUser}>
      <div className="min-h-screen flex flex-col bg-[#F8F3EA] text-[#2B1F19]">
      <SiteHeader
        currentPath={currentPath}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        settings={settings}
      />

      {publicError && (
        <div className="bg-[#FFFFFF] border-b border-[#B88A3B] px-4 py-3 text-center text-xs text-[#5E1B16]">
          <span>{publicError} </span>
          <button
            type="button"
            onClick={loadPublicPortalData}
            className="underline font-semibold ml-2 hover:text-[#7A281E]"
          >
            Thử lại
          </button>
        </div>
      )}

      <main className="flex-1">{renderPublicPage()}</main>

      <SiteFooter onNavigate={navigate} settings={settings} />

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        articles={articles}
        festivals={festivals}
        sacPhongList={sacPhongList}
        deityRecords={deityRecords}
        milestones={milestones}
        mediaItems={mediaItems}
        onNavigate={navigate}
        onSelectArticle={setSelectedArticleId}
        onSelectEvent={setSelectedEventId}
        onSelectSacPhong={setSelectedSacPhongId}
        onSelectMedia={openMedia}
      />

      {selectedMedia && (
        <MediaLightboxModal
          item={selectedMedia}
          onClose={closeMedia}
          currentIndex={lightboxIndex}
          totalCount={lightboxList.length}
          onPrev={
            lightboxList.length > 1
              ? () => setLightboxIndex((idx) => (idx - 1 + lightboxList.length) % lightboxList.length)
              : undefined
          }
          onNext={
            lightboxList.length > 1
              ? () => setLightboxIndex((idx) => (idx + 1) % lightboxList.length)
              : undefined
          }
          onSelectEvent={(id) => {
            closeMedia();
            setSelectedEventId(id);
            navigate('/le-hoi');
          }}
        />
      )}
      </div>
    </GuestIdentityProvider>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppShell />
    </AppErrorBoundary>
  );
}
