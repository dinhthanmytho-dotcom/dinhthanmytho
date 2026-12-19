import React, { Component, useEffect, useState } from 'react';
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
        <div className="min-h-screen bg-[#F5EBD6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FBF8F0] border border-[#D7B875] rounded-lg p-6 text-center space-y-4">
            <h1 className="font-serif-heritage text-2xl font-bold text-[#7D1F25]">
              Đình Thần Mỹ Thọ
            </h1>
            <p className="text-sm text-[#493326] leading-relaxed">
              Trang hiện gặp sự cố hiển thị ngoài ý muốn. Quý vị vui lòng tải lại trang hoặc quay về trang chủ.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.history.pushState({}, '', '/');
                window.location.reload();
              }}
              className="px-5 py-2.5 rounded bg-[#7D1F25] text-[#FBF8F0] text-sm font-medium"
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
  '/gioi-thieu': 'Giới thiệu di sản',
  '/lich-su': 'Lịch sử hình thành',
  '/than-tich': 'Thần tích – Thờ tự',
  '/sac-phong': 'Sắc phong – Tư liệu cổ',
  '/le-hoi': 'Lễ hội – Sự kiện',
  '/tin-tuc': 'Tin tức – Hoạt động',
  '/thu-vien': 'Thư viện tư liệu số',
  '/lien-he': 'Liên hệ & Đóng góp tư liệu',
  '/admin/login': 'Đăng nhập Quản trị',
  '/admin': 'Hệ thống Quản trị & Lưu trữ',
};

function AppShell() {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const [publicLoading, setPublicLoading] = useState<boolean>(true);
  const [milestones, setMilestones] = useState<HistoryMilestone[]>([]);
  const [deityRecords, setDeityRecords] = useState<DeityRecord[]>([]);
  const [sacPhongList, setSacPhongList] = useState<SacPhongRecord[]>([]);
  const [festivals, setFestivals] = useState<FestivalEvent[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [collections, setCollections] = useState<MediaCollection[]>([]);
  const [committeeMembers, setCommitteeMembers] = useState<CommitteeMember[]>([]);
  const [benefactors, setBenefactors] = useState<BenefactorPartner[]>([]);

  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);

  // Admin auth state
  const [authReady, setAuthReady] = useState(false);
  const [staffUser, setStaffUser] = useState<StaffAccount | null>(null);

  const navigate = (path: string) => {
    const clean = path.startsWith('/') ? path : `/${path}`;
    if (clean !== currentPath) {
      window.history.pushState({}, '', clean);
      setCurrentPath(clean);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handlePop = () => setCurrentPath(window.location.pathname || '/');
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const loadPublicPortalData = async () => {
    setPublicLoading(true);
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
    } finally {
      setPublicLoading(false);
    }
  };

  useEffect(() => {
    testConnection();
    loadPublicPortalData();
  }, []);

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
        ? settings.seoTitle || `${settings.siteName} – Di sản Văn hóa & Tư liệu số Đồng Tháp`
        : `${prefix} | ${settings.siteName}`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && settings.seoDescription) {
      metaDesc.setAttribute('content', settings.seoDescription);
    }
  }, [currentPath, settings]);

  // Admin route handling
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
        <div className="min-h-screen bg-[#F5EBD6] flex items-center justify-center p-6 text-sm text-[#493326]">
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

  // Public Website Routes
  const renderPublicPage = () => {
    switch (currentPath) {
      case '/gioi-thieu':
        return (
          <AboutPage
            settings={settings}
            committeeMembers={committeeMembers}
            benefactors={benefactors}
            loading={publicLoading}
            onNavigate={navigate}
          />
        );
      case '/lich-su':
        return <HistoryPage milestones={milestones} loading={publicLoading} onNavigate={navigate} />;
      case '/than-tich':
        return <DeityPage records={deityRecords} loading={publicLoading} onNavigate={navigate} />;
      case '/sac-phong':
        return <SacPhongPage records={sacPhongList} loading={publicLoading} onNavigate={navigate} />;
      case '/le-hoi':
        return (
          <FestivalsPage
            festivals={festivals}
            mediaItems={mediaItems}
            articles={articles}
            loading={publicLoading}
            onSelectMedia={setSelectedMedia}
            onNavigate={navigate}
          />
        );
      case '/tin-tuc':
        return <NewsPage articles={articles} loading={publicLoading} />;
      case '/thu-vien':
        return (
          <LibraryPage
            mediaItems={mediaItems}
            collections={collections}
            festivals={festivals}
            loading={publicLoading}
            onSelectMedia={setSelectedMedia}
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
            festivals={festivals}
            articles={articles}
            mediaItems={mediaItems}
            sacPhongList={sacPhongList}
            onNavigate={navigate}
            onSelectMedia={setSelectedMedia}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F0] text-[#332A23]">
      <SiteHeader currentPath={currentPath} onNavigate={navigate} settings={settings} />
      <main className="flex-1">{renderPublicPage()}</main>
      <SiteFooter onNavigate={navigate} settings={settings} />
      {selectedMedia && (
        <MediaLightboxModal item={selectedMedia} onClose={() => setSelectedMedia(null)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppShell />
    </AppErrorBoundary>
  );
}
