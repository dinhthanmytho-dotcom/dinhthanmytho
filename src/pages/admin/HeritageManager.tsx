import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Save, Trash2, Upload } from 'lucide-react';
import type {
  DeityRecord,
  HistoryMilestone,
  SacPhongRecord,
  StaffAccount,
  VerificationStatus,
} from '../../types.ts';
import {
  DEITY_TYPE_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
  VERIFICATION_LABELS,
} from '../../types.ts';
import {
  deleteDocumentById,
  fetchAllStaffCollection,
  generateDocId,
  logActivitySafe,
  saveDocumentWithId,
} from '../../lib/db.ts';
import { toVietnameseError } from '../../lib/errorMessages.ts';
import { uploadStaffFile } from '../../lib/uploadClient.ts';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

export function HeritageManager({
  currentUser,
  section,
}: {
  currentUser: StaffAccount;
  section: 'history' | 'deity' | 'sacphong';
}) {
  const [milestones, setMilestones] = useState<HistoryMilestone[]>([]);
  const [deities, setDeities] = useState<DeityRecord[]>([]);
  const [sacPhongs, setSacPhongs] = useState<SacPhongRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const [editHistory, setEditHistory] = useState<Partial<HistoryMilestone> | null>(null);
  const [editDeity, setEditDeity] = useState<Partial<DeityRecord> | null>(null);
  const [editSacPhong, setEditSacPhong] = useState<Partial<SacPhongRecord> | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{ col: string; id: string; title: string } | null>(null);

  const canPublish = currentUser.role === 'super_admin' || currentUser.role === 'management_board';
  const canDelete = currentUser.role === 'super_admin' || currentUser.role === 'management_board';

  const loadSection = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      if (section === 'history') {
        const list = await fetchAllStaffCollection<HistoryMilestone>('history_milestones', 100);
        list.sort((a, b) => (a.sortOrder - b.sortOrder) || (a.yearSort - b.yearSort));
        setMilestones(list);
      } else if (section === 'deity') {
        const list = await fetchAllStaffCollection<DeityRecord>('deity_records', 100);
        list.sort((a, b) => a.sortOrder - b.sortOrder);
        setDeities(list);
      } else {
        const list = await fetchAllStaffCollection<SacPhongRecord>('sac_phong_records', 100);
        setSacPhongs(list);
      }
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải dữ liệu chuyên mục.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setEditHistory(null);
    setEditDeity(null);
    setEditSacPhong(null);
    setStatusMsg('');
    loadSection();
  }, [section]);

  const handleUploadAsset = async (file: File, onUrl: (url: string) => void) => {
    setErrorMsg('');
    try {
      const res = await uploadStaffFile(file, canPublish ? 'public' : 'internal');
      onUrl(res.fileUrl);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải tệp lên hệ thống.'));
    }
  };

  // --- History Save & Reorder ---
  const saveHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editHistory) return;
    if (!editHistory.title || !editHistory.periodLabel || !editHistory.content) {
      setErrorMsg('Vui lòng nhập đầy đủ tiêu đề, niên đại và nội dung.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const isNew = !editHistory.id;
      const docId = editHistory.id || generateDocId('his');
      const payload: Record<string, unknown> = {
        title: editHistory.title.trim(),
        periodLabel: editHistory.periodLabel.trim(),
        yearSort: Number(editHistory.yearSort || 1900),
        content: editHistory.content.trim(),
        imageUrl: (editHistory.imageUrl || '').trim(),
        referenceDocUrl: (editHistory.referenceDocUrl || '').trim(),
        source: (editHistory.source || '').trim(),
        verificationStatus: editHistory.verificationStatus || 'needs_verification',
        sortOrder: Number(editHistory.sortOrder || milestones.length + 1),
        isPublished: canPublish ? Boolean(editHistory.isPublished) : false,
      };
      if (isNew) payload.createdByUid = currentUser.uid;
      await saveDocumentWithId('history_milestones', docId, payload, isNew);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: isNew ? 'Thêm mốc lịch sử' : 'Cập nhật mốc lịch sử',
        entityType: 'history_milestones',
        entityId: docId,
        result: 'success',
        summary: `${isNew ? 'Thêm' : 'Sửa'} mốc lịch sử "${payload.title}".`,
      });
      setEditHistory(null);
      setStatusMsg('Đã lưu mốc lịch sử thành công.');
      await loadSection();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Chưa thể lưu mốc lịch sử.'));
    } finally {
      setSaving(false);
    }
  };

  const swapMilestoneOrder = async (index: number, delta: number) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= milestones.length) return;
    const a = milestones[index];
    const b = milestones[targetIdx];
    if (!a.id || !b.id) return;
    try {
      await Promise.all([
        saveDocumentWithId('history_milestones', a.id, { sortOrder: b.sortOrder }, false),
        saveDocumentWithId('history_milestones', b.id, { sortOrder: a.sortOrder }, false),
      ]);
      await loadSection();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể thay đổi thứ tự.'));
    }
  };

  // --- Deity Save ---
  const saveDeity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDeity || !editDeity.title || !editDeity.content) {
      setErrorMsg('Vui lòng nhập tiêu đề và nội dung hồ sơ thờ tự.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const isNew = !editDeity.id;
      const docId = editDeity.id || generateDocId('dei');
      const payload: Record<string, unknown> = {
        title: editDeity.title.trim(),
        deityName: (editDeity.deityName || '').trim(),
        recordType: editDeity.recordType || 'than_tich',
        sourceClassification: editDeity.sourceClassification || 'dang_nghien_cuu',
        content: editDeity.content.trim(),
        ritualNotes: (editDeity.ritualNotes || '').trim(),
        imageUrls: (editDeity.imageUrls || []).slice(0, 10),
        attachmentUrls: (editDeity.attachmentUrls || []).slice(0, 5),
        source: (editDeity.source || '').trim(),
        verificationStatus: editDeity.verificationStatus || 'needs_verification',
        sortOrder: Number(editDeity.sortOrder || deities.length + 1),
        isPublished: canPublish ? Boolean(editDeity.isPublished) : false,
      };
      if (isNew) payload.createdByUid = currentUser.uid;
      await saveDocumentWithId('deity_records', docId, payload, isNew);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: isNew ? 'Thêm hồ sơ Thần tích – Thờ tự' : 'Cập nhật hồ sơ Thần tích – Thờ tự',
        entityType: 'deity_records',
        entityId: docId,
        result: 'success',
        summary: `${isNew ? 'Thêm' : 'Sửa'} hồ sơ "${payload.title}".`,
      });
      setEditDeity(null);
      setStatusMsg('Đã lưu hồ sơ Thần tích – Thờ tự.');
      await loadSection();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Chưa thể lưu hồ sơ thờ tự.'));
    } finally {
      setSaving(false);
    }
  };

  // --- Sac Phong Save ---
  const saveSacPhong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSacPhong || !editSacPhong.docCode || !editSacPhong.title) {
      setErrorMsg('Vui lòng nhập mã tư liệu và tên sắc phong / tư liệu cổ.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const isNew = !editSacPhong.id;
      const docId = editSacPhong.id || generateDocId('sp');
      const payload: Record<string, unknown> = {
        docCode: editSacPhong.docCode.trim(),
        title: editSacPhong.title.trim(),
        docType: editSacPhong.docType || 'sac_phong',
        era: (editSacPhong.era || '').trim(),
        dynasty: (editSacPhong.dynasty || '').trim(),
        description: (editSacPhong.description || '').trim(),
        origin: (editSacPhong.origin || '').trim(),
        providerName: (editSacPhong.providerName || '').trim(),
        verifierName: (editSacPhong.verifierName || '').trim(),
        preservationState: (editSacPhong.preservationState || '').trim(),
        originalImageUrl: (editSacPhong.originalImageUrl || '').trim(),
        hanNomText: (editSacPhong.hanNomText || '').trim(),
        transliteration: (editSacPhong.transliteration || '').trim(),
        vietnameseTranslation: (editSacPhong.vietnameseTranslation || '').trim(),
        relatedFileUrls: (editSacPhong.relatedFileUrls || []).slice(0, 5),
        verificationStatus: editSacPhong.verificationStatus || 'needs_verification',
        isPublished: canPublish ? Boolean(editSacPhong.isPublished) : false,
      };
      if (isNew) payload.createdByUid = currentUser.uid;
      await saveDocumentWithId('sac_phong_records', docId, payload, isNew);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: isNew ? 'Thêm hồ sơ Sắc phong – Tư liệu cổ' : 'Cập nhật hồ sơ Sắc phong – Tư liệu cổ',
        entityType: 'sac_phong_records',
        entityId: docId,
        result: 'success',
        summary: `${isNew ? 'Thêm' : 'Sửa'} tư liệu cổ "${payload.docCode} - ${payload.title}".`,
      });
      setEditSacPhong(null);
      setStatusMsg('Đã lưu hồ sơ Sắc phong – Tư liệu cổ.');
      await loadSection();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Chưa thể lưu hồ sơ tư liệu cổ.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (collectionName: string, id: string, title: string) => {
    try {
      await deleteDocumentById(collectionName, id);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Xóa hồ sơ di sản',
        entityType: collectionName,
        entityId: id,
        result: 'success',
        summary: `Đã xóa hồ sơ "${title}".`,
      });
      setStatusMsg(`Đã xóa hồ sơ "${title}".`);
      await loadSection();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa hồ sơ.'));
    }
  };

  const sectionTitle =
    section === 'history'
      ? 'Quản lý Lịch sử đình (Dòng thời gian)'
      : section === 'deity'
        ? 'Quản lý Thần tích – Thờ tự'
        : 'Quản lý Sắc phong – Tư liệu cổ';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">{sectionTitle}</h2>
          <p className="text-sm text-[#493326]/80">
            Bảo đảm ghi rõ nguồn cung cấp, người xác minh và không suy diễn nội dung khi chưa kiểm chứng.
          </p>
        </div>

        {!editHistory && !editDeity && !editSacPhong && (
          <button
            type="button"
            onClick={() => {
              if (section === 'history') {
                setEditHistory({
                  title: '',
                  periodLabel: '',
                  yearSort: 1900,
                  content: '',
                  verificationStatus: 'needs_verification',
                  sortOrder: milestones.length + 1,
                  isPublished: false,
                });
              } else if (section === 'deity') {
                setEditDeity({
                  title: '',
                  deityName: '',
                  recordType: 'than_tich',
                  sourceClassification: 'dang_nghien_cuu',
                  content: '',
                  imageUrls: [],
                  attachmentUrls: [],
                  verificationStatus: 'needs_verification',
                  sortOrder: deities.length + 1,
                  isPublished: false,
                });
              } else {
                setEditSacPhong({
                  docCode: `SP-${String(sacPhongs.length + 1).padStart(3, '0')}`,
                  title: '',
                  docType: 'sac_phong',
                  verificationStatus: 'needs_verification',
                  isPublished: false,
                  relatedFileUrls: [],
                });
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm hồ sơ mới</span>
          </button>
        )}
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

      {/* History Form */}
      {section === 'history' && editHistory && (
        <form onSubmit={saveHistory} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4">
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            {editHistory.id ? 'Chỉnh sửa mốc lịch sử' : 'Thêm mốc lịch sử mới'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tiêu đề mốc lịch sử *</label>
              <input
                type="text"
                required
                value={editHistory.title || ''}
                onChange={(e) => setEditHistory({ ...editHistory, title: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Niên đại hiển thị *</label>
              <input
                type="text"
                required
                placeholder="Ví dụ: Đầu thế kỷ XX"
                value={editHistory.periodLabel || ''}
                onChange={(e) => setEditHistory({ ...editHistory, periodLabel: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Năm sắp xếp (số)</label>
              <input
                type="number"
                value={editHistory.yearSort || 1900}
                onChange={(e) => setEditHistory({ ...editHistory, yearSort: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Trạng thái xác minh</label>
              <select
                value={editHistory.verificationStatus || 'needs_verification'}
                onChange={(e) =>
                  setEditHistory({ ...editHistory, verificationStatus: e.target.value as VerificationStatus })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                {(Object.keys(VERIFICATION_LABELS) as VerificationStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {VERIFICATION_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Nguồn cung cấp</label>
              <input
                type="text"
                value={editHistory.source || ''}
                onChange={(e) => setEditHistory({ ...editHistory, source: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Nội dung chi tiết *</label>
            <textarea
              rows={5}
              required
              value={editHistory.content || ''}
              onChange={(e) => setEditHistory({ ...editHistory, content: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh minh họa</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editHistory.imageUrl || ''}
                  onChange={(e) => setEditHistory({ ...editHistory, imageUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
                <label className="px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5 inline mr-1" />
                  Tải ảnh
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadAsset(f, (url) => setEditHistory({ ...editHistory, imageUrl: url }));
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tài liệu tham khảo (PDF / Link)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editHistory.referenceDocUrl || ''}
                  onChange={(e) => setEditHistory({ ...editHistory, referenceDocUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
                <label className="px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5 inline mr-1" />
                  Tải PDF
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadAsset(f, (url) => setEditHistory({ ...editHistory, referenceDocUrl: url }));
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {canPublish && (
            <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
              <input
                type="checkbox"
                checked={Boolean(editHistory.isPublished)}
                onChange={(e) => setEditHistory({ ...editHistory, isPublished: e.target.checked })}
              />
              <span>Công khai mốc lịch sử này trên website</span>
            </label>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu mốc lịch sử'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditHistory(null)}
              className="px-4 py-2 rounded border border-[#D7B875] text-xs"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* Deity Form */}
      {section === 'deity' && editDeity && (
        <form onSubmit={saveDeity} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4">
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            {editDeity.id ? 'Chỉnh sửa hồ sơ Thần tích – Thờ tự' : 'Thêm hồ sơ Thần tích – Thờ tự'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tiêu đề hồ sơ *</label>
              <input
                type="text"
                required
                value={editDeity.title || ''}
                onChange={(e) => setEditDeity({ ...editDeity, title: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Đối tượng thờ tự</label>
              <input
                type="text"
                value={editDeity.deityName || ''}
                onChange={(e) => setEditDeity({ ...editDeity, deityName: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Nhóm nội dung</label>
              <select
                value={editDeity.recordType || 'than_tich'}
                onChange={(e) =>
                  setEditDeity({ ...editDeity, recordType: e.target.value as DeityRecord['recordType'] })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                {(Object.keys(DEITY_TYPE_LABELS) as Array<DeityRecord['recordType']>).map((k) => (
                  <option key={k} value={k}>
                    {DEITY_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Phân loại nguồn</label>
              <select
                value={editDeity.sourceClassification || 'dang_nghien_cuu'}
                onChange={(e) =>
                  setEditDeity({
                    ...editDeity,
                    sourceClassification: e.target.value as DeityRecord['sourceClassification'],
                  })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                {(Object.keys(SOURCE_CLASSIFICATION_LABELS) as Array<DeityRecord['sourceClassification']>).map((k) => (
                  <option key={k} value={k}>
                    {SOURCE_CLASSIFICATION_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Trạng thái xác minh</label>
              <select
                value={editDeity.verificationStatus || 'needs_verification'}
                onChange={(e) =>
                  setEditDeity({ ...editDeity, verificationStatus: e.target.value as VerificationStatus })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                {(Object.keys(VERIFICATION_LABELS) as VerificationStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {VERIFICATION_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Nội dung *</label>
            <textarea
              rows={5}
              required
              value={editDeity.content || ''}
              onChange={(e) => setEditDeity({ ...editDeity, content: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Ghi chú nghi thức truyền thống</label>
            <textarea
              rows={3}
              value={editDeity.ritualNotes || ''}
              onChange={(e) => setEditDeity({ ...editDeity, ritualNotes: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Nguồn tư liệu</label>
              <input
                type="text"
                value={editDeity.source || ''}
                onChange={(e) => setEditDeity({ ...editDeity, source: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">
                Đính kèm hình ảnh không gian thờ tự ({(editDeity.imageUrls || []).length}/10)
              </label>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Thêm ảnh đính kèm</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      handleUploadAsset(f, (url) =>
                        setEditDeity({ ...editDeity, imageUrls: [...(editDeity.imageUrls || []), url].slice(0, 10) }),
                      );
                    }
                  }}
                />
              </label>
            </div>
          </div>

          {canPublish && (
            <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
              <input
                type="checkbox"
                checked={Boolean(editDeity.isPublished)}
                onChange={(e) => setEditDeity({ ...editDeity, isPublished: e.target.checked })}
              />
              <span>Công khai hồ sơ này trên website</span>
            </label>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu hồ sơ'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditDeity(null)}
              className="px-4 py-2 rounded border border-[#D7B875] text-xs"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* Sac Phong Form */}
      {section === 'sacphong' && editSacPhong && (
        <form onSubmit={saveSacPhong} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4">
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            {editSacPhong.id ? 'Chỉnh sửa hồ sơ Sắc phong – Tư liệu cổ' : 'Thêm hồ sơ Sắc phong – Tư liệu cổ'}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Mã tư liệu *</label>
              <input
                type="text"
                required
                value={editSacPhong.docCode || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, docCode: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tên sắc phong / tư liệu cổ *</label>
              <input
                type="text"
                required
                value={editSacPhong.title || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, title: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Loại tư liệu</label>
              <select
                value={editSacPhong.docType || 'sac_phong'}
                onChange={(e) =>
                  setEditSacPhong({ ...editSacPhong, docType: e.target.value as SacPhongRecord['docType'] })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                <option value="sac_phong">Sắc phong</option>
                <option value="han_nom">Văn bản Hán Nôm</option>
                <option value="bia_ky">Bia ký / Hoành phi / Câu đối</option>
                <option value="ho_so_co">Hồ sơ tư liệu cổ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Niên đại</label>
              <input
                type="text"
                value={editSacPhong.era || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, era: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Triều đại</label>
              <input
                type="text"
                value={editSacPhong.dynasty || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, dynasty: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Trạng thái xác minh</label>
              <select
                value={editSacPhong.verificationStatus || 'needs_verification'}
                onChange={(e) =>
                  setEditSacPhong({
                    ...editSacPhong,
                    verificationStatus: e.target.value as VerificationStatus,
                  })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                {(Object.keys(VERIFICATION_LABELS) as VerificationStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {VERIFICATION_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Nguồn gốc</label>
              <input
                type="text"
                value={editSacPhong.origin || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, origin: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Người cung cấp</label>
              <input
                type="text"
                value={editSacPhong.providerName || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, providerName: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Người xác minh</label>
              <input
                type="text"
                value={editSacPhong.verifierName || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, verifierName: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tình trạng bảo quản</label>
              <input
                type="text"
                value={editSacPhong.preservationState || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, preservationState: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh gốc độ phân giải cao</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editSacPhong.originalImageUrl || ''}
                  onChange={(e) => setEditSacPhong({ ...editSacPhong, originalImageUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
                <label className="px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5 inline mr-1" />
                  Tải ảnh gốc
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadAsset(f, (url) => setEditSacPhong({ ...editSacPhong, originalImageUrl: url }));
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">Mô tả tổng quát</label>
            <textarea
              rows={2}
              value={editSacPhong.description || ''}
              onChange={(e) => setEditSacPhong({ ...editSacPhong, description: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Văn bản Hán Nôm</label>
              <textarea
                rows={4}
                value={editSacPhong.hanNomText || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, hanNomText: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Bản phiên âm</label>
              <textarea
                rows={4}
                value={editSacPhong.transliteration || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, transliteration: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Bản dịch tiếng Việt</label>
              <textarea
                rows={4}
                value={editSacPhong.vietnameseTranslation || ''}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, vietnameseTranslation: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          {canPublish && (
            <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
              <input
                type="checkbox"
                checked={Boolean(editSacPhong.isPublished)}
                onChange={(e) => setEditSacPhong({ ...editSacPhong, isPublished: e.target.checked })}
              />
              <span>Công khai hồ sơ tư liệu cổ này trên website</span>
            </label>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu hồ sơ'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditSacPhong(null)}
              className="px-4 py-2 rounded border border-[#D7B875] text-xs"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* List tables */}
      {!editHistory && !editDeity && !editSacPhong && (
        <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh sách hồ sơ...</div>
          ) : section === 'history' ? (
            milestones.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#493326]/80">Chưa có mốc lịch sử nào.</div>
            ) : (
              <div className="divide-y divide-[#D7B875]/35">
                {milestones.map((m, idx) => (
                  <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#7D1F25] font-medium">
                        {m.periodLabel} · {VERIFICATION_LABELS[m.verificationStatus]} ·{' '}
                        {m.isPublished ? 'Đã công khai' : 'Chưa công khai'}
                      </p>
                      <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23]">{m.title}</h4>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => swapMilestoneOrder(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded border border-[#D7B875] disabled:opacity-40"
                        aria-label="Di chuyển lên"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => swapMilestoneOrder(idx, 1)}
                        disabled={idx === milestones.length - 1}
                        className="p-1.5 rounded border border-[#D7B875] disabled:opacity-40"
                        aria-label="Di chuyển xuống"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditHistory(m)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs font-medium"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>
                      {canDelete && m.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ col: 'history_milestones', id: m.id!, title: m.title })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : section === 'deity' ? (
            deities.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#493326]/80">Chưa có hồ sơ Thần tích – Thờ tự nào.</div>
            ) : (
              <div className="divide-y divide-[#D7B875]/35">
                {deities.map((d) => (
                  <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#7D1F25] font-medium">
                        {DEITY_TYPE_LABELS[d.recordType]} · {SOURCE_CLASSIFICATION_LABELS[d.sourceClassification]} ·{' '}
                        {d.isPublished ? 'Đã công khai' : 'Chưa công khai'}
                      </p>
                      <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23]">{d.title}</h4>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditDeity(d)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs font-medium"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>
                      {canDelete && d.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ col: 'deity_records', id: d.id!, title: d.title })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : sacPhongs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#493326]/80">Chưa có hồ sơ Sắc phong – Tư liệu cổ nào.</div>
          ) : (
            <div className="divide-y divide-[#D7B875]/35">
              {sacPhongs.map((sp) => (
                <div key={sp.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono-code text-[#7D1F25]">
                      {sp.docCode} · {VERIFICATION_LABELS[sp.verificationStatus]} ·{' '}
                      {sp.isPublished ? 'Đã công khai' : 'Chưa công khai'}
                    </p>
                    <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23]">{sp.title}</h4>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditSacPhong(sp)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs font-medium"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>
                    {currentUser.role === 'super_admin' && sp.id && (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget({ col: 'sac_phong_records', id: sp.id!, title: sp.title })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title="Xác nhận xóa hồ sơ di sản"
        message={`Bạn chắc chắn muốn xóa vĩnh viễn hồ sơ "${confirmTarget?.title || ''}"?`}
        confirmLabel="Xóa hồ sơ"
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => {
          const t = confirmTarget;
          setConfirmTarget(null);
          if (t) handleDelete(t.col, t.id, t.title);
        }}
      />
    </div>
  );
}
