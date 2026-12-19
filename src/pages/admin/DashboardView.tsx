import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  FileText,
  FolderArchive,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import type { ActivityLog, StaffAccount } from '../../types.ts';
import { formatBytesVi, formatTimestampVi, toVietnameseError } from '../../lib/errorMessages.ts';
import {
  fetchAllStaffCollection,
  fetchDashboardRealMetrics,
  initializeSystemDefaults,
} from '../../lib/db.ts';
import { authFetch } from '../../lib/firebase.ts';

interface StorageZoneStat {
  fileCount: number;
  totalBytes: number;
}

export function DashboardView({
  currentUser,
  onSelectTab,
}: {
  currentUser: StaffAccount;
  onSelectTab: (tab: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [initMessage, setInitMessage] = useState('');
  const [initializing, setInitializing] = useState(false);

  const [metrics, setMetrics] = useState({
    totalArticles: 0,
    totalMedia: 0,
    totalImages: 0,
    totalVideos: 0,
    totalDocuments: 0,
    pendingReviewCount: 0,
    pendingSubmissions: 0,
    pendingArticles: 0,
    totalEvents: 0,
    totalAccounts: 0,
  });

  const [storageZones, setStorageZones] = useState<Record<string, StorageZoneStat>>({});
  const [recentLogs, setRecentLogs] = useState<ActivityLog[]>([]);

  const loadDashboard = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const m = await fetchDashboardRealMetrics();
      setMetrics(m);

      try {
        const resp = await authFetch('/api/storage/stats');
        if (resp.ok) {
          const data = (await resp.json()) as { zones: Record<string, StorageZoneStat> };
          setStorageZones(data.zones || {});
        }
      } catch {
        // Storage stats optional if offline
      }

      if (currentUser.role === 'super_admin' || currentUser.role === 'management_board') {
        const logs = await fetchAllStaffCollection<ActivityLog>('activity_logs', 12);
        logs.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
          return tb - ta;
        });
        setRecentLogs(logs.slice(0, 8));
      }
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải số liệu tổng quan.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [currentUser.uid]);

  const handleInitDefaults = async () => {
    setInitializing(true);
    setInitMessage('');
    setErrorMsg('');
    try {
      await initializeSystemDefaults(currentUser);
      setInitMessage('Đã khởi tạo thành công bộ vai trò, danh mục chuẩn và ảnh nhận diện gốc.');
      await loadDashboard();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể khởi tạo cấu hình mặc định.'));
    } finally {
      setInitializing(false);
    }
  };

  const totalStorageBytes = Object.values(storageZones).reduce((sum, z) => sum + z.totalBytes, 0);
  const totalStorageFiles = Object.values(storageZones).reduce((sum, z) => sum + z.fileCount, 0);

  const cards = [
    { label: 'Tổng số bài viết', value: metrics.totalArticles, icon: FileText, tab: 'articles' },
    { label: 'Tổng số tư liệu số', value: metrics.totalMedia, icon: FolderArchive, tab: 'images' },
    { label: 'Tổng số hình ảnh', value: metrics.totalImages, icon: ImageIcon, tab: 'images' },
    { label: 'Tổng số video', value: metrics.totalVideos, icon: Video, tab: 'videos' },
    { label: 'Tài liệu PDF / Văn bản', value: metrics.totalDocuments, icon: FileText, tab: 'documents' },
    { label: 'Nội dung đang chờ duyệt', value: metrics.pendingReviewCount, icon: Inbox, tab: 'submissions' },
    { label: 'Lễ hội & Sự kiện', value: metrics.totalEvents, icon: Calendar, tab: 'festivals' },
    { label: 'Tài khoản nội bộ', value: metrics.totalAccounts, icon: Users, tab: 'users' },
  ];

  const maxBar = Math.max(1, metrics.totalImages, metrics.totalVideos, metrics.totalDocuments, metrics.totalArticles);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">
            Tổng quan hệ thống Đình Thần Mỹ Thọ
          </h2>
          <p className="text-sm text-[#493326]/80 mt-0.5">
            Số liệu thống kê thực tế trực tiếp từ cơ sở dữ liệu và kho lưu trữ tệp.
          </p>
        </div>

        {currentUser.role === 'super_admin' && (
          <button
            type="button"
            onClick={handleInitDefaults}
            disabled={initializing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#A77B38] hover:bg-[#8E662C] text-[#FBF8F0] text-xs font-semibold transition-colors shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{initializing ? 'Đang khởi tạo...' : 'Khởi tạo danh mục & vai trò mặc định'}</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-md bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-sm text-[#7D1F25]">
          {errorMsg}
        </div>
      )}

      {initMessage && (
        <div className="p-3.5 rounded-md bg-[#F5EBD6] border border-[#A77B38] text-sm text-[#332A23]">
          {initMessage}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">Đang tải số liệu thực tế từ hệ thống...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => onSelectTab(card.tab)}
                  className="text-left bg-[#FFFFFF] border border-[#D7B875]/55 hover:border-[#7D1F25] rounded-lg p-4 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#493326]/80">{card.label}</span>
                    <Icon className="w-4 h-4 text-[#7D1F25]" />
                  </div>
                  <p className="font-mono-code tabular-nums text-3xl font-bold text-[#332A23] mt-2">
                    {card.value}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Real data distribution chart */}
            <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23]">
                  Thống kê phân bổ tư liệu thực tế
                </h3>
                <span className="text-xs text-[#493326]/70">Dữ liệu hiện hành</span>
              </div>

              <div className="space-y-3 text-xs">
                {[
                  { label: 'Hình ảnh', val: metrics.totalImages, color: 'bg-[#7D1F25]' },
                  { label: 'Video', val: metrics.totalVideos, color: 'bg-[#A77B38]' },
                  { label: 'Tài liệu số', val: metrics.totalDocuments, color: 'bg-[#493326]' },
                  { label: 'Bài viết & Tin tức', val: metrics.totalArticles, color: 'bg-[#632027]' },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-[#332A23]">
                      <span>{row.label}</span>
                      <span className="font-mono-code tabular-nums font-semibold">{row.val}</span>
                    </div>
                    <div className="w-full h-2.5 bg-[#F5EBD6] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${row.color}`}
                        style={{ width: `${Math.round((row.val / maxBar) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#D7B875]/35 flex items-center justify-between text-xs text-[#493326]">
                <span className="inline-flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-[#7D1F25]" />
                  <span>Dung lượng tệp lưu trữ trên máy chủ:</span>
                </span>
                <span className="font-mono-code tabular-nums font-semibold">
                  {totalStorageFiles} tệp · {formatBytesVi(totalStorageBytes)}
                </span>
              </div>
            </div>

            {/* Recent activity */}
            <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-heritage text-lg font-semibold text-[#332A23]">
                  Hoạt động gần đây
                </h3>
                {(currentUser.role === 'super_admin' || currentUser.role === 'management_board') && (
                  <button
                    type="button"
                    onClick={() => onSelectTab('logs')}
                    className="text-xs font-medium text-[#7D1F25] hover:underline"
                  >
                    Xem nhật ký đầy đủ
                  </button>
                )}
              </div>

              {recentLogs.length === 0 ? (
                <p className="text-xs text-[#493326]/75 py-6 text-center">
                  Chưa có nhật ký thao tác nào được ghi nhận hoặc bạn không thuộc nhóm xem nhật ký toàn hệ thống.
                </p>
              ) : (
                <ul className="divide-y divide-[#D7B875]/30 text-xs">
                  {recentLogs.map((log) => (
                    <li key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[#332A23]">{log.action}</p>
                        <p className="text-[#493326]/80 truncate">{log.summary}</p>
                      </div>
                      <span className="text-[11px] text-[#493326]/65 shrink-0 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTimestampVi(log.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
