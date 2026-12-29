import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Camera,
  CheckCircle,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  Star,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type {
  FestivalEvent,
  MediaCategory,
  MediaCollection,
  MediaItem,
  MediaKind,
  StaffAccount,
  StorageSource,
  StorageZone,
} from '../../types.ts';
import { MEDIA_CATEGORY_LABELS } from '../../types.ts';
import {
  deleteDocumentById,
  fetchAllStaffCollection,
  generateDocId,
  logActivitySafe,
  saveDocumentWithId,
} from '../../lib/db.ts';
import { formatBytesVi, toVietnameseError } from '../../lib/errorMessages.ts';
import {
  deleteStoredFile,
  inspectExternalUrl,
  promoteStoredFile,
  resolveDisplayUrl,
  uploadStaffFile,
  type UrlInspectionResult,
} from '../../lib/uploadClient.ts';
import { MediaLightboxModal } from '../../components/MediaLightboxModal.tsx';
import { ResilientImage } from '../../components/HeritageMotifs.tsx';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

type InputMethod = 'device' | 'camera_photo' | 'camera_video' | 'url';

interface QueuedCapture {
  id: string;
  file: File;
  previewUrl: string;
  title: string;
}

export function MediaArchiveManager({
  currentUser,
  kindScope,
}: {
  currentUser: StaffAccount;
  kindScope: MediaKind;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [collections, setCollections] = useState<MediaCollection[]>([]);
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [signedThumbs, setSignedThumbs] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Lightbox & Edit Metadata
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [editingMeta, setEditingMeta] = useState<Partial<MediaItem> | null>(null);
  const [confirmDeleteMedia, setConfirmDeleteMedia] = useState<MediaItem | null>(null);

  // Add Media Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [inputMethod, setInputMethod] = useState<InputMethod>('device');

  // Shared metadata for new items
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<MediaCategory>(
    kindScope === 'video' ? 'video' : kindScope === 'document' ? 'tai_lieu_khac' : 'kien_truc_dinh',
  );
  const [newDescription, setNewDescription] = useState('');
  const [newLocation, setNewLocation] = useState('Đình Thần Mỹ Thọ, Ấp Mỹ Thuận, xã Mỹ Thọ');
  const [newCapturedDate, setNewCapturedDate] = useState(new Date().toISOString().split('T')[0]);
  const [newProvider, setNewProvider] = useState(currentUser.displayName);
  const [newOrigin, setNewOrigin] = useState('Ban Quản lý Đình Thần Mỹ Thọ');
  const [newEventId, setNewEventId] = useState('');
  const [newCollectionId, setNewCollectionId] = useState('');
  const [newAllowDownload, setNewAllowDownload] = useState(true);

  // Device Upload Queue
  const [queuedFiles, setQueuedFiles] = useState<QueuedCapture[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [publishDirect, setPublishDirect] = useState(
    (currentUser.role === 'super_admin' || currentUser.role === 'management_board') && kindScope !== 'video',
  );

  // Camera Photo & Video State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState('');
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused' | 'preview'>('idle');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState('');

  // URL Input State
  const [externalUrl, setExternalUrl] = useState('');
  const [inspectingUrl, setInspectingUrl] = useState(false);
  const [urlResult, setUrlResult] = useState<UrlInspectionResult | null>(null);

  // New Collection Form
  const [showCollectionForm, setShowCollectionForm] = useState(false);
  const [collectionTitle, setCollectionTitle] = useState('');

  const canPublish = currentUser.role === 'super_admin' || currentUser.role === 'management_board';
  const canDelete = currentUser.role === 'super_admin' || currentUser.role === 'management_board';

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [allMedia, allCols, allEvents] = await Promise.all([
        fetchAllStaffCollection<MediaItem>('media_items', 150),
        fetchAllStaffCollection<MediaCollection>('media_collections', 50),
        fetchAllStaffCollection<FestivalEvent>('festivals_events', 50),
      ]);
      const scoped = allMedia.filter((m) => m.mediaKind === kindScope);
      setItems(scoped);
      setCollections(allCols);
      setEvents(allEvents);

      // Sign private thumbnails for staff preview
      const privateOnes = scoped.filter((m) => m.fileUrl.startsWith('/api/files/private/'));
      const map: Record<string, string> = {};
      await Promise.all(
        privateOnes.slice(0, 30).map(async (m) => {
          if (m.id) {
            const signed = await resolveDisplayUrl(m.fileUrl);
            if (signed) map[m.id] = signed;
          }
        }),
      );
      setSignedThumbs(map);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách tư liệu.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    setNewCategory(kindScope === 'video' ? 'video' : kindScope === 'document' ? 'tai_lieu_khac' : 'kien_truc_dinh');
    setInputMethod('device');
    setPublishDirect(canPublish && kindScope !== 'video');
  }, [kindScope]);

  // Cleanup camera stream when modal closes or method changes
  const stopCamera = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async (withAudio: boolean, modeOverride?: 'environment' | 'user') => {
    stopCamera();
    setCameraError('');
    const targetMode = modeOverride || facingMode;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Trình duyệt hoặc thiết bị hiện tại không hỗ trợ mở camera trực tiếp. Vui lòng sử dụng phương thức "Tải từ thiết bị".',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: targetMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: withAudio,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setCameraError(
        'Không thể truy cập camera (trình duyệt chưa cấp quyền hoặc thiết bị không có camera). Vui lòng cấp quyền camera hoặc chọn tệp từ thiết bị.',
      );
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const idx = queuedFiles.length + 1;
        const file = new File([blob], `anh_chup_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const previewUrl = URL.createObjectURL(blob);
        setQueuedFiles((prev) => [
          ...prev,
          {
            id: generateDocId('cap'),
            file,
            previewUrl,
            title: newTitle ? `${newTitle} (${idx})` : `Ảnh chụp tại đình #${idx}`,
          },
        ]);
      },
      'image/jpeg',
      0.92,
    );
  };

  const startVideoRecording = () => {
    if (!streamRef.current) return;
    if (typeof MediaRecorder === 'undefined') {
      setCameraError('Trình duyệt không hỗ trợ ghi hình trực tiếp. Vui lòng tải video từ thiết bị.');
      return;
    }
    recordedChunksRef.current = [];
    setRecordSeconds(0);
    setRecordedFile(null);
    setRecordedPreviewUrl('');

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : 'video/webm';

    const recorder = new MediaRecorder(streamRef.current, { mimeType });
    recorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      if (blob.size > 80 * 1024 * 1024) {
        setCameraError('Video quay vượt quá dung lượng tối đa 80 MB. Vui lòng quay đoạn ngắn hơn.');
        setRecordingState('idle');
        return;
      }
      const file = new File([blob], `video_quay_${Date.now()}.webm`, { type: 'video/webm' });
      setRecordedFile(file);
      setRecordedPreviewUrl(URL.createObjectURL(blob));
      setRecordingState('preview');
    };

    recorder.start(500);
    setRecordingState('recording');
    timerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => {
        if (s >= 119) {
          recorder.stop();
          return 120;
        }
        return s + 1;
      });
    }, 1000);
  };

  const pauseOrResumeRecording = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording' && typeof rec.pause === 'function') {
      rec.pause();
      setRecordingState('paused');
      if (timerRef.current) window.clearInterval(timerRef.current);
    } else if (rec.state === 'paused' && typeof rec.resume === 'function') {
      rec.resume();
      setRecordingState('recording');
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => (s >= 119 ? 120 : s + 1));
      }, 1000);
    }
  };

  const stopVideoRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const added: QueuedCapture[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      const isImg =
        f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name);
      const rawTitle = f.name.replace(/\.[^.]+$/, '').trim().slice(0, 200);
      added.push({
        id: generateDocId('file'),
        file: f,
        previewUrl: isImg ? URL.createObjectURL(f) : '',
        title: rawTitle.length >= 2 ? rawTitle : `Tư liệu ${Date.now().toString().slice(-4)}-${i + 1}`,
      });
    }
    setQueuedFiles((prev) => [...prev, ...added]);
  };

  const saveMediaRecordToDb = async (opts: {
    title: string;
    fileUrl: string;
    thumbnailUrl?: string;
    mediaKind: MediaKind;
    storageSource: StorageSource;
    storageZone: StorageZone;
    mimeType?: string;
    fileSizeBytes?: number;
    durationSeconds?: number;
    statusOverride?: 'published' | 'pending_review' | 'draft';
  }) => {
    const docId = generateDocId('med');
    const selectedEvent = events.find((ev) => ev.id === newEventId);
    const yearNum = newCapturedDate ? Number(newCapturedDate.slice(0, 4)) : undefined;

    const randSuffix = Math.floor(10 + Math.random() * 89);
    const safeTitle = opts.title.trim().slice(0, 210);
    const normalizedTitle = safeTitle.length >= 2 ? safeTitle : `Tư liệu Đình Thần Mỹ Thọ ${randSuffix}`;
    const payload: Record<string, unknown> = {
      mediaCode: `TL-${kindScope === 'video' ? 'VD' : kindScope === 'document' ? 'DOC' : 'IMG'}-${Date.now().toString().slice(-5)}-${randSuffix}`,
      title: normalizedTitle,
      mediaKind: opts.mediaKind,
      category: newCategory,
      description: newDescription.trim(),
      capturedDate: newCapturedDate,
      ...(yearNum && !Number.isNaN(yearNum) ? { capturedYear: yearNum } : {}),
      location: newLocation.trim(),
      providerName: newProvider.trim(),
      origin: newOrigin.trim(),
      eventId: newEventId || '',
      eventName: selectedEvent?.title || '',
      collectionId: newCollectionId || '',
      managerUid: currentUser.uid,
      managerName: currentUser.displayName,
      storageSource: opts.storageSource,
      storageZone: opts.storageZone,
      fileUrl: opts.fileUrl,
      thumbnailUrl: opts.thumbnailUrl || (opts.mediaKind === 'image' ? opts.fileUrl : ''),
      mimeType: opts.mimeType || '',
      ...(opts.fileSizeBytes ? { fileSizeBytes: opts.fileSizeBytes } : {}),
      ...(opts.durationSeconds ? { durationSeconds: opts.durationSeconds } : {}),
      isFeatured: false,
      allowDownload: newAllowDownload,
      status: opts.statusOverride || (canPublish && opts.storageZone === 'public' ? 'published' : 'pending_review'),
    };

    await saveDocumentWithId('media_items', docId, payload, true);
    await logActivitySafe({
      actorUid: currentUser.uid,
      actorName: currentUser.displayName,
      actorRole: currentUser.role,
      action: 'Thêm tư liệu vào kho lưu trữ',
      entityType: 'media_items',
      entityId: docId,
      result: 'success',
      summary: `Đã thêm tư liệu "${opts.title}" (${opts.storageSource}).`,
    });
  };

  const handleConfirmUploadQueue = async () => {
    if (queuedFiles.length === 0) {
      setErrorMsg('Chưa có tệp nào trong danh sách chờ tải lên.');
      return;
    }
    setUploading(true);
    setErrorMsg('');
    setStatusMsg('');
    setUploadProgress(0);
    const usePublicGitHub = canPublish && publishDirect && kindScope !== 'video';
    const targetZone: StorageZone = usePublicGitHub ? 'public' : 'internal';
    const items = [...queuedFiles];
    const succeededIds = new Set<string>();
    const failures: Array<{ name: string; reason: string }> = [];

    try {
      for (let i = 0; i < items.length; i += 1) {
        const qItem = items[i];
        const baseTitle =
          newTitle.trim() && items.length === 1
            ? newTitle.trim()
            : qItem.title.trim() || qItem.file.name.replace(/\.[^.]+$/, '').trim();
        try {
          const uploaded = await uploadStaffFile(qItem.file, targetZone, (pct) => {
            setUploadProgress(Math.round(((i + pct / 100) / items.length) * 100));
          });
          await saveMediaRecordToDb({
            title: baseTitle,
            fileUrl: uploaded.fileUrl,
            mediaKind: uploaded.mediaKind,
            storageSource: inputMethod === 'camera_photo' ? 'camera_capture' : 'system_upload',
            storageZone: targetZone,
            mimeType: uploaded.mimeType,
            fileSizeBytes: uploaded.sizeBytes,
            statusOverride: usePublicGitHub ? 'published' : 'pending_review',
          });
          succeededIds.add(qItem.id);
          if (qItem.previewUrl) URL.revokeObjectURL(qItem.previewUrl);
          setQueuedFiles((prev) => prev.filter((x) => x.id !== qItem.id));
        } catch (itemErr) {
          const reason = toVietnameseError(itemErr, 'Tải tệp lên thất bại.');
          failures.push({ name: qItem.file.name || baseTitle, reason });
        }
      }

      if (succeededIds.size > 0) {
        await loadAll();
      }

      if (failures.length === 0) {
        setNewTitle('');
        setNewDescription('');
        stopCamera();
        setShowAddModal(false);
        setStatusMsg(
          usePublicGitHub
            ? `Đã tải lên GitHub Pages và công khai ngay ${succeededIds.size} tệp (ảnh có thể mất 30–60 giây để hiển thị).`
            : `Đã tải lên thành công ${succeededIds.size} tệp. Tư liệu đang ở trạng thái nội bộ / chờ duyệt trước khi công khai.`,
        );
      } else {
        const first = failures[0];
        const summaryPrefix =
          succeededIds.size > 0
            ? `Đã lưu thành công ${succeededIds.size} tệp; còn ${failures.length} tệp chưa tải được. `
            : `Không tải được ${failures.length} tệp. `;
        setErrorMsg(
          `${summaryPrefix}Lỗi ở "${first.name}": ${first.reason}${failures.length > 1 ? ` (và ${failures.length - 1} tệp khác)` : ''}`,
        );
      }
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleConfirmRecordedVideo = async () => {
    if (!recordedFile) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const uploaded = await uploadStaffFile(recordedFile, 'internal', setUploadProgress);
      await saveMediaRecordToDb({
        title: newTitle.trim() || `Video ghi hình tại đình (${newCapturedDate})`,
        fileUrl: uploaded.fileUrl,
        mediaKind: 'video',
        storageSource: 'camera_capture',
        storageZone: 'internal',
        mimeType: uploaded.mimeType,
        fileSizeBytes: uploaded.sizeBytes,
        durationSeconds: recordSeconds,
      });
      setRecordedFile(null);
      setRecordedPreviewUrl('');
      setRecordingState('idle');
      stopCamera();
      setShowAddModal(false);
      setStatusMsg('Đã lưu video ghi hình thành công vào khu vực chờ duyệt.');
      await loadAll();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải video lên hệ thống.'));
    } finally {
      setUploading(false);
    }
  };

  const handleInspectUrl = async () => {
    if (!externalUrl.trim()) return;
    setInspectingUrl(true);
    setErrorMsg('');
    setUrlResult(null);
    try {
      const res = await inspectExternalUrl(externalUrl.trim());
      setUrlResult(res);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể kiểm tra đường dẫn URL.'));
    } finally {
      setInspectingUrl(false);
    }
  };

  const handleSaveExternalUrl = async () => {
    if (!urlResult) return;
    if (!newTitle.trim()) {
      setErrorMsg('Vui lòng nhập tên tư liệu trước khi lưu.');
      return;
    }
    setUploading(true);
    setErrorMsg('');
    try {
      await saveMediaRecordToDb({
        title: newTitle.trim(),
        fileUrl: urlResult.originalUrl,
        thumbnailUrl: urlResult.thumbnailUrl,
        mediaKind: urlResult.mediaKind,
        storageSource: urlResult.sourceType,
        storageZone: 'internal',
      });
      setExternalUrl('');
      setUrlResult(null);
      setNewTitle('');
      setShowAddModal(false);
      setStatusMsg('Đã lưu tư liệu liên kết ngoài. Bạn có thể duyệt công khai sau khi kiểm tra.');
      await loadAll();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Chưa thể lưu đường dẫn tư liệu.'));
    } finally {
      setUploading(false);
    }
  };

  const handlePublishItem = async (item: MediaItem) => {
    if (!item.id) return;
    try {
      let nextUrl = item.fileUrl;
      let promotedToGitHub = false;
      if (item.fileUrl.startsWith('/api/files/private/')) {
        nextUrl = await promoteStoredFile(item.fileUrl, 'public');
        promotedToGitHub = nextUrl.includes('github.io');
      }
      await saveDocumentWithId(
        'media_items',
        item.id,
        {
          fileUrl: nextUrl,
          thumbnailUrl: item.mediaKind === 'image' ? nextUrl : item.thumbnailUrl || '',
          storageZone: 'public',
          status: 'published',
        },
        false,
      );
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Công khai tư liệu số',
        entityType: 'media_items',
        entityId: item.id,
        result: 'success',
        summary: `Đã công khai tư liệu "${item.title}" ra thư viện công cộng${promotedToGitHub ? ' (GitHub Pages)' : ''}.`,
      });
      setStatusMsg(
        promotedToGitHub
          ? `Đã xuất bản "${item.title}" lên GitHub Pages (ảnh có thể mất 30–60 giây để hiển thị công khai).`
          : `Đã công khai "${item.title}".`,
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể công khai tư liệu.'));
    }
  };

  const handleHideOrArchive = async (item: MediaItem, nextStatus: 'hidden' | 'archived' | 'draft') => {
    if (!item.id) return;
    try {
      let nextUrl = item.fileUrl;
      const targetZone: StorageZone = nextStatus === 'archived' ? 'archive' : 'internal';
      if (item.fileUrl.startsWith('/uploads/public/') || item.fileUrl.startsWith('/api/files/private/')) {
        nextUrl = await promoteStoredFile(item.fileUrl, targetZone);
      }
      await saveDocumentWithId(
        'media_items',
        item.id,
        {
          fileUrl: nextUrl,
          thumbnailUrl: item.mediaKind === 'image' ? nextUrl : item.thumbnailUrl || '',
          storageZone: targetZone,
          status: nextStatus,
        },
        false,
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể cập nhật trạng thái tư liệu.'));
    }
  };

  const handleDeleteItem = async (item: MediaItem) => {
    if (!item.id) return;
    try {
      await deleteStoredFile(item.fileUrl);
      await deleteDocumentById('media_items', item.id);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Xóa tư liệu số',
        entityType: 'media_items',
        entityId: item.id,
        result: 'success',
        summary: `Đã xóa tư liệu "${item.title}".`,
      });
      setStatusMsg(`Đã xóa tư liệu "${item.title}".`);
      await loadAll();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa tư liệu.'));
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectionTitle.trim()) return;
    try {
      await saveDocumentWithId(
        'media_collections',
        generateDocId('col'),
        {
          title: collectionTitle.trim(),
          isPublished: true,
          createdByUid: currentUser.uid,
        },
        true,
      );
      setCollectionTitle('');
      setShowCollectionForm(false);
      await loadAll();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tạo bộ sưu tập.'));
    }
  };

  const filtered = items.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
    return true;
  });

  const heading =
    kindScope === 'image'
      ? 'Quản lý Thư viện Hình ảnh'
      : kindScope === 'video'
        ? 'Quản lý Thư viện Video'
        : 'Quản lý Tài liệu số (PDF / Hồ sơ)';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">{heading}</h2>
          <p className="text-sm text-[#493326]/80">
            Hỗ trợ thêm từ thiết bị, chụp ảnh/quay video trực tiếp bằng camera và thêm đường dẫn URL hợp lệ.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {kindScope === 'image' && (
            <button
              type="button"
              onClick={() => setShowCollectionForm((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-[#A77B38] text-[#493326] text-xs font-semibold hover:bg-[#F5EBD6]"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Tạo bộ sưu tập</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>
              {kindScope === 'image'
                ? 'Thêm / Chụp ảnh'
                : kindScope === 'video'
                  ? 'Thêm / Quay video'
                  : 'Thêm tài liệu số'}
            </span>
          </button>
        </div>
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

      {showCollectionForm && (
        <form onSubmit={handleCreateCollection} className="bg-[#FFFFFF] border border-[#D7B875] rounded-lg p-4 flex flex-wrap gap-3 items-center">
          <input
            type="text"
            required
            value={collectionTitle}
            onChange={(e) => setCollectionTitle(e.target.value)}
            placeholder="Tên bộ sưu tập mới (ví dụ: Lễ hội Kỳ yên 2026)"
            className="flex-1 min-w-[220px] px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold">
            Lưu bộ sưu tập
          </button>
          <button type="button" onClick={() => setShowCollectionForm(false)} className="px-3 py-2 rounded border border-[#D7B875] text-xs">
            Đóng
          </button>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-4 flex flex-wrap gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded border border-[#D7B875]/70 bg-[#FBF8F0] text-sm"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="published">Đã công khai</option>
          <option value="pending_review">Chờ duyệt</option>
          <option value="draft">Bản nháp nội bộ</option>
          <option value="hidden">Đang ẩn</option>
          <option value="archived">Đã lưu trữ</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded border border-[#D7B875]/70 bg-[#FBF8F0] text-sm"
        >
          <option value="all">Tất cả danh mục</option>
          {(Object.keys(MEDIA_CATEGORY_LABELS) as MediaCategory[]).map((k) => (
            <option key={k} value={k}>
              {MEDIA_CATEGORY_LABELS[k]}
            </option>
          ))}
        </select>
      </div>

      {/* Media Grid / List */}
      {loading ? (
        <div className="p-8 text-center text-sm text-[#493326]">Đang tải thư viện tư liệu...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-10 text-center text-sm text-[#493326]/80">
          Chưa có tư liệu nào trong mục này. Nhấn nút thêm ở góc trên để tải lên hoặc chụp/quay trực tiếp.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const thumbSrc =
              item.id && signedThumbs[item.id]
                ? signedThumbs[item.id]
                : item.thumbnailUrl || (item.mediaKind === 'image' ? item.fileUrl : undefined);

            return (
              <div key={item.id} className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden flex flex-col">
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="relative aspect-[4/3] bg-[#F5EBD6]/55 p-1.5 flex items-center justify-center overflow-hidden text-left border-b border-[#D7B875]/30"
                >
                  <ResilientImage
                    src={thumbSrc}
                    alt={item.title}
                    className="w-full h-full object-contain"
                    fallbackTitle={item.title}
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#332A23]/80 text-[#FBF8F0] text-[11px]">
                    {item.storageZone === 'public' ? 'Công khai' : item.storageZone === 'archive' ? 'Lưu trữ' : 'Nội bộ'}
                  </span>
                </button>

                <div className="p-4 flex-1 flex flex-col space-y-2">
                  <div className="text-[11px] text-[#7D1F25] font-medium">
                    <span className="font-mono-code">{item.mediaCode}</span> · {MEDIA_CATEGORY_LABELS[item.category]}
                  </div>
                  <h4 className="font-serif-heritage text-base font-semibold text-[#332A23] line-clamp-1">
                    {item.title}
                  </h4>
                  <p className="text-[11px] text-[#493326]/75">
                    {item.storageSource === 'youtube_embed'
                      ? 'Nhúng YouTube'
                      : item.storageSource === 'external_url'
                        ? 'Liên kết ngoài'
                        : item.storageSource === 'camera_capture'
                          ? 'Chụp/Quay camera'
                          : 'Lưu tại hệ thống'}
                    {item.fileSizeBytes ? ` · ${formatBytesVi(item.fileSizeBytes)}` : ''}
                  </p>

                  <div className="pt-2 mt-auto border-t border-[#D7B875]/30 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="px-2.5 py-1 rounded border border-[#D7B875] text-xs hover:bg-[#F5EBD6]"
                    >
                      <Eye className="w-3.5 h-3.5 inline mr-1" />
                      Xem
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMeta(item)}
                      className="px-2.5 py-1 rounded border border-[#D7B875] text-xs hover:bg-[#F5EBD6]"
                    >
                      <Edit3 className="w-3.5 h-3.5 inline mr-1" />
                      Sửa
                    </button>
                    {canPublish && item.status !== 'published' && (
                      <button
                        type="button"
                        onClick={() => handlePublishItem(item)}
                        className="px-2.5 py-1 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs"
                      >
                        <CheckCircle className="w-3.5 h-3.5 inline mr-1" />
                        Công khai
                      </button>
                    )}
                    {canPublish && item.status === 'published' && (
                      <button
                        type="button"
                        onClick={() => handleHideOrArchive(item, 'hidden')}
                        className="px-2.5 py-1 rounded border border-[#A77B38] text-xs"
                      >
                        <EyeOff className="w-3.5 h-3.5 inline mr-1" />
                        Ẩn
                      </button>
                    )}
                    {canPublish && item.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => handleHideOrArchive(item, 'archived')}
                        className="px-2.5 py-1 rounded border border-[#D7B875] text-xs"
                      >
                        <Archive className="w-3.5 h-3.5 inline mr-1" />
                        Lưu trữ
                      </button>
                    )}
                    {canPublish && item.status === 'archived' && (
                      <button
                        type="button"
                        onClick={() => handleHideOrArchive(item, 'draft')}
                        className="px-2.5 py-1 rounded border border-[#A77B38] text-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5 inline mr-1" />
                        Khôi phục
                      </button>
                    )}
                    {canPublish && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (item.id) {
                            await saveDocumentWithId('media_items', item.id, { isFeatured: !item.isFeatured }, false);
                            loadAll();
                          }
                        }}
                        className={`px-2.5 py-1 rounded border text-xs ${
                          item.isFeatured ? 'bg-[#D7B875]/40 border-[#A77B38] font-semibold' : 'border-[#D7B875]'
                        }`}
                        title="Đánh dấu nổi bật"
                      >
                        <Star className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMedia(item)}
                        className="px-2.5 py-1 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Preview */}
      {previewItem && <MediaLightboxModal item={previewItem} onClose={() => setPreviewItem(null)} />}

      {/* Metadata Edit Modal */}
      {editingMeta && (
        <div className="fixed inset-0 z-50 bg-[#332A23]/80 flex items-center justify-center p-4">
          <div className="bg-[#FBF8F0] border border-[#D7B875] rounded-lg max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#D7B875]/40 pb-3">
              <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
                Cập nhật thông tin tư liệu
              </h3>
              <button type="button" onClick={() => setEditingMeta(null)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold mb-1">Tên tư liệu</label>
                <input
                  type="text"
                  value={editingMeta.title || ''}
                  onChange={(e) => setEditingMeta({ ...editingMeta, title: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Danh mục</label>
                  <select
                    value={editingMeta.category || 'kien_truc_dinh'}
                    onChange={(e) =>
                      setEditingMeta({ ...editingMeta, category: e.target.value as MediaCategory })
                    }
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white"
                  >
                    {(Object.keys(MEDIA_CATEGORY_LABELS) as MediaCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {MEDIA_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Sự kiện liên quan</label>
                  <select
                    value={editingMeta.eventId || ''}
                    onChange={(e) => {
                      const ev = events.find((x) => x.id === e.target.value);
                      setEditingMeta({ ...editingMeta, eventId: e.target.value, eventName: ev?.title || '' });
                    }}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white"
                  >
                    <option value="">-- Không gắn sự kiện --</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mô tả chi tiết</label>
                <textarea
                  rows={3}
                  value={editingMeta.description || ''}
                  onChange={(e) => setEditingMeta({ ...editingMeta, description: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Người cung cấp</label>
                  <input
                    type="text"
                    value={editingMeta.providerName || ''}
                    onChange={(e) => setEditingMeta({ ...editingMeta, providerName: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Bộ sưu tập</label>
                  <select
                    value={editingMeta.collectionId || ''}
                    onChange={(e) => setEditingMeta({ ...editingMeta, collectionId: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white"
                  >
                    <option value="">-- Chưa phân bộ sưu tập --</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(editingMeta.allowDownload)}
                  onChange={(e) => setEditingMeta({ ...editingMeta, allowDownload: e.target.checked })}
                />
                <span>Cho phép người dùng công khai tải xuống bản gốc</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMeta(null)}
                className="px-4 py-2 rounded border border-[#D7B875] text-xs"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingMeta.id) return;
                  await saveDocumentWithId(
                    'media_items',
                    editingMeta.id,
                    {
                      title: editingMeta.title,
                      category: editingMeta.category,
                      description: editingMeta.description || '',
                      providerName: editingMeta.providerName || '',
                      eventId: editingMeta.eventId || '',
                      eventName: editingMeta.eventName || '',
                      collectionId: editingMeta.collectionId || '',
                      allowDownload: Boolean(editingMeta.allowDownload),
                    },
                    false,
                  );
                  setEditingMeta(null);
                  loadAll();
                }}
                className="px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
              >
                Lưu thay đổi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-source Add Media Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-[#332A23]/85 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-[#FBF8F0] border border-[#D7B875] rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-[#F5EBD6] border-b border-[#D7B875]/50 flex items-center justify-between">
              <h3 className="font-serif-heritage text-xl font-bold text-[#332A23]">
                Thêm tư liệu đa nguồn vào kho lưu trữ
              </h3>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setShowAddModal(false);
                }}
                className="p-1.5 rounded bg-[#7D1F25] text-[#FBF8F0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Method Switcher */}
              <div className="flex flex-wrap gap-2 border-b border-[#D7B875]/40 pb-4">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setInputMethod('device');
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold ${
                    inputMethod === 'device' ? 'bg-[#7D1F25] text-[#FBF8F0]' : 'bg-[#F5EBD6] text-[#493326]'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>Tải từ thiết bị</span>
                </button>

                {kindScope === 'image' && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputMethod('camera_photo');
                      startCamera(false);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold ${
                      inputMethod === 'camera_photo' ? 'bg-[#7D1F25] text-[#FBF8F0]' : 'bg-[#F5EBD6] text-[#493326]'
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    <span>Chụp ảnh bằng camera</span>
                  </button>
                )}

                {kindScope === 'video' && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputMethod('camera_video');
                      startCamera(true);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold ${
                      inputMethod === 'camera_video' ? 'bg-[#7D1F25] text-[#FBF8F0]' : 'bg-[#F5EBD6] text-[#493326]'
                    }`}
                  >
                    <Video className="w-4 h-4" />
                    <span>Quay video trực tiếp</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setInputMethod('url');
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold ${
                    inputMethod === 'url' ? 'bg-[#7D1F25] text-[#FBF8F0]' : 'bg-[#F5EBD6] text-[#493326]'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span>Thêm bằng đường dẫn URL</span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25]">
                  {errorMsg}
                </div>
              )}

              {/* Shared Metadata Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#493326] mb-1">Tên tư liệu</label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Tên gợi nhớ (tự động dùng tên tệp nếu trống)"
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#493326] mb-1">Danh mục tư liệu</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MediaCategory)}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                  >
                    {(Object.keys(MEDIA_CATEGORY_LABELS) as MediaCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {MEDIA_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#493326] mb-1">Ngày chụp / ghi nhận</label>
                  <input
                    type="date"
                    value={newCapturedDate}
                    onChange={(e) => setNewCapturedDate(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#493326] mb-1">Địa điểm</label>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#493326] mb-1">Người cung cấp / Tác giả</label>
                  <input
                    type="text"
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#493326] mb-1">Sự kiện liên quan</label>
                  <select
                    value={newEventId}
                    onChange={(e) => setNewEventId(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                  >
                    <option value="">-- Không gắn sự kiện --</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#493326] mb-1">Mô tả tư liệu</label>
                  <input
                    type="text"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                  />
                </div>
                <div className="flex items-end gap-4">
                  <div className="flex-1">
                    <label className="block font-semibold text-[#493326] mb-1">Bộ sưu tập</label>
                    <select
                      value={newCollectionId}
                      onChange={(e) => setNewCollectionId(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                    >
                      <option value="">-- Không chọn --</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-1.5 pb-2">
                    <input
                      type="checkbox"
                      checked={newAllowDownload}
                      onChange={(e) => setNewAllowDownload(e.target.checked)}
                    />
                    <span>Cho phép tải</span>
                  </label>
                </div>
              </div>

              {/* 1. Device Upload */}
              {inputMethod === 'device' && (
                <div className="space-y-4 border-t border-[#D7B875]/40 pt-4">
                  <label className="flex flex-col items-center justify-center p-6 rounded-lg border-2 border-dashed border-[#A77B38] bg-[#F5EBD6]/50 hover:bg-[#F5EBD6] cursor-pointer text-center">
                    <Upload className="w-7 h-7 text-[#7D1F25] mb-2" />
                    <span className="text-sm font-semibold text-[#332A23]">
                      {kindScope === 'image'
                        ? 'Chọn một hoặc nhiều ảnh (JPG, JPEG, PNG, WEBP, HEIC)'
                        : kindScope === 'video'
                          ? 'Chọn video từ thiết bị (MP4, MOV, WebM - tối đa 80 MB)'
                          : 'Chọn tài liệu (PDF, DOC, DOCX - tối đa 25 MB)'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept={
                        kindScope === 'image'
                          ? '.jpg,.jpeg,.png,.webp,.heic,.heif,image/*'
                          : kindScope === 'video'
                            ? '.mp4,.mov,.webm,video/*'
                            : '.pdf,.doc,.docx'
                      }
                      className="hidden"
                      onChange={(e) => {
                        handleFileSelect(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {canPublish && kindScope !== 'video' && (
                    <label className="inline-flex items-center gap-2 text-xs text-[#332A23] bg-[#F5EBD6]/70 border border-[#D7B875]/60 rounded-md px-3 py-2">
                      <input
                        type="checkbox"
                        checked={publishDirect}
                        onChange={(e) => setPublishDirect(e.target.checked)}
                      />
                      <span>
                        <strong>Xuất bản thẳng lên GitHub Pages</strong> (lưu lâu dài &amp; công khai ngay trong thư viện)
                      </span>
                    </label>
                  )}

                  {queuedFiles.length > 0 && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#493326]">
                        Danh sách tệp chuẩn bị tải lên ({queuedFiles.length}):
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {queuedFiles.map((qf) => (
                          <div key={qf.id} className="flex items-center gap-3 p-2.5 bg-white border border-[#D7B875] rounded">
                            {qf.previewUrl ? (
                              <img src={qf.previewUrl} alt={qf.title} className="w-14 h-14 object-contain bg-[#F5EBD6]/60 rounded shrink-0 border border-[#D7B875]/40" />
                            ) : (
                              <FileText className="w-8 h-8 text-[#7D1F25] shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <input
                                type="text"
                                value={qf.title}
                                onChange={(e) =>
                                  setQueuedFiles((prev) =>
                                    prev.map((x) => (x.id === qf.id ? { ...x, title: e.target.value } : x)),
                                  )
                                }
                                className="w-full text-xs font-medium border-b border-[#D7B875]/50 pb-0.5 focus:outline-none"
                              />
                              <p className="text-[11px] text-[#493326]/70 mt-1">{formatBytesVi(qf.file.size)}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (qf.previewUrl) URL.revokeObjectURL(qf.previewUrl);
                                setQueuedFiles((prev) => prev.filter((x) => x.id !== qf.id));
                              }}
                              className="p-1 text-[#7D1F25]"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. Camera Photo Capture */}
              {inputMethod === 'camera_photo' && (
                <div className="space-y-4 border-t border-[#D7B875]/40 pt-4">
                  {cameraError ? (
                    <div className="p-4 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25] space-y-2">
                      <p>{cameraError}</p>
                      <button
                        type="button"
                        onClick={() => setInputMethod('device')}
                        className="px-3 py-1.5 rounded bg-[#7D1F25] text-[#FBF8F0] font-medium"
                      >
                        Chuyển sang chọn ảnh từ thiết bị
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="relative bg-black rounded-lg overflow-hidden aspect-video max-h-[340px] flex items-center justify-center">
                        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-contain" />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const next = facingMode === 'environment' ? 'user' : 'environment';
                            setFacingMode(next);
                            startCamera(false, next);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#A77B38] text-xs font-medium"
                        >
                          <RefreshCw className="w-4 h-4" />
                          <span>Đổi camera ({facingMode === 'environment' ? 'Đang dùng sau' : 'Đang dùng trước'})</span>
                        </button>
                        <button
                          type="button"
                          onClick={capturePhoto}
                          disabled={!cameraActive}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Chụp ảnh ({queuedFiles.length} đã chụp)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {canPublish && kindScope !== 'video' && (
                    <label className="inline-flex items-center gap-2 text-xs text-[#332A23] bg-[#F5EBD6]/70 border border-[#D7B875]/60 rounded-md px-3 py-2">
                      <input
                        type="checkbox"
                        checked={publishDirect}
                        onChange={(e) => setPublishDirect(e.target.checked)}
                      />
                      <span>
                        <strong>Xuất bản thẳng lên GitHub Pages</strong> (lưu lâu dài &amp; công khai ngay trong thư viện)
                      </span>
                    </label>
                  )}

                  {queuedFiles.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {queuedFiles.map((qf) => (
                        <div key={qf.id} className="relative border border-[#D7B875] rounded overflow-hidden bg-white">
                          <img src={qf.previewUrl} alt={qf.title} className="w-full h-24 object-contain bg-[#F5EBD6]/60 p-0.5" />
                          <button
                            type="button"
                            onClick={() => setQueuedFiles((prev) => prev.filter((x) => x.id !== qf.id))}
                            className="absolute top-1 right-1 p-1 rounded-full bg-[#7D1F25] text-white"
                            aria-label="Chụp lại / Xóa ảnh này"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 3. Camera Video Recording */}
              {inputMethod === 'camera_video' && (
                <div className="space-y-4 border-t border-[#D7B875]/40 pt-4">
                  {cameraError ? (
                    <div className="p-4 rounded bg-[#7D1F25]/10 border border-[#7D1F25]/40 text-xs text-[#7D1F25] space-y-2">
                      <p>{cameraError}</p>
                      <button
                        type="button"
                        onClick={() => setInputMethod('device')}
                        className="px-3 py-1.5 rounded bg-[#7D1F25] text-[#FBF8F0] font-medium"
                      >
                        Tải video từ thư viện thiết bị
                      </button>
                    </div>
                  ) : recordingState === 'preview' && recordedPreviewUrl ? (
                    <div className="space-y-3">
                      <video src={recordedPreviewUrl} controls className="w-full max-h-[340px] bg-black rounded-lg" />
                      <div className="flex flex-wrap gap-2 justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setRecordedFile(null);
                            setRecordedPreviewUrl('');
                            setRecordingState('idle');
                            startCamera(true);
                          }}
                          className="px-4 py-2 rounded border border-[#A77B38] text-xs font-medium"
                        >
                          Quay lại đoạn khác
                        </button>
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={handleConfirmRecordedVideo}
                          className="px-5 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                        >
                          {uploading ? 'Đang tải video lên...' : 'Xác nhận sử dụng & Tải video lên'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="relative bg-black rounded-lg overflow-hidden aspect-video max-h-[340px]">
                        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-contain" />
                        {(recordingState === 'recording' || recordingState === 'paused') && (
                          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#7D1F25] text-white text-xs font-mono-code tabular-nums">
                            {recordingState === 'paused' ? 'TẠM DỪNG' : 'ĐANG QUAY'} · {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:
                            {String(recordSeconds % 60).padStart(2, '0')} / 02:00
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            const next = facingMode === 'environment' ? 'user' : 'environment';
                            setFacingMode(next);
                            startCamera(true, next);
                          }}
                          disabled={recordingState !== 'idle'}
                          className="px-3 py-2 rounded border border-[#A77B38] text-xs disabled:opacity-50"
                        >
                          Đổi camera
                        </button>
                        <div className="flex gap-2">
                          {recordingState === 'idle' ? (
                            <button
                              type="button"
                              onClick={startVideoRecording}
                              disabled={!cameraActive}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                            >
                              <Play className="w-4 h-4" />
                              <span>Bắt đầu quay</span>
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={pauseOrResumeRecording}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#A77B38] text-xs font-medium"
                              >
                                <Pause className="w-4 h-4" />
                                <span>{recordingState === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={stopVideoRecording}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                              >
                                <Square className="w-4 h-4" />
                                <span>Kết thúc quay</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. URL Source */}
              {inputMethod === 'url' && (
                <div className="space-y-4 border-t border-[#D7B875]/40 pt-4">
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="Dán đường dẫn ảnh, video trực tiếp hoặc liên kết YouTube..."
                      className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-white text-sm"
                    />
                    <button
                      type="button"
                      disabled={inspectingUrl}
                      onClick={handleInspectUrl}
                      className="px-4 py-2 rounded bg-[#A77B38] text-[#FBF8F0] text-xs font-semibold shrink-0"
                    >
                      {inspectingUrl ? 'Đang kiểm tra...' : 'Kiểm tra & Xem trước'}
                    </button>
                  </div>

                  {urlResult && (
                    <div className="p-4 bg-white border border-[#D7B875] rounded-lg space-y-3">
                      <p className="text-xs text-[#7D1F25] font-medium">
                        Hình thức: {urlResult.sourceType === 'youtube_embed' ? 'Nhúng YouTube hợp lệ' : 'Nhúng từ nguồn bên ngoài'} · {urlResult.note}
                      </p>
                      {urlResult.sourceType === 'youtube_embed' && urlResult.embedUrl ? (
                        <iframe src={urlResult.embedUrl} title="Xem trước YouTube" className="w-full aspect-video rounded" />
                      ) : urlResult.mediaKind === 'image' ? (
                        <img src={urlResult.originalUrl} alt="Xem trước" referrerPolicy="no-referrer" className="max-h-60 object-contain mx-auto rounded" />
                      ) : urlResult.mediaKind === 'video' ? (
                        <video src={urlResult.originalUrl} controls className="max-h-60 w-full rounded bg-black" />
                      ) : null}

                      <button
                        type="button"
                        disabled={uploading}
                        onClick={handleSaveExternalUrl}
                        className="px-5 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                      >
                        {uploading ? 'Đang lưu...' : 'Xác nhận lưu liên kết tư liệu'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {uploading && uploadProgress > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-[#493326]">
                    <span>Tiến trình tải tệp lên kho lưu trữ...</span>
                    <span className="font-mono-code tabular-nums">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-[#F5EBD6] rounded-full overflow-hidden">
                    <div className="h-full bg-[#7D1F25]" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}

              {(inputMethod === 'device' || inputMethod === 'camera_photo') && queuedFiles.length > 0 && (
                <div className="flex justify-end gap-2 pt-2 border-t border-[#D7B875]/40">
                  <button
                    type="button"
                    onClick={() => setQueuedFiles([])}
                    className="px-4 py-2 rounded border border-[#D7B875] text-xs"
                  >
                    Xóa hàng đợi
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleConfirmUploadQueue}
                    className="px-5 py-2.5 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
                  >
                    {uploading ? 'Đang tải lên...' : `Xác nhận & Lưu (${queuedFiles.length} tệp)`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        open={Boolean(confirmDeleteMedia)}
        title="Xác nhận xóa tư liệu"
        message={`Bạn chắc chắn muốn xóa vĩnh viễn tư liệu "${confirmDeleteMedia?.title || ''}" và tệp gốc?`}
        confirmLabel="Xóa tư liệu"
        onCancel={() => setConfirmDeleteMedia(null)}
        onConfirm={() => {
          const t = confirmDeleteMedia;
          setConfirmDeleteMedia(null);
          if (t) handleDeleteItem(t);
        }}
      />
    </div>
  );
}
