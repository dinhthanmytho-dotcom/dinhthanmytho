import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  DatabaseBackup,
  ExternalLink,
  FileCheck,
  FileText,
  FolderTree,
  HeartHandshake,
  History,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  RefreshCw,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { InternalNotification, SiteSettings, StaffAccount, StaffRole } from '../../types.ts';
import { ROLE_LABELS } from '../../types.ts';
import {
  AUTHENTIC_TEMPLE_IMAGES,
  fetchNotifications,
  fetchReadNotificationIds,
  markNotificationRead,
} from '../../lib/db.ts';
import { formatTimestampVi } from '../../lib/errorMessages.ts';
import { DashboardView } from './DashboardView.tsx';
import { ArticlesManager } from './ArticlesManager.tsx';
import { HeritageManager } from './HeritageManager.tsx';
import { CategoriesManager, FestivalsManager } from './FestivalsCategoriesManager.tsx';
import { MediaArchiveManager } from './MediaArchiveManager.tsx';
import { SubmissionsReviewManager } from './SubmissionsReviewManager.tsx';
import { RolesManager, UsersManager } from './UsersRolesManager.tsx';
import {
  ActivityLogsView,
  BackupRestoreView,
  UserGuideView,
  WebsiteSettingsView,
} from './LogsBackupSettingsGuide.tsx';
import { BenefactorsManager, CommitteeManager } from './CommitteeBenefactorsManager.tsx';
import { MissingImagesRecoveryView } from './MissingImagesRecoveryView.tsx';

export type AdminTabKey =
  | 'dashboard'
  | 'articles'
  | 'news'
  | 'history'
  | 'deity'
  | 'sacphong'
  | 'festivals'
  | 'committee'
  | 'benefactors'
  | 'images'
  | 'videos'
  | 'documents'
  | 'categories'
  | 'submissions'
  | 'users'
  | 'roles'
  | 'logs'
  | 'backup'
  | 'recovery'
  | 'settings'
  | 'guide';

interface MenuItem {
  key: AdminTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles: StaffRole[];
}

const ADMIN_MENU_ITEMS: MenuItem[] = [
  {
    key: 'dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist', 'contributor'],
  },
  {
    key: 'articles',
    label: 'Bài viết',
    icon: FileText,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'contributor'],
  },
  {
    key: 'news',
    label: 'Tin tức – Thông báo',
    icon: Newspaper,
    allowedRoles: ['super_admin', 'management_board', 'editor'],
  },
  {
    key: 'history',
    label: 'Lịch sử đình',
    icon: History,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist'],
  },
  {
    key: 'deity',
    label: 'Thần tích – Thờ tự',
    icon: Sparkles,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist'],
  },
  {
    key: 'sacphong',
    label: 'Sắc phong – Tư liệu cổ',
    icon: ScrollText,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist'],
  },
  {
    key: 'festivals',
    label: 'Lễ hội – Sự kiện',
    icon: Calendar,
    allowedRoles: ['super_admin', 'management_board', 'editor'],
  },
  {
    key: 'committee',
    label: 'Ban Tế tự qua nhiệm kỳ',
    icon: UserCheck,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist'],
  },
  {
    key: 'benefactors',
    label: 'Mạnh thường quân & Liên kết',
    icon: HeartHandshake,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist'],
  },
  {
    key: 'images',
    label: 'Thư viện Hình ảnh',
    icon: ImageIcon,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist', 'contributor'],
  },
  {
    key: 'videos',
    label: 'Thư viện Video',
    icon: Video,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist', 'contributor'],
  },
  {
    key: 'documents',
    label: 'Tài liệu số',
    icon: FileCheck,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist', 'contributor'],
  },
  {
    key: 'categories',
    label: 'Danh mục',
    icon: FolderTree,
    allowedRoles: ['super_admin', 'management_board'],
  },
  {
    key: 'submissions',
    label: 'Đóng góp từ cộng đồng',
    icon: Inbox,
    allowedRoles: ['super_admin', 'management_board', 'archivist'],
  },
  {
    key: 'users',
    label: 'Người dùng',
    icon: Users,
    allowedRoles: ['super_admin', 'management_board'],
  },
  {
    key: 'roles',
    label: 'Phân quyền',
    icon: Shield,
    allowedRoles: ['super_admin'],
  },
  {
    key: 'logs',
    label: 'Nhật ký hoạt động',
    icon: FileText,
    allowedRoles: ['super_admin', 'management_board'],
  },
  {
    key: 'backup',
    label: 'Sao lưu & Phục hồi',
    icon: DatabaseBackup,
    allowedRoles: ['super_admin'],
  },
  {
    key: 'recovery',
    label: 'Khôi phục ảnh bị mất',
    icon: RefreshCw,
    allowedRoles: ['super_admin', 'management_board'],
  },
  {
    key: 'settings',
    label: 'Cấu hình Website',
    icon: Settings,
    allowedRoles: ['super_admin', 'management_board'],
  },
  {
    key: 'guide',
    label: 'Hướng dẫn sử dụng',
    icon: BookOpen,
    allowedRoles: ['super_admin', 'management_board', 'editor', 'archivist', 'contributor'],
  },
];

export function AdminLayout({
  currentUser,
  settings,
  onSettingsUpdated,
  onNavigatePublic,
  onLogout,
}: {
  currentUser: StaffAccount;
  settings: SiteSettings;
  onSettingsUpdated: (next: SiteSettings) => void;
  onNavigatePublic: (path: string) => void;
  onLogout: () => void;
}) {
  const [activeTab, setActiveTab] = useState<AdminTabKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [notifications, setNotifications] = useState<InternalNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleMenu = ADMIN_MENU_ITEMS.filter((item) => item.allowedRoles.includes(currentUser.role));

  const loadNotifs = async () => {
    try {
      const [notifs, reads] = await Promise.all([
        fetchNotifications(25),
        fetchReadNotificationIds(currentUser.uid),
      ]);
      setNotifications(notifs);
      setReadIds(reads);
    } catch {
      // Non-critical notifications poll
    }
  };

  useEffect(() => {
    loadNotifs();
  }, [currentUser.uid]);

  const unreadCount = notifications.filter((n) => n.id && !readIds.has(n.id)).length;

  const handleNotificationClick = async (n: InternalNotification) => {
    if (n.id && !readIds.has(n.id)) {
      await markNotificationRead(currentUser.uid, n.id).catch(() => {});
      setReadIds((prev) => new Set([...prev, n.id!]));
    }
    if (n.targetTab) {
      const target = visibleMenu.find((m) => m.key === n.targetTab);
      if (target) setActiveTab(target.key);
    }
    setNotifOpen(false);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView currentUser={currentUser} onSelectTab={(tab) => setActiveTab(tab as AdminTabKey)} />;
      case 'articles':
        return <ArticlesManager currentUser={currentUser} mode="articles" />;
      case 'news':
        return <ArticlesManager currentUser={currentUser} mode="news" />;
      case 'history':
        return <HeritageManager currentUser={currentUser} section="history" />;
      case 'deity':
        return <HeritageManager currentUser={currentUser} section="deity" />;
      case 'sacphong':
        return <HeritageManager currentUser={currentUser} section="sacphong" />;
      case 'festivals':
        return <FestivalsManager currentUser={currentUser} />;
      case 'committee':
        return <CommitteeManager currentUser={currentUser} />;
      case 'benefactors':
        return <BenefactorsManager currentUser={currentUser} />;
      case 'images':
        return <MediaArchiveManager currentUser={currentUser} kindScope="image" />;
      case 'videos':
        return <MediaArchiveManager currentUser={currentUser} kindScope="video" />;
      case 'documents':
        return <MediaArchiveManager currentUser={currentUser} kindScope="document" />;
      case 'categories':
        return <CategoriesManager currentUser={currentUser} />;
      case 'submissions':
        return <SubmissionsReviewManager currentUser={currentUser} />;
      case 'users':
        return <UsersManager currentUser={currentUser} />;
      case 'roles':
        return <RolesManager currentUser={currentUser} />;
      case 'logs':
        return <ActivityLogsView />;
      case 'backup':
        return <BackupRestoreView currentUser={currentUser} />;
      case 'recovery':
        return (
          <MissingImagesRecoveryView
            currentUser={currentUser}
            onNavigatePublic={onNavigatePublic}
            onOpenAdminTab={(tab) => setActiveTab(tab as AdminTabKey)}
          />
        );
      case 'settings':
        return (
          <WebsiteSettingsView
            currentUser={currentUser}
            settings={settings}
            onSettingsUpdated={onSettingsUpdated}
          />
        );
      case 'guide':
        return <UserGuideView />;
      default:
        return <DashboardView currentUser={currentUser} onSelectTab={(tab) => setActiveTab(tab as AdminTabKey)} />;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#632027] text-[#FBF8F0]">
      <div className="px-4 py-4 border-b border-[#D7B875]/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={settings.logoUrl || AUTHENTIC_TEMPLE_IMAGES.emblem}
            alt={settings.siteName}
            className="w-10 h-10 rounded-full object-contain bg-[#FBF8F0] border border-[#D7B875] shrink-0"
          />
          <div className="min-w-0">
            <p className="font-serif-heritage font-bold text-sm truncate">{settings.siteName}</p>
            <p className="text-[11px] text-[#D7B875] truncate">Hệ thống Quản trị</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded text-[#F5EBD6] hover:bg-white/10"
          aria-label="Đóng thanh menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Menu quản trị">
        {visibleMenu.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveTab(item.key);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium transition-colors text-left ${
                active
                  ? 'bg-[#F5EBD6] text-[#7D1F25] font-semibold shadow-sm'
                  : 'text-[#F5EBD6]/90 hover:bg-[#7D1F25] hover:text-[#FFFFFF]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#D7B875]/30 text-xs space-y-2">
        <div className="px-2">
          <p className="font-semibold text-[#FBF8F0] truncate">{currentUser.displayName}</p>
          <p className="text-[11px] text-[#D7B875] truncate">{ROLE_LABELS[currentUser.role]}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded bg-[#7D1F25] hover:bg-[#493326] text-[#FBF8F0] text-xs font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5EBD6]/55 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#D7B875]/40 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-[#332A23]/65" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#FBF8F0]/95 backdrop-blur border-b border-[#D7B875]/60 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded border border-[#D7B875] text-[#493326]"
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#7D1F25] font-semibold truncate">
                {visibleMenu.find((m) => m.key === activeTab)?.label || 'Quản trị hệ thống'}
              </p>
              <p className="text-[11px] text-[#493326]/75 truncate hidden sm:block">
                {currentUser.displayName} · {ROLE_LABELS[currentUser.role]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Internal Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-md border border-[#D7B875] bg-[#FFFFFF] text-[#493326] hover:bg-[#F5EBD6]"
                aria-label="Thông báo nội bộ"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#7D1F25] text-[#FBF8F0] text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-[#FFFFFF] border border-[#D7B875] rounded-lg shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#F5EBD6] border-b border-[#D7B875]/40 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#332A23]">Thông báo nội bộ</span>
                    <button
                      type="button"
                      onClick={loadNotifs}
                      className="text-[11px] text-[#7D1F25] hover:underline"
                    >
                      Làm mới
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#D7B875]/30">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-center text-[#493326]/75">Chưa có thông báo nào.</p>
                    ) : (
                      notifications.map((n) => {
                        const isUnread = Boolean(n.id && !readIds.has(n.id));
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleNotificationClick(n)}
                            className={`w-full text-left p-3 hover:bg-[#FBF8F0] space-y-1 ${
                              isUnread ? 'bg-[#F5EBD6]/40' : ''
                            }`}
                          >
                            <p className="text-xs font-semibold text-[#332A23] flex items-center justify-between gap-2">
                              <span className="truncate">{n.title}</span>
                              {isUnread && <span className="text-[10px] text-[#7D1F25] font-bold">Mới</span>}
                            </p>
                            <p className="text-[11px] text-[#493326]/85 line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-[#493326]/60">{formatTimestampVi(n.createdAt)}</p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigatePublic('/')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#A77B38] bg-[#FFFFFF] text-xs font-medium text-[#332A23] hover:bg-[#F5EBD6]"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#7D1F25]" />
              <span className="hidden sm:inline">Xem trang công khai</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{renderTabContent()}</main>
      </div>
    </div>
  );
}
