import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Database,
  ExternalLink,
  FilePlus2,
  FlaskConical,
  GitBranch,
  HardDriveUpload,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Video,
  XCircle,
} from 'lucide-react';
import firebaseConfig from '../../../firebase-applet-config.json';
import type { StaffAccount } from '../../types.ts';
import { formatBytesVi, toVietnameseError } from '../../lib/errorMessages.ts';
import {
  checkHybridStorageStatus,
  commitCreateOriginalDocument,
  commitExistingDocumentUrlUpdate,
  loadLiveMissingImageTargets,
  prepareVerifiedRecoveryAssets,
  runGitHubPagesProbeTest,
  runGoogleDriveProbeTest,
  type HybridStorageStatusSummary,
  type JpegValidationResult,
  type LiveTargetRecord,
  type PreparedRecoveryAssets,
  type ProbeTestResult,
  validateJpegFileClient,
} from '../../lib/imageRecovery.ts';
import {
  assertExpectedDatabaseConfig,
  createEmptyCommitteeDraft,
  createEmptyMediaDraft,
  validateCommitteeMemberCreateDraft,
  validateMediaItemCreateDraft,
  type CommitteeMemberCreateDraft,
  type MediaItemCreateDraft,
} from '../../lib/recoveryDocumentBuilder.ts';
import {
  clearDriveAccessToken,
  connectGoogleDriveWithPopup,
  hasDriveAccessToken,
} from '../../lib/storage/index.ts';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';
import { RecoveryDocumentForm } from '../../components/RecoveryDocumentForm.tsx';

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
  const [storageStatus, setStorageStatus] = useState<HybridStorageStatusSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [driveConnectedInRam, setDriveConnectedInRam] = useState(hasDriveAccessToken());
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [probeBusy, setProbeBusy] = useState<'google_drive' | 'github_pages' | null>(null);
  const [probeResults, setProbeResults] = useState<
    Partial<Record<'google_drive' | 'github_pages', ProbeTestResult>>
  >({});
  const [confirmProbe, setConfirmProbe] = useState<'google_drive' | 'github_pages' | null>(null);

  const [selections, setSelections] = useState<Record<string, SelectionState | undefined>>({});
  const [preparedMap, setPreparedMap] = useState<Record<string, PreparedRecoveryAssets | undefined>>({});
  const [mediaDrafts, setMediaDrafts] = useState<Record<string, MediaItemCreateDraft>>({});
  const [committeeDrafts, setCommitteeDrafts] = useState<Record<string, CommitteeMemberCreateDraft>>({});

  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [activeStepText, setActiveStepText] = useState('');
  const [confirmPrepareKey, setConfirmPrepareKey] = useState<string | null>(null);
  const [confirmCommitKey, setConfirmCommitKey] = useState<string | null>(null);
  const [completedMap, setCompletedMap] = useState<
    Record<string, { mode: 'updated' | 'created'; publicUrl: string; storagePath: string; driveId: string }>
  >({});

  const selectionsRef = useRef(selections);
  selectionsRef.current = selections;

  useEffect(() => {
    return () => {
      Object.values(selectionsRef.current).forEach((sel) => {
        if (sel?.previewUrl) URL.revokeObjectURL(sel.previewUrl);
      });
    };
  }, []);

  // Verify database identity strictly before allowing any controlled document creation or write
  const actualProjectId = firebaseConfig.projectId;
  const actualDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
  let dbGuardError = '';
  try {
    assertExpectedDatabaseConfig(actualProjectId, actualDatabaseId);
  } catch (err) {
    dbGuardError = err instanceof Error ? err.message : 'Cấu hình database chưa được xác minh.';
  }
  const dbVerified = dbGuardError === '';

  const canRecover =
    currentUser.role === 'super_admin' || currentUser.role === 'management_board';

  const getMediaDraft = (key: string): MediaItemCreateDraft =>
    mediaDrafts[key] || createEmptyMediaDraft();
  const getCommitteeDraft = (key: string): CommitteeMemberCreateDraft =>
    committeeDrafts[key] || createEmptyCommitteeDraft();

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [liveRecords, storage] = await Promise.all([
        loadLiveMissingImageTargets(),
        checkHybridStorageStatus(),
      ]);
      setRecords(liveRecords);
      setStorageStatus(storage);
      setDriveConnectedInRam(hasDriveAccessToken());
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách ảnh cần khôi phục.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleConnectGoogleDrive = async () => {
    setConnectingDrive(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await connectGoogleDriveWithPopup();
      setDriveConnectedInRam(true);
      const storage = await checkHybridStorageStatus();
      setStorageStatus(storage);
      setStatusMsg(
        storage.googleDrive.ready
          ? 'Đã kết nối Google Drive (scope tối thiểu drive.file). Mã truy cập chỉ giữ tạm trong RAM của phiên làm việc này.'
          : storage.googleDrive.detail,
      );
    } catch (err) {
      setErrorMsg(
        toVietnameseError(err, 'Chưa thể kết nối Google Drive qua cửa sổ xác thực Google chính thức.'),
      );
    } finally {
      setConnectingDrive(false);
    }
  };

  const handleDisconnectGoogleDrive = async () => {
    clearDriveAccessToken();
    setDriveConnectedInRam(false);
    setStatusMsg('Đã xóa mã truy cập Google Drive khỏi bộ nhớ RAM của phiên hiện tại.');
    const storage = await checkHybridStorageStatus();
    setStorageStatus(storage);
  };

  const handleRunProbe = async (providerId: 'google_drive' | 'github_pages') => {
    setProbeBusy(providerId);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const result =
        providerId === 'google_drive'
          ? await runGoogleDriveProbeTest()
          : await runGitHubPagesProbeTest((msg) => setStatusMsg(msg));
      setProbeResults((prev) => ({ ...prev, [providerId]: result }));
      if (result.ok) {
        setStatusMsg(result.detail);
      } else {
        setErrorMsg(result.detail);
      }
    } finally {
      setProbeBusy(null);
    }
  };

  const handleSelectFile = async (targetKey: string, file: File) => {
    setErrorMsg('');
    setStatusMsg('');

    const previous = selections[targetKey];
    if (previous?.previewUrl) {
      URL.revokeObjectURL(previous.previewUrl);
    }

    // Selecting a new file clears any previous prepared upload state for this card
    setPreparedMap((prev) => {
      const next = { ...prev };
      delete next[targetKey];
      return next;
    });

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
    setPreparedMap((prev) => {
      const next = { ...prev };
      delete next[targetKey];
      return next;
    });
  };

  // PHASE 1: Upload to Drive + publish to GitHub Pages + verify SHA-256 ONLY (NO Firestore write!)
  const handleConfirmedPrepareAssets = async (targetKey: string) => {
    const record = records.find((r) => r.target.key === targetKey);
    const sel = selections[targetKey];
    if (!record || !sel || !sel.validation?.valid || !canRecover || !dbVerified) return;

    setActiveKey(targetKey);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const assets = await prepareVerifiedRecoveryAssets({
        record,
        file: sel.file,
        validation: sel.validation,
        actor: currentUser,
        onStep: (text) => setActiveStepText(text),
      });
      setPreparedMap((prev) => ({ ...prev, [targetKey]: assets }));
      setStatusMsg(
        `Đã hoàn tất Bước 1 (Drive + GitHub Pages đã xác minh SHA-256 ${assets.sha256.slice(0, 12)}…). Hệ thống CHƯA ghi Firestore — vui lòng kiểm tra bản xem trước bên dưới rồi xác nhận riêng.`,
      );
    } catch (err) {
      setErrorMsg(
        toVietnameseError(err, 'Không thể hoàn tất tải & xác minh tệp. Dữ liệu Firestore chưa bị thay đổi.'),
      );
    } finally {
      setActiveKey(null);
      setActiveStepText('');
    }
  };

  // PHASE 2: Explicit Firestore write AFTER admin reviews complete preview and confirms separately
  const handleConfirmedCommitFirestore = async (targetKey: string) => {
    const record = records.find((r) => r.target.key === targetKey);
    const assets = preparedMap[targetKey];
    if (!record || !assets || !canRecover || !dbVerified) return;

    setActiveKey(targetKey);
    setActiveStepText(
      record.exists
        ? 'Đang cập nhật URL vào document hiện tại...'
        : 'Đang kiểm tra chống ghi đè và tạo mới document đúng ID gốc...',
    );
    setErrorMsg('');
    setStatusMsg('');

    try {
      if (record.exists) {
        await commitExistingDocumentUrlUpdate({
          record,
          assets,
          actor: currentUser,
        });
        setCompletedMap((prev) => ({
          ...prev,
          [targetKey]: {
            mode: 'updated',
            publicUrl: assets.publicUrl,
            storagePath: assets.githubRef.storagePath,
            driveId: assets.driveRef.externalId,
          },
        }));
        setStatusMsg(
          `Đã cập nhật URL ảnh mới vào document ${record.target.collectionName}/${record.target.docId} và ghi nhận nhật ký hoạt động.`,
        );
      } else {
        await commitCreateOriginalDocument({
          record,
          assets,
          actor: currentUser,
          mediaDraft:
            record.target.collectionName === 'media_items' ? getMediaDraft(targetKey) : undefined,
          committeeDraft:
            record.target.collectionName === 'committee_members'
              ? getCommitteeDraft(targetKey)
              : undefined,
        });
        setCompletedMap((prev) => ({
          ...prev,
          [targetKey]: {
            mode: 'created',
            publicUrl: assets.publicUrl,
            storagePath: assets.githubRef.storagePath,
            driveId: assets.driveRef.externalId,
          },
        }));
        setStatusMsg(
          `Đã tạo mới document ${record.target.collectionName}/${record.target.docId} bằng đúng ID gốc và ghi nhận nhật ký hoạt động.`,
        );
      }
      handleClearSelection(targetKey);
      await loadAll();
    } catch (err) {
      setErrorMsg(
        toVietnameseError(
          err,
          'Không thể ghi document vào Firestore. Các tệp đã xác minh trên Drive và GitHub Pages vẫn được giữ nguyên.',
        ),
      );
    } finally {
      setActiveKey(null);
      setActiveStepText('');
    }
  };

  const confirmPrepareRecord = records.find((r) => r.target.key === confirmPrepareKey) || null;
  const confirmPrepareSel = confirmPrepareKey ? selections[confirmPrepareKey] : undefined;
  const confirmCommitRecord = records.find((r) => r.target.key === confirmCommitKey) || null;
  const confirmCommitAssets = confirmCommitKey ? preparedMap[confirmCommitKey] : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl sm:text-3xl font-bold text-[#332A23]">
            KHÔI PHỤC ẢNH TƯ LIỆU BỊ MẤT (HYBRID 0 ĐỒNG)
          </h2>
          <p className="text-sm text-[#493326]/85 mt-1 leading-relaxed max-w-3xl">
            Hỗ trợ hai chế độ tách biệt: <strong>cập nhật URL vào document hiện tại</strong> hoặc{' '}
            <strong>tạo mới đúng Document ID gốc có kiểm soát</strong> khi bản ghi chưa tồn tại. Quy trình
            tách làm 2 bước: (1) tải & xác minh SHA-256 trên Drive + GitHub Pages, (2) xem trước hoàn chỉnh và xác nhận riêng trước khi ghi Firestore.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading || activeKey !== null || probeBusy !== null}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#D7B875] bg-[#FFFFFF] text-xs font-semibold text-[#332A23] hover:bg-[#F5EBD6] disabled:opacity-60 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Kiểm tra lại trạng thái</span>
        </button>
      </div>

      {/* Verified Database Identity Guard */}
      <div
        className={`rounded-lg border px-4 py-3 flex items-start gap-2.5 text-xs ${
          dbVerified
            ? 'bg-[#FFFFFF] border-[#A77B38] text-[#332A23]'
            : 'bg-[#7D1F25]/10 border-[#7D1F25] text-[#7D1F25]'
        }`}
      >
        {dbVerified ? (
          <Database className="w-4 h-4 text-[#A77B38] shrink-0 mt-0.5" />
        ) : (
          <ShieldAlert className="w-4 h-4 text-[#7D1F25] shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 space-y-0.5 leading-relaxed">
          <p className="font-semibold">
            {dbVerified
              ? 'Đã khóa định danh database đích trước khi khôi phục:'
              : 'ĐÃ CHẶN TẠO DOCUMENT: Chưa xác minh được database đích'}
          </p>
          <p className="font-mono-code break-all text-[11px]">
            Project: {actualProjectId || 'trống'} · Database: {actualDatabaseId || 'trống'}
          </p>
          {!dbVerified && <p>{dbGuardError}</p>}
        </div>
      </div>

      {/* Hybrid Zero-Cost Provider Readiness Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Google Drive Vault Card */}
        <div
          className={`rounded-lg border p-4 sm:p-5 space-y-3 ${
            storageStatus?.googleDrive.ready
              ? 'bg-[#FFFFFF] border-[#A77B38]'
              : 'bg-[#FBF8F0] border-[#D7B875]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Cloud
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  storageStatus?.googleDrive.ready ? 'text-[#A77B38]' : 'text-[#7D1F25]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#332A23]">
                  Google Drive — Kho bản gốc & nội bộ
                </p>
                <p className="text-xs text-[#493326] mt-0.5 leading-relaxed">
                  {storageStatus?.googleDrive.detail ||
                    'Đang kiểm tra phiên kết nối Google Drive trong RAM...'}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                storageStatus?.googleDrive.ready
                  ? 'bg-[#A77B38]/15 border-[#A77B38] text-[#332A23]'
                  : 'bg-[#7D1F25]/10 border-[#7D1F25]/40 text-[#7D1F25]'
              }`}
            >
              {storageStatus?.googleDrive.ready ? 'Đã kết nối' : 'Chưa kết nối'}
            </span>
          </div>

          <p className="text-[11px] text-[#493326]/80 leading-relaxed">
            Xác thực qua cửa sổ Google chính thức với quyền tối thiểu <code>drive.file</code>. Mã truy cập chỉ giữ trong RAM của tab này.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleConnectGoogleDrive}
              disabled={connectingDrive || activeKey !== null}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#A77B38] bg-[#FFFFFF] hover:bg-[#F5EBD6] text-xs font-semibold text-[#332A23] disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4 text-[#7D1F25]" />
              <span>
                {connectingDrive
                  ? 'Đang mở cửa sổ Google...'
                  : driveConnectedInRam
                    ? 'Kết nối lại Google Drive'
                    : 'Kết nối Google Drive'}
              </span>
            </button>
            {driveConnectedInRam && (
              <button
                type="button"
                onClick={handleDisconnectGoogleDrive}
                disabled={activeKey !== null}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#D7B875] bg-[#FBF8F0] hover:bg-[#F5EBD6] text-xs font-medium text-[#493326]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Ngắt phiên RAM</span>
              </button>
            )}
          </div>
        </div>

        {/* GitHub Pages Public Delivery Card */}
        <div
          className={`rounded-lg border p-4 sm:p-5 space-y-3 ${
            storageStatus?.githubPages.ready
              ? 'bg-[#FFFFFF] border-[#A77B38]'
              : 'bg-[#7D1F25]/5 border-[#7D1F25]/40'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <GitBranch
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  storageStatus?.githubPages.ready ? 'text-[#A77B38]' : 'text-[#7D1F25]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#332A23]">
                  GitHub Pages — Hiển thị công khai đã duyệt
                </p>
                <p className="text-xs text-[#493326] mt-0.5 leading-relaxed">
                  {storageStatus?.githubPages.detail ||
                    'Đang kiểm tra trạng thái Secrets trên máy chủ...'}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                storageStatus?.githubPages.ready
                  ? 'bg-[#A77B38]/15 border-[#A77B38] text-[#332A23]'
                  : 'bg-[#7D1F25]/10 border-[#7D1F25]/40 text-[#7D1F25]'
              }`}
            >
              {storageStatus?.githubPages.ready ? 'Sẵn sàng' : 'Thiếu Secrets'}
            </span>
          </div>

          {!storageStatus?.githubPages.ready && (
            <div className="p-3 rounded bg-[#FBF8F0] border border-[#D7B875]/75 text-[11px] text-[#493326] space-y-1 leading-relaxed">
              <p className="font-semibold text-[#332A23]">
                Cần cấu hình trong AI Studio Secrets (chỉ phía máy chủ):
              </p>
              <p className="font-mono-code break-words">
                GITHUB_TOKEN · GITHUB_OWNER · GITHUB_REPO · GITHUB_BRANCH · GITHUB_PAGES_BASE_URL
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Video Note Strip */}
      <div className="rounded-md border border-[#D7B875]/60 bg-[#F5EBD6]/50 px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#493326]">
        <Video className="w-4 h-4 text-[#7D1F25] shrink-0" />
        <span>
          <strong>YouTube Embed:</strong> Tiếp tục sử dụng cho video lễ hội và tư liệu qua{' '}
          <code>youtube-nocookie.com/embed/</code>.
        </span>
      </div>

      {/* Safe Non-Firestore Probe Test Panel */}
      {canRecover && (
        <div className="rounded-lg border border-[#D7B875] bg-[#FFFFFF] p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <FlaskConical className="w-4.5 h-4.5 text-[#7D1F25] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#332A23]">
                Kiểm thử kết nối & toàn vẹn (tệp thử nghiệm an toàn 1×1 JPG)
              </p>
              <p className="text-xs text-[#493326]/85 leading-relaxed">
                Tạo ảnh thử nghiệm tối giản để kiểm tra tải lên, đọc lại và khớp SHA-256 trên từng kho. <strong>Tuyệt đối không chạm tới Firestore</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!storageStatus?.googleDrive.ready || probeBusy !== null || activeKey !== null}
              onClick={() => setConfirmProbe('google_drive')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#A77B38] bg-[#F5EBD6] hover:bg-[#D7B875]/50 text-xs font-semibold text-[#332A23] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Cloud className="w-3.5 h-3.5 text-[#7D1F25]" />
              <span>
                {probeBusy === 'google_drive' ? 'Đang kiểm thử Drive...' : 'Thử tải & SHA-256 trên Drive'}
              </span>
            </button>

            <button
              type="button"
              disabled={!storageStatus?.githubPages.ready || probeBusy !== null || activeKey !== null}
              onClick={() => setConfirmProbe('github_pages')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#A77B38] bg-[#F5EBD6] hover:bg-[#D7B875]/50 text-xs font-semibold text-[#332A23] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#7D1F25]" />
              <span>
                {probeBusy === 'github_pages' ? 'Đang kiểm thử GitHub...' : 'Thử xuất bản & đọc lại GitHub'}
              </span>
            </button>
          </div>

          {(probeResults.google_drive || probeResults.github_pages) && (
            <div className="space-y-2 pt-1 text-xs">
              {(['google_drive', 'github_pages'] as const).map((pid) => {
                const pr = probeResults[pid];
                if (!pr) return null;
                return (
                  <div
                    key={pid}
                    className={`p-2.5 rounded border ${
                      pr.ok
                        ? 'bg-[#F5EBD6]/60 border-[#A77B38] text-[#332A23]'
                        : 'bg-[#7D1F25]/10 border-[#7D1F25]/40 text-[#7D1F25]'
                    }`}
                  >
                    <p className="font-semibold">
                      {pid === 'google_drive' ? 'Google Drive' : 'GitHub Pages'}: {pr.ok ? 'ĐẠT' : 'CHƯA ĐẠT'}
                    </p>
                    <p className="mt-0.5 break-all">{pr.detail}</p>
                  </div>
                );
              })}
            </div>
          )}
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
            const prepared = preparedMap[rec.target.key];
            const completed = completedMap[rec.target.key];
            const isWorking = activeKey === rec.target.key;
            const urlOk = rec.urlCheck.state === 'ok';
            const mediaDraft = getMediaDraft(rec.target.key);
            const committeeDraft = getCommitteeDraft(rec.target.key);
            const draftErrors = rec.exists
              ? []
              : rec.target.collectionName === 'media_items'
                ? validateMediaItemCreateDraft(mediaDraft)
                : validateCommitteeMemberCreateDraft(committeeDraft);

            const canPrepareUpload =
              canRecover &&
              dbVerified &&
              Boolean(storageStatus?.ready) &&
              Boolean(sel?.validation?.valid) &&
              activeKey === null &&
              !prepared;

            const canCommitFirestore =
              canRecover &&
              dbVerified &&
              Boolean(prepared) &&
              draftErrors.length === 0 &&
              activeKey === null;

            return (
              <section
                key={rec.target.key}
                className="bg-[#FFFFFF] border border-[#D7B875]/70 rounded-lg overflow-hidden shadow-xs"
              >
                {/* Header with explicit Mode badge */}
                <div className="px-5 py-4 bg-[#F5EBD6]/70 border-b border-[#D7B875]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7D1F25]">
                      Bản ghi #{index + 1} · {rec.target.collectionName} / {rec.target.docId}
                    </p>
                    <h3 className="font-serif-heritage text-lg sm:text-xl font-bold text-[#332A23] mt-0.5 break-words">
                      {rec.exists ? rec.displayTitle : `Chưa có bản ghi trong database hiện tại`}
                    </h3>
                    <p className="text-xs text-[#493326]/80 mt-0.5">
                      {rec.exists
                        ? rec.subtitle
                        : `Chế độ khả dụng: Tạo mới document bằng đúng ID gốc (${rec.target.docId}) — không tự sinh ID.`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rec.exists ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#A77B38]/15 border border-[#A77B38] text-xs font-semibold text-[#332A23]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#A77B38]" />
                        <span>Document tồn tại · Cập nhật URL</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7D1F25]/10 border border-[#7D1F25]/45 text-xs font-semibold text-[#7D1F25]">
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>Chưa tồn tại · Tạo đúng ID gốc</span>
                      </span>
                    )}

                    {urlOk && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EBD6] border border-[#A77B38] text-xs font-semibold text-[#332A23]">
                        <span>URL đang hoạt động</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left: Record metadata & usage */}
                    <div className="lg:col-span-6 space-y-3 text-xs sm:text-sm">
                      <div className="space-y-1.5">
                        <p className="font-semibold text-[#332A23]">Tên tệp cũ:</p>
                        <code className="block px-3 py-1.5 rounded bg-[#FBF8F0] border border-[#D7B875]/55 font-mono-code text-xs break-all text-[#493326]">
                          {rec.target.legacyFileName}
                        </code>
                      </div>

                      <div className="space-y-1.5">
                        <p className="font-semibold text-[#332A23]">Đường dẫn URL cũ:</p>
                        <code className="block px-3 py-1.5 rounded bg-[#FBF8F0] border border-[#D7B875]/55 font-mono-code text-xs break-all text-[#493326]">
                          {rec.currentUrl}
                        </code>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-[#332A23]">Trạng thái URL & document:</p>
                        <p className={urlOk ? 'text-[#332A23]' : 'text-[#7D1F25]'}>{rec.urlCheck.detail}</p>
                        {!rec.exists && (
                          <p className="text-xs text-[#493326]/80">
                            Không tự suy luận bản ghi đã bị xóa vĩnh viễn; bản ghi có thể còn nằm trên dự án/database trước khi remix.
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <p className="font-semibold text-[#332A23]">Vị trí hiển thị liên quan:</p>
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

                      {urlOk && rec.exists && (
                        <div className="pt-2 space-y-1.5">
                          <p className="text-xs font-semibold text-[#332A23]">Ảnh đang hiển thị:</p>
                          <img
                            src={rec.currentUrl}
                            alt={rec.displayTitle}
                            className="max-h-44 rounded border border-[#D7B875]/60 object-contain bg-[#FBF8F0]"
                          />
                        </div>
                      )}

                      {completed && (
                        <div className="p-3 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs space-y-1">
                          <p className="font-bold text-[#332A23]">
                            {completed.mode === 'created'
                              ? 'Đã tạo mới đúng ID gốc trong phiên này'
                              : 'Đã cập nhật URL document trong phiên này'}
                          </p>
                          <p className="break-all">Drive ID: <code>{completed.driveId}</code></p>
                          <p className="break-all">GitHub path: <code>{completed.storagePath}</code></p>
                        </div>
                      )}
                    </div>

                    {/* Right: Phase 1 — Select, validate, upload & verify assets (NO Firestore write) */}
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
                          <div className="bg-[#FBF8F0] border border-[#D7B875]/70 rounded-lg p-3 flex flex-col sm:flex-row gap-3.5 items-start">
                            <img
                              src={sel.previewUrl}
                              alt={`Xem trước ${sel.file.name}`}
                              className="w-full sm:w-32 h-32 rounded border border-[#D7B875]/60 object-contain bg-[#FFFFFF] shrink-0"
                            />
                            <div className="text-xs space-y-1 min-w-0 flex-1">
                              <p className="font-semibold text-[#332A23] break-all">{sel.file.name}</p>
                              <p className="text-[#493326]">
                                Dung lượng: <strong>{formatBytesVi(sel.file.size)}</strong> ({sel.file.size.toLocaleString('vi-VN')} byte)
                              </p>
                              <p className="text-[#493326]">
                                MIME: <code>{sel.file.type || 'trống'}</code>
                              </p>
                              {sel.validation?.width && sel.validation?.height && (
                                <p className="text-[#493326]">
                                  Kích thước: <strong>{sel.validation.width} × {sel.validation.height} px</strong>
                                </p>
                              )}
                              {sel.validation?.sha256 && (
                                <p className="text-[11px] text-[#493326]/75 break-all">
                                  SHA-256: <code className="font-mono-code">{sel.validation.sha256.slice(0, 24)}…</code>
                                </p>
                              )}
                            </div>
                          </div>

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
                          </div>
                        </div>
                      )}

                      {/* Phase 1 Action Button (NEVER writes Firestore!) */}
                      <button
                        type="button"
                        disabled={!canPrepareUpload}
                        onClick={() => setConfirmPrepareKey(rec.target.key)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-[#A77B38] bg-[#F5EBD6] hover:bg-[#D7B875]/55 text-[#332A23] text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <HardDriveUpload className="w-4 h-4 text-[#7D1F25]" />
                        <span>
                          {isWorking && !prepared
                            ? activeStepText || 'Đang tải & xác minh...'
                            : prepared
                              ? 'Bước 1 đã xong: Drive + GitHub đã xác minh SHA-256'
                              : 'Bước 1: Tải & xác minh Drive + GitHub (Chưa ghi Firestore)'}
                        </span>
                      </button>

                      {prepared && (
                        <div className="p-3 rounded-md bg-[#F5EBD6]/70 border border-[#A77B38] text-xs space-y-1 text-[#332A23]">
                          <p className="font-bold flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-[#A77B38]" />
                            <span>Đã xác minh 2 bản (CHƯA ghi Firestore)</span>
                          </p>
                          <p className="break-all">Drive ID: <code>{prepared.driveRef.externalId}</code></p>
                          <p className="break-all">URL công khai: <code>{prepared.publicUrl}</code></p>
                          <p className="break-all">SHA-256: <code className="font-mono-code">{prepared.sha256.slice(0, 28)}…</code></p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Missing Document Mode: Mandatory Metadata Form + Complete JSON Preview */}
                  {!rec.exists && (
                    <RecoveryDocumentForm
                      collectionName={rec.target.collectionName}
                      docId={rec.target.docId}
                      fallbackHint={rec.target.fallbackLabel}
                      mediaDraft={mediaDraft}
                      committeeDraft={committeeDraft}
                      onChangeMedia={(next) =>
                        setMediaDrafts((prev) => ({ ...prev, [rec.target.key]: next }))
                      }
                      onChangeCommittee={(next) =>
                        setCommitteeDrafts((prev) => ({ ...prev, [rec.target.key]: next }))
                      }
                      preparedAssets={prepared}
                      managerUid={currentUser.uid}
                      managerName={currentUser.displayName}
                      disabled={activeKey !== null}
                    />
                  )}

                  {/* Existing Document Mode: URL Update Preview */}
                  {rec.exists && prepared && (
                    <div className="rounded-lg border border-[#A77B38]/70 bg-[#FBF8F0] p-4 space-y-2 text-xs">
                      <p className="font-bold text-[#332A23]">
                        Xem trước cập nhật URL (chỉ sửa trường ảnh, giữ nguyên metadata & createdAt):
                      </p>
                      <pre className="text-[11px] font-mono-code text-[#493326] overflow-x-auto whitespace-pre-wrap break-all">
                        {JSON.stringify(
                          {
                            _target: `${rec.target.collectionName}/${rec.target.docId} (updateDoc)`,
                            ...(rec.target.collectionName === 'media_items'
                              ? {
                                  fileUrl: prepared.publicUrl,
                                  thumbnailUrl: prepared.publicUrl,
                                  mimeType: 'image/jpeg',
                                  fileSizeBytes: prepared.sizeBytes,
                                }
                              : { avatarUrl: prepared.publicUrl }),
                            updatedAt: 'serverTimestamp()',
                          },
                          null,
                          2,
                        )}
                      </pre>
                    </div>
                  )}

                  {/* Phase 2 Action Button: Separate Explicit Confirmation to Write Firestore */}
                  <div className="pt-1 space-y-1.5">
                    <button
                      type="button"
                      disabled={!canCommitFirestore}
                      onClick={() => setConfirmCommitKey(rec.target.key)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {rec.exists ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <FilePlus2 className="w-4 h-4" />
                      )}
                      <span>
                        {isWorking && prepared
                          ? activeStepText || 'Đang ghi Firestore...'
                          : rec.exists
                            ? 'Bước 2: Xác nhận cập nhật URL vào document hiện tại'
                            : 'Bước 2: Xác nhận tạo document mới đúng ID gốc'}
                      </span>
                    </button>

                    {!prepared && (
                      <p className="text-[11px] text-[#493326]/75">
                        Nút Bước 2 chỉ mở khóa sau khi Bước 1 đã lưu thành công cả Google Drive lẫn GitHub Pages và xác nhận SHA-256 khớp.
                      </p>
                    )}
                    {prepared && !rec.exists && draftErrors.length > 0 && (
                      <p className="text-[11px] text-[#7D1F25]">
                        Còn {draftErrors.length} trường metadata bắt buộc chưa hợp lệ ở biểu mẫu phía trên.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal 1: Confirm Phase 1 Upload & Verification (NO Firestore Write) */}
      <ConfirmModal
        open={Boolean(confirmPrepareRecord && confirmPrepareSel)}
        title="Xác nhận Bước 1: Tải & xác minh Drive + GitHub"
        message={
          confirmPrepareRecord && confirmPrepareSel
            ? `Sẽ lưu bản gốc "${confirmPrepareSel.file.name}" (${formatBytesVi(confirmPrepareSel.file.size)}) lên Google Drive, xuất bản bản công khai lên GitHub Pages, và đọc lại đối chiếu SHA-256. Bước này KHÔNG ghi Firestore — sau khi hoàn tất bạn sẽ xem trước document và xác nhận riêng ở Bước 2. Tiếp tục?`
            : ''
        }
        confirmLabel="Tải & xác minh 2 kho"
        danger={false}
        onCancel={() => setConfirmPrepareKey(null)}
        onConfirm={async () => {
          const k = confirmPrepareKey;
          setConfirmPrepareKey(null);
          if (k) await handleConfirmedPrepareAssets(k);
        }}
      />

      {/* Modal 2: Confirm Phase 2 Explicit Firestore Write (updateDoc vs setDoc) */}
      <ConfirmModal
        open={Boolean(confirmCommitRecord && confirmCommitAssets)}
        title={
          confirmCommitRecord?.exists
            ? 'Xác nhận Bước 2: Cập nhật URL vào document hiện tại'
            : 'Xác nhận Bước 2: Tạo mới document bằng đúng ID gốc'
        }
        message={
          confirmCommitRecord && confirmCommitAssets
            ? confirmCommitRecord.exists
              ? `Cập nhật trường URL ảnh cho ${confirmCommitRecord.target.collectionName}/${confirmCommitRecord.target.docId} sang URL GitHub Pages đã xác minh SHA-256? Các trường metadata cũ và createdAt được giữ nguyên.`
              : `Tạo mới document ${confirmCommitRecord.target.collectionName}/${confirmCommitRecord.target.docId} trên database ${actualDatabaseId} với đúng metadata bạn đã nhập và xác nhận? Hệ thống sẽ từ chối ghi đè nếu phát hiện document đã tồn tại.`
            : ''
        }
        confirmLabel={confirmCommitRecord?.exists ? 'Xác nhận cập nhật URL' : 'Xác nhận tạo document'}
        danger={false}
        onCancel={() => setConfirmCommitKey(null)}
        onConfirm={async () => {
          const k = confirmCommitKey;
          setConfirmCommitKey(null);
          if (k) await handleConfirmedCommitFirestore(k);
        }}
      />

      {/* Modal 3: Confirm Harmless Probe Test */}
      <ConfirmModal
        open={Boolean(confirmProbe)}
        title="Xác nhận chạy kiểm thử kết nối & toàn vẹn"
        message={
          confirmProbe === 'google_drive'
            ? 'Sẽ tải một tệp ảnh JPG thử nghiệm tối giản (1×1 pixel) vào DINH_MY_THO_DIGITAL_ARCHIVE/04_BACKUPS/probe trên Google Drive và đối chiếu SHA-256. Không sửa đổi Firestore.'
            : 'Sẽ commit một tệp ảnh JPG thử nghiệm tối giản (1×1 pixel) vào public/probe/ trên kho GitHub Pages và đối chiếu SHA-256. Không sửa đổi Firestore.'
        }
        confirmLabel="Chạy kiểm thử"
        danger={false}
        onCancel={() => setConfirmProbe(null)}
        onConfirm={async () => {
          const p = confirmProbe;
          setConfirmProbe(null);
          if (p) await handleRunProbe(p);
        }}
      />
    </div>
  );
}
