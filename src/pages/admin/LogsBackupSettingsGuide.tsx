import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Clock,
  Database,
  Download,
  HardDrive,
  Monitor,
  Save,
  Search,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { ActivityLog, BackupLog, SiteSettings, StaffAccount } from '../../types.ts';
import {
  exportDatabaseBackup,
  fetchAllStaffCollection,
  logActivitySafe,
  recordBackupLog,
  restoreDatabaseFromBackup,
  saveSiteSettings,
} from '../../lib/db.ts';
import { formatTimestampVi, toVietnameseError } from '../../lib/errorMessages.ts';
import { authFetch } from '../../lib/firebase.ts';
import { uploadStaffFile } from '../../lib/uploadClient.ts';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// 1. Activity Logs Viewer
export function ActivityLogsView() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    fetchAllStaffCollection<ActivityLog>('activity_logs', 150)
      .then((list) => {
        if (!active) return;
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
          return tb - ta;
        });
        setLogs(list);
      })
      .catch((err) => {
        if (active) setErrorMsg(toVietnameseError(err, 'Không thể tải nhật ký hoạt động.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = logs.filter((log) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      log.actorName.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.summary.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">Nhật ký Hoạt động Hệ thống</h2>
        <p className="text-sm text-[#493326]/80">
          Ghi nhận trung thực lịch sử đăng nhập, thêm, sửa, duyệt, xuất bản, xóa tư liệu và sao lưu dữ liệu.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
          {errorMsg}
        </div>
      )}

      <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#493326]/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo người thực hiện, thao tác hoặc nội dung tóm tắt..."
            className="w-full pl-9 pr-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
          />
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#493326]">Đang tải nhật ký hoạt động...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#493326]/80">Chưa có bản ghi nhật ký phù hợp.</div>
        ) : (
          <div className="divide-y divide-[#D7B875]/35">
            {filtered.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs text-[#7D1F25] font-medium">
                    {log.actorName} · {log.action} · {log.result === 'success' ? 'Thành công' : 'Thất bại'}
                  </div>
                  <p className="text-sm text-[#332A23]">{log.summary}</p>
                </div>
                <span className="text-xs text-[#493326]/70 shrink-0 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {formatTimestampVi(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// 2. Backup & Restore View
export function BackupRestoreView({ currentUser }: { currentUser: StaffAccount }) {
  const [backupLogs, setBackupLogs] = useState<BackupLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [pendingRestoreJson, setPendingRestoreJson] = useState<{
    fileName: string;
    payload: { collections?: Record<string, Array<{ id: string; data: Record<string, unknown> }>> };
  } | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const list = await fetchAllStaffCollection<BackupLog>('backup_logs', 50);
      list.sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
      setBackupLogs(list);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải lịch sử sao lưu.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleBackupDatabase = async () => {
    setWorking(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await exportDatabaseBackup(currentUser);
      downloadJsonFile(`dinh-than-my-tho-csdl-${new Date().toISOString().slice(0, 10)}.json`, data);
      await recordBackupLog({
        backupScope: 'database',
        format: 'json',
        recordCount: data.recordCount,
        fileCount: 0,
        status: 'success',
        notes: 'Sao lưu toàn bộ các bảng nội dung và cấu hình cơ sở dữ liệu.',
        performedByUid: currentUser.uid,
        performedByName: currentUser.displayName,
      });
      setStatusMsg(`Đã xuất tệp sao lưu cơ sở dữ liệu (${data.recordCount} bản ghi).`);
      await loadHistory();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xuất sao lưu cơ sở dữ liệu.'));
    } finally {
      setWorking(false);
    }
  };

  const handleBackupStorageManifest = async () => {
    setWorking(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const resp = await authFetch('/api/backup/storage-manifest');
      if (!resp.ok) throw new Error('Không thể lấy bảng kê tệp từ máy chủ.');
      const manifest = (await resp.json()) as {
        totalFiles: number;
        totalBytes: number;
        files: unknown[];
      };
      downloadJsonFile(
        `dinh-than-my-tho-bang-ke-tep-${new Date().toISOString().slice(0, 10)}.json`,
        manifest,
      );
      await recordBackupLog({
        backupScope: 'storage',
        format: 'json-manifest',
        recordCount: 0,
        fileCount: manifest.totalFiles,
        status: 'success',
        notes: 'Xuất bảng kê và kiểm tra toàn vẹn tệp lưu trữ trên máy chủ.',
        performedByUid: currentUser.uid,
        performedByName: currentUser.displayName,
      });
      setStatusMsg(`Đã xuất bảng kê kiểm tra ${manifest.totalFiles} tệp lưu trữ.`);
      await loadHistory();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể kiểm tra kho tệp lưu trữ.'));
    } finally {
      setWorking(false);
    }
  };

  const handleBackupFull = async () => {
    setWorking(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const dbData = await exportDatabaseBackup(currentUser);
      const resp = await authFetch('/api/backup/storage-manifest');
      const manifest = resp.ok
        ? ((await resp.json()) as { totalFiles: number; totalBytes: number; files: unknown[] })
        : { totalFiles: 0, totalBytes: 0, files: [] };

      downloadJsonFile(`dinh-than-my-tho-toan-he-thong-${new Date().toISOString().slice(0, 10)}.json`, {
        exportedAt: new Date().toISOString(),
        scope: 'full',
        database: dbData,
        storageManifest: manifest,
      });

      await recordBackupLog({
        backupScope: 'full',
        format: 'json-bundle',
        recordCount: dbData.recordCount,
        fileCount: manifest.totalFiles,
        status: resp.ok ? 'success' : 'partial',
        notes: resp.ok
          ? 'Sao lưu đồng bộ cơ sở dữ liệu và bảng kê toàn bộ tệp lưu trữ.'
          : 'Sao lưu cơ sở dữ liệu thành công; chưa kiểm tra được bảng kê tệp máy chủ.',
        performedByUid: currentUser.uid,
        performedByName: currentUser.displayName,
      });
      setStatusMsg(
        `Đã xuất gói sao lưu tổng hợp (${dbData.recordCount} bản ghi dữ liệu & ${manifest.totalFiles} tệp đính kèm).`,
      );
      await loadHistory();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể thực hiện sao lưu tổng hợp.'));
    } finally {
      setWorking(false);
    }
  };

  const handleSelectRestoreFile = async (file: File) => {
    setErrorMsg('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        database?: { collections?: Record<string, Array<{ id: string; data: Record<string, unknown> }>> };
        collections?: Record<string, Array<{ id: string; data: Record<string, unknown> }>>;
      };
      const collectionsObj = parsed.collections || parsed.database?.collections;
      if (!collectionsObj) {
        setErrorMsg('Tệp JSON không chứa dữ liệu hợp lệ để phục hồi.');
        return;
      }
      setPendingRestoreJson({
        fileName: file.name,
        payload: { collections: collectionsObj },
      });
    } catch {
      setErrorMsg('Không thể đọc tệp JSON. Vui lòng kiểm tra lại đúng tệp sao lưu đã xuất.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">Sao lưu &amp; Phục hồi Hệ thống</h2>
        <p className="text-sm text-[#493326]/80">
          Chức năng tách bạch rõ ràng giữa sao lưu cơ sở dữ liệu, kiểm tra kho tệp và sao lưu tổng hợp; có nhật ký lịch sử đầy đủ.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs text-[#332A23]">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#7D1F25] font-semibold text-sm">
            <Database className="w-4 h-4" />
            <span>1. Sao lưu Cơ sở dữ liệu</span>
          </div>
          <p className="text-xs text-[#493326]/80 leading-relaxed">
            Xuất toàn bộ bài viết, lịch sử, thần tích, sắc phong, lễ hội, danh mục và siêu dữ liệu thư viện ra tệp JSON.
          </p>
          <button
            type="button"
            disabled={working}
            onClick={handleBackupDatabase}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất CSDL (JSON)</span>
          </button>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#7D1F25] font-semibold text-sm">
            <HardDrive className="w-4 h-4" />
            <span>2. Bảng kê Kho tệp (Storage)</span>
          </div>
          <p className="text-xs text-[#493326]/80 leading-relaxed">
            Kiểm tra số lượng, dung lượng và xuất danh sách toàn bộ ảnh, video, tài liệu PDF đang lưu trên máy chủ.
          </p>
          <button
            type="button"
            disabled={working}
            onClick={handleBackupStorageManifest}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-[#A77B38] text-[#FBF8F0] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất bảng kê tệp</span>
          </button>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#7D1F25] font-semibold text-sm">
            <Save className="w-4 h-4" />
            <span>3. Sao lưu Toàn hệ thống</span>
          </div>
          <p className="text-xs text-[#493326]/80 leading-relaxed">
            Thực hiện đồng thời xuất cơ sở dữ liệu và bảng kê tệp lưu trữ trong cùng một gói dự phòng an toàn.
          </p>
          <button
            type="button"
            disabled={working}
            onClick={handleBackupFull}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-[#493326] text-[#FBF8F0] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất gói tổng hợp</span>
          </button>
        </div>
      </div>

      {/* Restore Section */}
      <div className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 space-y-3">
        <h3 className="font-serif-heritage text-lg font-bold text-[#332A23]">
          Phục hồi dữ liệu từ tệp sao lưu JSON
        </h3>
        <p className="text-xs text-[#493326]/80 leading-relaxed">
          Chọn tệp sao lưu CSDL hoặc tệp sao lưu tổng hợp đã xuất trước đó. Hệ thống luôn hiển thị hộp thoại xác nhận an toàn trước khi ghi dữ liệu.
        </p>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-[#7D1F25] text-[#7D1F25] text-xs font-semibold cursor-pointer hover:bg-[#7D1F25]/5">
          <Upload className="w-4 h-4" />
          <span>Chọn tệp JSON để phục hồi</span>
          <input
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleSelectRestoreFile(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {/* Free-tier & Technical Limits Notice */}
      <div className="bg-[#F5EBD6]/70 border border-[#D7B875] rounded-lg p-5 space-y-2 text-xs text-[#493326] leading-relaxed">
        <p className="font-semibold text-[#7D1F25] text-sm">
          Lưu ý về giới hạn gói miễn phí và quy trình bảo tồn dữ liệu lâu dài
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Hạn mức cơ sở dữ liệu miễn phí (Firebase Spark):</strong> Cho phép khoảng 50.000 lượt đọc và 20.000 lượt ghi mỗi ngày, dung lượng lưu trữ tài liệu văn bản 1 GiB — phù hợp cho cổng di sản cộng đồng.
          </li>
          <li>
            <strong>Giới hạn tải tệp mỗi lần:</strong> Tối đa 12 MB/ảnh, 80 MB/video (khuyến nghị quay dưới 2 phút), 25 MB/tài liệu PDF. Với video dài trên 100 MB nên đăng tải lên kênh YouTube của đình và dán liên kết YouTube vào mục Video.
          </li>
          <li>
            <strong>Sao lưu tệp gốc vật lý:</strong> Tệp JSON sao lưu nội dung văn bản và danh mục đường dẫn; tệp ảnh/video/PDF gốc lưu tại thư mục lưu trữ máy chủ cần được sao chép định kỳ hàng tháng về ổ cứng của Ban Quản lý để phòng ngừa sự cố.
          </li>
        </ul>
      </div>

      {/* Backup History */}
      <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-[#F5EBD6]/70 border-b border-[#D7B875]/40">
          <h3 className="font-semibold text-sm text-[#332A23]">Lịch sử sao lưu</h3>
        </div>
        {loading ? (
          <div className="p-6 text-center text-xs text-[#493326]">Đang tải lịch sử...</div>
        ) : backupLogs.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#493326]/75">Chưa có bản ghi sao lưu nào.</div>
        ) : (
          <div className="divide-y divide-[#D7B875]/30 text-xs">
            {backupLogs.map((b) => (
              <div key={b.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#332A23]">
                    Phạm vi:{' '}
                    {b.backupScope === 'database'
                      ? 'Cơ sở dữ liệu'
                      : b.backupScope === 'storage'
                        ? 'Bảng kê tệp'
                        : 'Toàn hệ thống'}{' '}
                    · {b.recordCount} bản ghi · {b.fileCount} tệp
                  </p>
                  <p className="text-[#493326]/75">
                    {b.performedByName} · {b.notes}
                  </p>
                </div>
                <span className="text-[#493326]/70 shrink-0">{formatTimestampVi(b.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(pendingRestoreJson)}
        title="Xác nhận phục hồi cơ sở dữ liệu"
        message={`Bạn chuẩn bị phục hồi dữ liệu từ tệp "${pendingRestoreJson?.fileName || ''}". Thao tác này sẽ ghi đè hoặc khôi phục các bản ghi có trong bản sao lưu. Tiếp tục?`}
        confirmLabel="Thực hiện phục hồi"
        onCancel={() => setPendingRestoreJson(null)}
        onConfirm={async () => {
          const item = pendingRestoreJson;
          setPendingRestoreJson(null);
          if (!item) return;
          setWorking(true);
          try {
            const count = await restoreDatabaseFromBackup(item.payload, currentUser);
            setStatusMsg(`Đã phục hồi thành công ${count} bản ghi dữ liệu.`);
          } catch (err) {
            setErrorMsg(toVietnameseError(err, 'Không thể phục hồi dữ liệu từ tệp đã chọn.'));
          } finally {
            setWorking(false);
          }
        }}
      />
    </div>
  );
}

// 3. Website Settings View
export function WebsiteSettingsView({
  currentUser,
  settings,
  onSettingsUpdated,
}: {
  currentUser: StaffAccount;
  settings: SiteSettings;
  onSettingsUpdated: (next: SiteSettings) => void;
}) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'logo' | 'hero' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await saveSiteSettings(form, currentUser.uid);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Cập nhật cấu hình website',
        entityType: 'site_settings',
        entityId: 'main',
        result: 'success',
        summary: 'Đã cập nhật thông tin chung, hình ảnh và cấu hình SEO của website.',
      });
      onSettingsUpdated(form);
      setStatusMsg('Đã lưu cấu hình website thành công.');
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể lưu cấu hình website.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">Cấu hình Website</h2>
        <p className="text-sm text-[#493326]/80">
          Cập nhật tên gọi, khẩu hiệu, địa chỉ, thông tin liên hệ, ảnh trang chủ, chân trang và thiết lập SEO.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs text-[#332A23]">
          {statusMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4 text-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Tên website / Di tích *</label>
            <input
              type="text"
              required
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Địa chỉ *</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#493326] mb-1">Khẩu hiệu truyền thống *</label>
          <input
            type="text"
            required
            value={form.slogan}
            onChange={(e) => setForm({ ...form, slogan: e.target.value })}
            className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Số điện thoại liên hệ (nếu công khai)</label>
            <input
              type="text"
              value={form.contactPhone || ''}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              placeholder="Để trống nếu chưa công khai số điện thoại"
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Email liên hệ</label>
            <input
              type="email"
              value={form.contactEmail || ''}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh Logo đình</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.logoUrl || ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
              />
              <label
                className={`px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium shrink-0 ${
                  uploadingField ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5 inline mr-1" />
                {uploadingField === 'logo' ? 'Đang tải...' : 'Tải ảnh'}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={Boolean(uploadingField)}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setUploadingField('logo');
                    setErrorMsg('');
                    setStatusMsg('');
                    try {
                      const res = await uploadStaffFile(f, 'public');
                      setForm((prev) => ({ ...prev, logoUrl: res.fileUrl }));
                      setStatusMsg(
                        'Đã xuất bản ảnh logo lên GitHub Pages (lưu lâu dài). Hãy bấm lưu cấu hình; ảnh có thể mất 30–60 giây để hiển thị công khai.',
                      );
                    } catch (err) {
                      setErrorMsg(toVietnameseError(err, 'Không thể tải ảnh logo.'));
                    } finally {
                      setUploadingField(null);
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh bìa Trang chủ</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.heroImageUrl || ''}
                onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
              />
              <label
                className={`px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium shrink-0 ${
                  uploadingField ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5 inline mr-1" />
                {uploadingField === 'hero' ? 'Đang tải...' : 'Tải ảnh'}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={Boolean(uploadingField)}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setUploadingField('hero');
                    setErrorMsg('');
                    setStatusMsg('');
                    try {
                      const res = await uploadStaffFile(f, 'public');
                      setForm((prev) => ({ ...prev, heroImageUrl: res.fileUrl }));
                      setStatusMsg(
                        'Đã xuất bản ảnh bìa Trang chủ lên GitHub Pages (lưu lâu dài). Hãy bấm lưu cấu hình; ảnh có thể mất 30–60 giây để hiển thị công khai.',
                      );
                    } catch (err) {
                      setErrorMsg(toVietnameseError(err, 'Không thể tải ảnh bìa Trang chủ.'));
                    } finally {
                      setUploadingField(null);
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Liên kết Facebook</label>
            <input
              type="url"
              value={form.socialFacebook || ''}
              onChange={(e) => setForm({ ...form, socialFacebook: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Liên kết YouTube</label>
            <input
              type="url"
              value={form.socialYoutube || ''}
              onChange={(e) => setForm({ ...form, socialYoutube: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#493326] mb-1">Thông báo nổi bật của hệ thống (tùy chọn)</label>
          <input
            type="text"
            value={form.systemNotice || ''}
            onChange={(e) => setForm({ ...form, systemNotice: e.target.value })}
            placeholder="Ví dụ: Thông báo tổ chức Lễ Kỳ yên năm nay..."
            className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#493326] mb-1">Nội dung chân trang &amp; Bản quyền</label>
          <input
            type="text"
            value={form.copyrightText || ''}
            onChange={(e) => setForm({ ...form, copyrightText: e.target.value })}
            className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#D7B875]/40">
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Tiêu đề SEO mặc định</label>
            <input
              type="text"
              value={form.seoTitle || ''}
              onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Từ khóa SEO</label>
            <input
              type="text"
              value={form.seoKeywords || ''}
              onChange={(e) => setForm({ ...form, seoKeywords: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#493326] mb-1">Mô tả SEO mặc định</label>
          <textarea
            rows={2}
            value={form.seoDescription || ''}
            onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
            className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
          <input
            type="checkbox"
            checked={form.showCommunityForm ?? true}
            onChange={(e) => setForm({ ...form, showCommunityForm: e.target.checked })}
          />
          <span>Hiển thị biểu mẫu Đóng góp tư liệu cộng đồng tại trang Liên hệ</span>
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving || Boolean(uploadingField)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Đang lưu cấu hình...' : uploadingField ? 'Đang tải ảnh...' : 'Lưu cấu hình website'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

// 4. Comprehensive 16-Topic Vietnamese User Guide
export function UserGuideView() {
  const [deviceTab, setDeviceTab] = useState<'all' | 'mobile' | 'desktop'>('all');

  const GUIDE_TOPICS: Array<{ title: string; steps: string[]; mobileTip?: string; desktopTip?: string }> = [
    {
      title: '1. Hướng dẫn đăng nhập hệ thống quản trị',
      steps: [
        'Mở đường dẫn trang quản trị của website (/admin/login).',
        'Nhấn nút "Đăng nhập bằng tài khoản Google nội bộ" và chọn đúng địa chỉ email đã được Quản trị viên cao nhất cấp quyền.',
        'Nếu chưa được cấp quyền trước, hệ thống sẽ từ chối truy cập để bảo vệ dữ liệu di tích.',
      ],
    },
    {
      title: '2. Hướng dẫn khôi phục và đổi mật khẩu',
      steps: [
        'Hệ thống sử dụng xác thực Google bảo mật cao nên không lưu mật khẩu thô trên máy chủ website.',
        'Để đổi mật khẩu hoặc khôi phục khi quên mật khẩu: vào màn hình đăng nhập Google → chọn "Quên mật khẩu" (Forgot password) hoặc vào mục Bảo mật tài khoản Google để cập nhật.',
        'Nếu tài khoản nội bộ bị khóa tạm thời, liên hệ Quản trị viên cao nhất mở khóa tại mục "Người dùng".',
      ],
    },
    {
      title: '3. Hướng dẫn tạo, chỉnh sửa và đăng bài viết',
      steps: [
        'Chọn mục "Bài viết" hoặc "Tin tức – Thông báo" trên thanh công cụ bên trái → nhấn "Tạo bài viết mới".',
        'Nhập tiêu đề, loại nội dung, ảnh đại diện (tải từ máy hoặc dán liên kết), tóm tắt và nội dung chi tiết.',
        'Nhấn "Lưu bản nháp" để lưu tạm, "Gửi duyệt" để chuyển Ban Quản lý kiểm tra, hoặc "Duyệt & Xuất bản" (với Quản trị viên / Ban Quản lý).',
      ],
    },
    {
      title: '4. Hướng dẫn cập nhật lịch sử đình',
      steps: [
        'Vào mục "Lịch sử đình" → nhấn "Thêm mốc lịch sử mới".',
        'Nhập tên giai đoạn, năm sắp xếp (số nguyên để hiển thị đúng thứ tự thời gian), nguồn cung cấp và trạng thái xác minh.',
        'Dùng hai nút mũi tên lên/xuống ở danh sách để điều chỉnh thứ tự hiển thị dòng thời gian.',
      ],
    },
    {
      title: '5. Hướng dẫn cập nhật sắc phong và tư liệu cổ',
      steps: [
        'Vào mục "Sắc phong – Tư liệu cổ" → nhấn "Thêm hồ sơ mới".',
        'Điền mã tư liệu, tên văn bản, triều đại, nguồn gốc, người cung cấp, người xác minh và tình trạng bảo quản.',
        'Tải ảnh chụp sắc phong độ phân giải cao và nhập đầy đủ 3 phần: Văn bản Hán Nôm, Bản phiên âm, Bản dịch tiếng Việt.',
      ],
    },
    {
      title: '6. Hướng dẫn chụp ảnh trực tiếp bằng camera và lưu lên hệ thống',
      steps: [
        'Vào "Thư viện Hình ảnh" → nhấn "Thêm / Chụp ảnh" → chọn tab "Chụp ảnh bằng camera".',
        'Cho phép trình duyệt truy cập camera khi được hỏi. Dùng nút "Đổi camera" để chuyển camera trước/sau.',
        'Nhấn "Chụp ảnh" để chụp một hoặc nhiều tấm liên tiếp, xem trước ảnh vừa chụp (có thể bấm dấu X để bỏ ảnh mờ), rồi nhấn "Xác nhận & Lưu".',
      ],
      mobileTip: 'Trên điện thoại Android và iPhone: ưu tiên camera sau (mặc định) và giữ máy chắc tay trong nơi đủ sáng; luôn truy cập bằng đường dẫn HTTPS.',
      desktopTip: 'Trên máy tính / laptop: dùng webcam tích hợp hoặc camera gắn ngoài; có thể chụp và gán ngay danh mục, sự kiện.',
    },
    {
      title: '7. Hướng dẫn quay video trực tiếp và lưu lên hệ thống',
      steps: [
        'Vào "Thư viện Video" → nhấn "Thêm / Quay video" → chọn tab "Quay video trực tiếp".',
        'Cấp quyền sử dụng cả camera và micro. Nhấn "Bắt đầu quay" (tối đa 2 phút / 80 MB mỗi đoạn để ổn định).',
        'Có thể dùng nút "Tạm dừng / Tiếp tục" hoặc "Kết thúc quay", xem lại đoạn video vừa quay, sau đó nhấn "Xác nhận sử dụng & Tải video lên".',
      ],
      mobileTip: 'Nếu trình duyệt di động không hỗ trợ quay trực tiếp, chuyển sang tab "Tải từ thiết bị" và chọn "Máy quay" của điện thoại.',
    },
    {
      title: '8. Hướng dẫn tải ảnh và video từ điện thoại lên hệ thống',
      steps: [
        'Mở mục "Thư viện Hình ảnh" hoặc "Thư viện Video" → chọn tab "Tải từ thiết bị".',
        'Chạm vào khung chọn tệp → chọn "Thư viện ảnh / Tệp" (iPhone) hoặc "Tệp / Bộ sưu tập" (Android).',
        'Có thể chọn nhiều ảnh cùng lúc, chỉnh sửa tên từng ảnh, điền danh mục và nhấn "Xác nhận & Lưu".',
      ],
    },
    {
      title: '9. Hướng dẫn tải ảnh, video và PDF từ máy tính lên hệ thống',
      steps: [
        'Vào mục Hình ảnh, Video hoặc Tài liệu số → chọn tab "Tải từ thiết bị".',
        'Chọn tệp JPG, PNG, WEBP, MP4, WebM hoặc PDF/DOCX từ thư mục máy tính.',
        'Theo dõi thanh phần trăm tiến trình tải lên đến 100% và thông báo hoàn tất trước khi đóng cửa sổ.',
      ],
    },
    {
      title: '10. Hướng dẫn thêm ảnh và video bằng đường dẫn URL',
      steps: [
        'Chọn tab "Thêm bằng đường dẫn URL" trong khung thêm tư liệu.',
        'Dán liên kết trực tiếp đến ảnh/video hoặc liên kết YouTube của lễ hội đình → nhấn "Kiểm tra & Xem trước".',
        'Sau khi xem trước đúng nội dung và nhập tên tư liệu, nhấn "Xác nhận lưu liên kết tư liệu".',
      ],
    },
    {
      title: '11. Hướng dẫn phân loại, gắn thẻ và quản lý bộ sưu tập',
      steps: [
        'Trong mục "Thư viện Hình ảnh", nhấn "Tạo bộ sưu tập" để lập album riêng theo năm hoặc sự kiện (ví dụ: Lễ Kỳ yên 2026).',
        'Khi thêm tư liệu mới hoặc nhấn "Sửa" trên mỗi thẻ tư liệu, chọn đúng Danh mục, Bộ sưu tập và Sự kiện liên quan.',
      ],
    },
    {
      title: '12. Hướng dẫn duyệt tư liệu do người dùng đóng góp',
      steps: [
        'Khi người dân gửi tư liệu qua trang Liên hệ, biểu tượng chuông thông báo trên góc phải sẽ báo tin mới.',
        'Mở mục "Đóng góp từ cộng đồng", xem ảnh/tài liệu đính kèm và đối chiếu thông tin nguồn gốc.',
        'Chọn "Xử lý & Duyệt hồ sơ": nhấn "Chấp nhận & Lưu kho" để chuyển tệp sang thư viện chính thức, hoặc "Yêu cầu bổ sung" / "Từ chối" kèm ghi chú rõ ràng.',
      ],
    },
    {
      title: '13. Hướng dẫn ẩn, lưu trữ, xóa và xuất bản tư liệu',
      steps: [
        'Tư liệu mới tải lên nằm ở trạng thái chờ duyệt nội bộ.',
        'Ban Quản lý hoặc Quản trị viên nhấn nút "Công khai" để đưa ra website công cộng, "Ẩn" để tạm ẩn khỏi khách truy cập, hoặc "Lưu trữ" để chuyển sang vùng lưu trữ dài hạn.',
        'Chỉ Quản trị viên / Ban Quản lý mới có quyền "Xóa" vĩnh viễn và hệ thống luôn yêu cầu hộp thoại xác nhận.',
      ],
    },
    {
      title: '14. Hướng dẫn quản lý tài khoản',
      steps: [
        'Quản trị viên cao nhất vào mục "Người dùng" → nhấn "Cấp quyền thành viên mới".',
        'Nhập email Google, họ tên và vai trò của thành viên Ban Tế tự hoặc cộng tác viên rồi lưu lại.',
        'Tại danh sách tài khoản, có thể nhấn "Khóa" để ngưng quyền truy cập ngay lập tức mà không mất lịch sử đóng góp.',
      ],
    },
    {
      title: '15. Hướng dẫn phân quyền',
      steps: [
        'Vào mục "Phân quyền" để xem và điều chỉnh quyền chi tiết của 5 vai trò: Quản trị viên cao nhất, Ban Quản lý / Ban Tế tự, Biên tập viên, Người phụ trách tư liệu và Cộng tác viên.',
        'Cộng tác viên và Biên tập viên chỉ lưu nháp hoặc gửi duyệt; không thể tự xuất bản hay xóa dữ liệu chính thức.',
      ],
    },
    {
      title: '16. Hướng dẫn sao lưu và phục hồi dữ liệu',
      steps: [
        'Định kỳ hàng tuần hoặc trước khi nâng cấp, Quản trị viên vào mục "Sao lưu & Phục hồi".',
        'Nhấn "Xuất gói tổng hợp" để tải tệp JSON chứa toàn bộ cơ sở dữ liệu và bảng kê tệp về máy tính an toàn.',
        'Khi cần khôi phục: chọn tệp JSON trong mục "Phục hồi dữ liệu từ tệp sao lưu JSON" và xác nhận thực hiện.',
      ],
    },
    {
      title: '17. Hướng dẫn cập nhật Ban Tế tự qua các nhiệm kỳ & Mạnh thường quân',
      steps: [
        'Vào mục "Ban Tế tự qua nhiệm kỳ" để thêm hoặc cập nhật họ tên, chức vụ, tên nhiệm kỳ, năm bắt đầu, thông tin liên hệ và ảnh đại diện của các vị trong Ban Tế tự.',
        'Đánh dấu "Thuộc Ban Tế tự đương nhiệm" để hiển thị nổi bật và đưa thông tin đại diện lên trang Liên hệ.',
        'Vào mục "Mạnh thường quân & Liên kết" để ghi nhận mạnh thường quân, cơ quan đơn vị hoặc cá nhân có liên quan kèm nội dung công đức/phối hợp.',
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">
            Hướng dẫn Sử dụng Hệ thống Quản trị
          </h2>
          <p className="text-sm text-[#493326]/80">
            Tài liệu hướng dẫn từng bước bằng tiếng Việt dành cho Ban Quản lý, Ban Tế tự và Cộng tác viên Đình Thần Mỹ Thọ.
          </p>
        </div>

        <div className="flex gap-1.5 bg-[#FFFFFF] border border-[#D7B875] rounded-md p-1 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setDeviceTab('all')}
            className={`px-3 py-1.5 rounded ${deviceTab === 'all' ? 'bg-[#7D1F25] text-[#FBF8F0] font-semibold' : 'text-[#493326]'}`}
          >
            Tất cả
          </button>
          <button
            type="button"
            onClick={() => setDeviceTab('mobile')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded ${
              deviceTab === 'mobile' ? 'bg-[#7D1F25] text-[#FBF8F0] font-semibold' : 'text-[#493326]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Điện thoại</span>
          </button>
          <button
            type="button"
            onClick={() => setDeviceTab('desktop')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded ${
              deviceTab === 'desktop' ? 'bg-[#7D1F25] text-[#FBF8F0] font-semibold' : 'text-[#493326]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Máy tính</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GUIDE_TOPICS.map((topic) => (
          <section key={topic.title} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 space-y-3">
            <h3 className="font-serif-heritage text-base font-bold text-[#7D1F25] flex items-start gap-2">
              <BookOpen className="w-4 h-4 shrink-0 mt-1" />
              <span>{topic.title}</span>
            </h3>
            <ol className="list-decimal pl-5 space-y-1.5 text-xs text-[#332A23] leading-relaxed">
              {topic.steps.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ol>
            {topic.mobileTip && (deviceTab === 'all' || deviceTab === 'mobile') && (
              <p className="text-[11px] bg-[#F5EBD6]/70 border border-[#D7B875]/60 rounded p-2.5 text-[#493326]">
                <strong>Lưu ý trên điện thoại:</strong> {topic.mobileTip}
              </p>
            )}
            {topic.desktopTip && (deviceTab === 'all' || deviceTab === 'desktop') && (
              <p className="text-[11px] bg-[#FBF8F0] border border-[#D7B875]/60 rounded p-2.5 text-[#493326]">
                <strong>Lưu ý trên máy tính:</strong> {topic.desktopTip}
              </p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
