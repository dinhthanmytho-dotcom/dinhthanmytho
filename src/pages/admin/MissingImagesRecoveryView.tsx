import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HardDriveUpload,
  Image as ImageIcon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import type { StaffAccount } from '../../types.ts';
import { formatBytesVi, toVietnameseError } from '../../lib/errorMessages.ts';
import {
  checkPersistentStorageStatus,
  executeSafeImageRecovery,
  loadLiveMissingImageTargets,
  type JpegValidationResult,
  type LiveTargetRecord,
  type StorageReadinessResponse,
  validateJpegFileClient,
} from '../../lib/imageRecovery.ts';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

interface SelectionState {
  file: File;
  previewUrl: string;
  validating: boolean;
  validation?: JpegValidationResult;
}

export function MissingImagesRecoveryView({
  currentUser,
  onNavigatePublic,
  onOpenAdminTab,
}: {
  currentUser: StaffAccount;
  onNavigatePublic: (path: string) => void;
  onOpenAdminTab: (tab: string) => void;
}) {
  const [records, setRecords] = useState<LiveTargetRecord[]>([]);
  const [storageStatus, setStorageStatus] = useState<StorageReadinessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [selections, setSelections] = useState<Record<string, SelectionState | undefined>>({});
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [activeStepText, setActiveStepText] = useState('');
  const [confirmTargetKey, setConfirmTargetKey] = useState<string | null>(null);
  const [recoveredMap, setRecoveredMap] = useState<
    Record<string, { newUrl: string; storagePath: string; fileName: string; sizeBytes: number }>
  >({});

  const selectionsRef = useRef(selections);
  selectionsRef.current = selections;

  // Release any preview object URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(selectionsRef.current).forEach((sel) => {
        if (sel?.previewUrl) URL.revokeObjectURL(sel.previewUrl);
      });
    };
  }, []);

  const canRecover =
    currentUser.role === 'super_admin' || currentUser.role === 'management_board';

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [liveRecords, storage] = await Promise.all([
        loadLiveMissingImageTargets(),
        checkPersistentStorageStatus(),
      ]);
      setRecords(liveRecords);
      setStorageStatus(storage);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách ảnh cần khôi phục.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSelectFile = async (targetKey: string, file: File) => {
    setErrorMsg('');
    setStatusMsg('');

    const previous = selections[targetKey];
    if (previous?.previewUrl) {
      URL.revokeObjectURL(previous.previewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    setSelections((prev) => ({
      ...prev,
      [targetKey]: { file, previewUrl, validating: true },
    }));

    try {
      const validation = await validateJpegFileClient(file);
      setSelections((prev) => {
        const current = prev[targetKey];
        if (!current || current.file !== file) return prev;
        return {
          ...prev,
          [targetKey]: { file, previewUrl, validating: false, validation },
        };
      });
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể kiểm tra tệp ảnh đã chọn.'));
      setSelections((prev) => ({
        ...prev,
        [targetKey]: {
          file,
          previewUrl,
          validating: false,
          validation: {
            valid: false,
            checks: [],
            rejectionReason: 'Không thể đọc hoặc giải mã tệp ảnh.',
            sizeBytes: file.size,
            mimeType: file.type,
            extension: '',
            sha256: '',
            magicBytesHex: '',
          },
        },
      }));
    }
  };

  const handleClearSelection = (targetKey: string) => {
    const sel = selections[targetKey];
    if (sel?.previewUrl) URL.revokeObjectURL(sel.previewUrl);
    setSelections((prev) => {
      const next = { ...prev };
      delete next[targetKey];
      return next;
    });
  };

  const handleConfirmedRecover = async (targetKey: string) => {
    const record = records.find((r) => r.target.key === targetKey);
    const sel = selections[targetKey];
    if (!record || !sel || !sel.validation?.valid || !canRecover) return;

    setActiveKey(targetKey);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await executeSafeImageRecovery({
        record,
        file: sel.file,
        validation: sel.validation,
        actor: currentUser,
        onStep: (text) => setActiveStepText(text),
      });
      setRecoveredMap((prev) => ({
        ...prev,
        [targetKey]: {
          newUrl: res.newUrl,
          storagePath: res.storagePath,
          fileName: sel.file.name,
          sizeBytes: sel.file.size,
        },
      }));
      handleClearSelection(targetKey);
      setStatusMsg(
        `Đã khôi phục và xác minh thành công ảnh "${record.displayTitle}" lên Firebase Storage. Vui lòng kiểm tra lại hiển thị trên trang công khai.`,
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể khôi phục ảnh. Dữ liệu Firestore chưa bị thay đổi.'));
    } finally {
      setActiveKey(null);
      setActiveStepText('');
    }
  };

  const confirmRecord = records.find((r) => r.target.key === confirmTargetKey) || null;
  const confirmSelection = confirmTargetKey ? selections[confirmTargetKey] : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl sm:text-3xl font-bold text-[#332A23]">
            KHÔI PHỤC ẢNH TƯ LIỆU BỊ MẤT
          </h2>
          <p className="text-sm text-[#493326]/85 mt-1 leading-relaxed max-w-3xl">
            Công cụ khôi phục đúng 3 tệp ảnh JPG gốc bị mất vật lý trong quá trình kiểm toán Giai đoạn 2.0.
            Ảnh được kiểm tra phần mở rộng, MIME type, magic bytes JPEG, dung lượng tối đa 1 MB và khả năng giải mã — tuyệt đối không tự động nén, cắt hoặc chỉnh sửa ảnh gốc.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading || activeKey !== null}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#D7B875] bg-[#FFFFFF] text-xs font-semibold text-[#332A23] hover:bg-[#F5EBD6] disabled:opacity-60 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Kiểm tra lại trạng thái</span>
        </button>
      </div>

      {/* Persistent Storage Readiness Banner */}
      {storageStatus && (
        <div
          className={`rounded-lg border p-4 sm:p-5 space-y-2 ${
            storageStatus.ready
              ? 'bg-[#FFFFFF] border-[#A77B38]'
              : 'bg-[#7D1F25]/10 border-[#7D1F25]/50'
          }`}
        >
          <div className="flex items-start gap-3">
            {storageStatus.ready ? (
              <ShieldCheck className="w-5 h-5 text-[#A77B38] shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-[#7D1F25] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 text-xs sm:text-sm min-w-0 flex-1">
              <p className={`font-bold ${storageStatus.ready ? 'text-[#332A23]' : 'text-[#7D1F25]'}`}>
                {storageStatus.ready
                  ? `Lưu trữ bền vững đã sẵn sàng: ${storageStatus.bucket}`
                  : `ĐÃ DỪNG LƯU TRỮ: Firebase Storage chưa được thiết lập`}
              </p>
              <p className="text-[#493326] leading-relaxed">{storageStatus.message}</p>
              {!storageStatus.ready && (
                <div className="mt-2 p-3 rounded bg-[#FBF8F0] border border-[#D7B875]/70 text-xs text-[#493326] space-y-1">
                  <p className="font-semibold text-[#332A23]">
                    Hướng dẫn kích hoạt trước khi bấm tải lên (bắt buộc):
                  </p>
                  <p>
                    1. Mở <strong>Firebase Console</strong> → dự án <code>marklar-parity-slhpf</code> → mục{' '}
                    <strong>Storage</strong> → bấm <strong>Get started</strong> để tạo bucket{' '}
                    <code>{storageStatus.bucket}</code> (khuyến nghị region <code>asia-southeast1</code>).
                  </p>
                  <p>
                    2. Thiết lập Firebase Storage Rules cho phép đọc công khai vùng <code>public/recovered/*</code> và
                    chỉ tài khoản Quản trị viên/Ban Quản lý đã xác minh email mới được ghi.
                  </p>
                  <p>
                    3. Quay lại đây và bấm <strong>Kiểm tra lại trạng thái</strong>. Trong thời gian chờ, bạn vẫn có thể
                    chọn và xác thực trước cả 3 ảnh JPG gốc ngay trên giao diện này (không tự ghi tạm lên ổ đĩa Cloud Run).
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-md bg-[#7D1F25]/10 border border-[#7D1F25]/45 text-xs sm:text-sm text-[#7D1F25]">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-md bg-[#F5EBD6] border border-[#A77B38] text-xs sm:text-sm text-[#332A23]">
          {statusMsg}
        </div>
      )}

      {!canRecover && (
        <div className="p-4 rounded-md bg-[#F5EBD6] border border-[#D7B875] text-xs text-[#493326]">
          Chỉ <strong>Quản trị viên cao nhất</strong> hoặc <strong>Ban Quản lý</strong> mới có quyền khôi phục ảnh tư liệu gốc.
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#493326]">
          Đang truy xuất 3 bản ghi từ Firestore và kiểm tra trạng thái tệp vật lý...
        </div>
      ) : (
        <div className="space-y-6">
          {records.map((rec, index) => {
            const sel = selections[rec.target.key];
            const recovered = recoveredMap[rec.target.key];
            const isWorking = activeKey === rec.target.key;
            const urlOk = rec.urlCheck.state === 'ok';
            const canClickUpload =
              canRecover &&
              Boolean(storageStatus?.ready) &&
              Boolean(sel?.validation?.valid) &&
              activeKey === null &&
              rec.exists;

            return (
              <section
                key={rec.target.key}
                className="bg-[#FFFFFF] border border-[#D7B875]/70 rounded-lg overflow-hidden shadow-xs"
              >
                {/* Header */}
                <div className="px-5 py-4 bg-[#F5EBD6]/70 border-b border-[#D7B875]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7D1F25]">
                      Ảnh cần khôi phục #{index + 1} · {rec.target.collectionName} / {rec.target.docId}
                    </p>
                    <h3 className="font-serif-heritage text-lg sm:text-xl font-bold text-[#332A23] mt-0.5 break-words">
                      {rec.displayTitle}
                    </h3>
                    <p className="text-xs text-[#493326]/80 mt-0.5">{rec.subtitle}</p>
                  </div>

                  <div className="shrink-0">
                    {urlOk ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#A77B38]/15 border border-[#A77B38] text-xs font-semibold text-[#332A23]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#A77B38]" />
                        <span>Đang hoạt động</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7D1F25]/10 border border-[#7D1F25]/45 text-xs font-semibold text-[#7D1F25]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Mất tệp vật lý</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Existing record metadata & usage */}
                  <div className="lg:col-span-6 space-y-3 text-xs sm:text-sm">
                    <div className="space-y-1.5">
                      <p className="font-semibold text-[#332A23]">Tên tệp cũ:</p>
                      <code className="block px-3 py-1.5 rounded bg-[#FBF8F0] border border-[#D7B875]/55 font-mono-code text-xs break-all text-[#493326]">
                        {rec.target.legacyFileName}
                      </code>
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-semibold text-[#332A23]">Đường dẫn URL hiện lưu trong Firestore:</p>
                      <code className="block px-3 py-1.5 rounded bg-[#FBF8F0] border border-[#D7B875]/55 font-mono-code text-xs break-all text-[#493326]">
                        {rec.currentUrl}
                      </code>
                    </div>

                    <div className="space-y-1">
                      <p className="font-semibold text-[#332A23]">Trạng thái tệp hiện tại:</p>
                      <p className={urlOk ? 'text-[#332A23]' : 'text-[#7D1F25]'}>{rec.urlCheck.detail}</p>
                      {typeof rec.legacyMetaSizeBytes === 'number' && rec.legacyMetaSizeBytes > 0 && (
                        <p className="text-xs text-[#493326]/75">
                          Dung lượng ghi nhận cũ trong metadata: {formatBytesVi(rec.legacyMetaSizeBytes)} (chỉ tham khảo;
                          hệ thống áp dụng giới hạn <strong>≤ 1 MB</strong> cho ảnh gốc tải lên).
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <p className="font-semibold text-[#332A23]">Vị trí sử dụng trên website:</p>
                      <div className="flex flex-wrap gap-2">
                        {rec.target.usageLocations.map((loc) => (
                          <button
                            key={loc.route + loc.label}
                            type="button"
                            onClick={() => onNavigatePublic(loc.route)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#D7B875] bg-[#FBF8F0] text-xs font-medium text-[#493326] hover:border-[#7D1F25] hover:text-[#7D1F25]"
                          >
                            <span>{loc.label}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => onOpenAdminTab(rec.target.adminTab)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#A77B38] bg-[#F5EBD6]/70 text-xs font-medium text-[#332A23] hover:bg-[#F5EBD6]"
                        >
                          <span>Mở trong Quản trị</span>
                        </button>
                      </div>
                    </div>

                    {urlOk && (
                      <div className="pt-2 space-y-1.5">
                        <p className="text-xs font-semibold text-[#332A23]">Ảnh đang hiển thị từ URL hiện tại:</p>
                        <img
                          src={rec.currentUrl}
                          alt={rec.displayTitle}
                          className="max-h-44 rounded border border-[#D7B875]/60 object-contain bg-[#FBF8F0]"
                        />
                      </div>
                    )}

                    {recovered && (
                      <div className="p-3 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs space-y-1">
                        <p className="font-bold text-[#332A23]">Đã khôi phục trong phiên này</p>
                        <p>Tệp: {recovered.fileName} ({formatBytesVi(recovered.sizeBytes)})</p>
                        <p className="break-all">Đường dẫn Storage: <code>{recovered.storagePath}</code></p>
                      </div>
                    )}
                  </div>

                  {/* Right: Device file picker, preview, strict validation checklist & confirm upload */}
                  <div className="lg:col-span-6 space-y-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#F5EBD6] border border-[#A77B38] text-xs font-semibold text-[#332A23] cursor-pointer hover:bg-[#D7B875]/45">
                        <Upload className="w-4 h-4 text-[#7D1F25]" />
                        <span>Chọn ảnh JPG từ thiết bị</span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,image/jpeg"
                          className="hidden"
                          disabled={activeKey !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleSelectFile(rec.target.key, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {sel && (
                        <button
                          type="button"
                          onClick={() => handleClearSelection(rec.target.key)}
                          disabled={isWorking}
                          className="px-3 py-2 rounded-md border border-[#D7B875] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
                        >
                          Bỏ chọn
                        </button>
                      )}
                    </div>

                    {!sel ? (
                      <div className="border-2 border-dashed border-[#D7B875]/75 rounded-lg p-6 text-center bg-[#FBF8F0] space-y-1.5">
                        <ImageIcon className="w-8 h-8 text-[#A77B38]/80 mx-auto" />
                        <p className="text-xs font-medium text-[#493326]">
                          Chưa chọn tệp ảnh gốc. Ảnh sẽ không tự động tải lên khi chọn.
                        </p>
                        <p className="text-[11px] text-[#493326]/70">
                          Hỗ trợ .jpg / .jpeg · Tối đa 1 MB (1.048.576 byte) · Giữ nguyên nội dung gốc
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {/* Preview + basic info */}
                        <div className="bg-[#FBF8F0] border border-[#D7B875]/70 rounded-lg p-3 flex flex-col sm:flex-row gap-3.5 items-start">
                          <img
                            src={sel.previewUrl}
                            alt={`Xem trước ${sel.file.name}`}
                            className="w-full sm:w-36 h-36 rounded border border-[#D7B875]/60 object-contain bg-[#FFFFFF] shrink-0"
                          />
                          <div className="text-xs space-y-1 min-w-0 flex-1">
                            <p className="font-semibold text-[#332A23] break-all">{sel.file.name}</p>
                            <p className="text-[#493326]">
                              Dung lượng: <strong>{formatBytesVi(sel.file.size)}</strong> (
                              {sel.file.size.toLocaleString('vi-VN')} byte)
                            </p>
                            <p className="text-[#493326]">
                              MIME trình duyệt: <code>{sel.file.type || 'trống'}</code>
                            </p>
                            {sel.validation?.width && sel.validation?.height && (
                              <p className="text-[#493326]">
                                Kích thước ảnh: <strong>{sel.validation.width} × {sel.validation.height} px</strong>
                              </p>
                            )}
                            {sel.validation?.sha256 && (
                              <p className="text-[11px] text-[#493326]/75 break-all">
                                SHA-256: <code className="font-mono-code">{sel.validation.sha256.slice(0, 24)}…</code>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Validation checklist */}
                        <div className="border border-[#D7B875]/55 rounded-lg p-3 space-y-2 bg-[#FFFFFF]">
                          <p className="text-xs font-bold text-[#332A23]">
                            Trạng thái xác thực ảnh gốc:
                          </p>
                          {sel.validating ? (
                            <p className="text-xs text-[#493326]">Đang kiểm tra magic bytes JPEG và giải mã ảnh...</p>
                          ) : sel.validation ? (
                            <ul className="space-y-1.5 text-xs">
                              {sel.validation.checks.map((chk) => (
                                <li key={chk.key} className="flex items-start gap-2">
                                  {chk.passed ? (
                                    <CheckCircle2 className="w-4 h-4 text-[#A77B38] shrink-0 mt-0.5" />
                                  ) : (
                                    <XCircle className="w-4 h-4 text-[#7D1F25] shrink-0 mt-0.5" />
                                  )}
                                  <span className={chk.passed ? 'text-[#332A23]' : 'text-[#7D1F25] font-medium'}>
                                    <strong>{chk.label}:</strong> {chk.detail}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : null}

                          {sel.validation && !sel.validation.valid && sel.validation.rejectionReason && (
                            <div className="mt-2 p-2.5 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25] font-medium">
                              Đã từ chối tệp: {sel.validation.rejectionReason}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <button
                        type="button"
                        disabled={!canClickUpload}
                        onClick={() => setConfirmTargetKey(rec.target.key)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <HardDriveUpload className="w-4 h-4" />
                        <span>
                          {isWorking ? activeStepText || 'Đang khôi phục...' : 'Tải lên và khôi phục'}
                        </span>
                      </button>

                      {sel?.validation?.valid && !storageStatus?.ready && (
                        <p className="text-[11px] text-[#7D1F25]">
                          Ảnh đã đạt kiểm tra hợp lệ, nhưng nút khôi phục tạm khóa do Firebase Storage chưa được kích hoạt (không lưu tạm lên ổ đĩa Cloud Run).
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Post-recovery verification checklist */}
      <div className="bg-[#F5EBD6]/70 border border-[#D7B875] rounded-lg p-5 space-y-2 text-xs text-[#493326] leading-relaxed">
        <p className="font-bold text-[#332A23] text-sm">
          Danh sách kiểm tra sau khi tải lên khôi phục từng ảnh
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Mở trang quản trị (Thư viện Hình ảnh / Ban Tế tự) xác nhận ảnh hiển thị đúng và giữ nguyên metadata cũ.</li>
          <li>Mở các trang công khai tương ứng (Trang chủ, Thư viện tư liệu số, Giới thiệu) xác nhận ảnh tải rõ nét.</li>
          <li>Tải lại trang (F5 / Ctrl+Shift+R) xác nhận URL mới từ Firebase Storage vẫn hoạt động bền vững.</li>
          <li>Kiểm tra hiển thị trên cả máy tính và điện thoại; xác nhận không còn HTTP 403, 404 hay phản hồi HTML thay cho ảnh.</li>
          <li>Mở mục <strong>Nhật ký hoạt động</strong> xác nhận hệ thống đã ghi nhận người thực hiện, thời gian, tên tệp, dung lượng và vị trí lưu.</li>
        </ul>
      </div>

      <ConfirmModal
        open={Boolean(confirmRecord && confirmSelection)}
        title="Xác nhận tải lên và khôi phục ảnh gốc"
        message={
          confirmRecord && confirmSelection
            ? `Bạn chuẩn bị tải ảnh gốc "${confirmSelection.file.name}" (${formatBytesVi(confirmSelection.file.size)}) lên Firebase Storage và cập nhật đường dẫn ảnh cho bản ghi ${confirmRecord.target.collectionName}/${confirmRecord.target.docId}. URL cũ (${confirmRecord.currentUrl}) chỉ được thay thế sau khi tệp mới đã tải lên và xác minh toàn vẹn JPEG thành công. Tiếp tục?`
            : ''
        }
        confirmLabel="Xác nhận tải lên và khôi phục"
        danger={false}
        onCancel={() => setConfirmTargetKey(null)}
        onConfirm={async () => {
          const k = confirmTargetKey;
          setConfirmTargetKey(null);
          if (k) await handleConfirmedRecover(k);
        }}
      />
    </div>
  );
}
