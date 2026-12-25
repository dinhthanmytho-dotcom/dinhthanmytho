import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Edit3,
  Eye,
  EyeOff,
  HeartHandshake,
  Phone,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  User,
  UserCheck,
} from 'lucide-react';
import type {
  BenefactorPartner,
  BenefactorType,
  CommitteeMember,
  StaffAccount,
} from '../../types.ts';
import { BENEFACTOR_TYPE_LABELS } from '../../types.ts';
import {
  deleteCommitteePrivateContact,
  deleteDocumentById,
  fetchAllStaffCollection,
  fetchCommitteePrivateContacts,
  generateDocId,
  logActivitySafe,
  saveCommitteePrivateContact,
  saveDocumentWithId,
} from '../../lib/db.ts';
import { toVietnameseError } from '../../lib/errorMessages.ts';
import { maskPersonalContact } from '../../lib/privacyMask.ts';
import { uploadStaffFile } from '../../lib/uploadClient.ts';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

// 1. Ban Tế tự qua các nhiệm kỳ Manager
export function CommitteeManager({ currentUser }: { currentUser: StaffAccount }) {
  const [items, setItems] = useState<CommitteeMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [search, setSearch] = useState('');
  const [termFilter, setTermFilter] = useState('all');
  const [editItem, setEditItem] = useState<Partial<CommitteeMember> | null>(null);
  const [privateContacts, setPrivateContacts] = useState<Record<string, string>>({});
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; title: string } | null>(null);
  const [confirmMigrate, setConfirmMigrate] = useState(false);

  const canPublish = currentUser.role === 'super_admin' || currentUser.role === 'management_board';
  const canDelete = canPublish;

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [list, privMap] = await Promise.all([
        fetchAllStaffCollection<CommitteeMember>('committee_members', 150),
        canPublish ? fetchCommitteePrivateContacts() : Promise.resolve({} as Record<string, string>),
      ]);
      list.sort(
        (a, b) =>
          Number(b.isCurrentTerm) - Number(a.isCurrentTerm) ||
          b.termStartYear - a.termStartYear ||
          a.sortOrder - b.sortOrder ||
          a.fullName.localeCompare(b.fullName, 'vi'),
      );
      setItems(list);
      setPrivateContacts(privMap);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách Ban Tế tự.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const termOptions = useMemo(() => {
    const unique = new Set<string>();
    items.forEach((m) => {
      if (m.termLabel) unique.add(m.termLabel);
    });
    return Array.from(unique);
  }, [items]);

  const legacyPublicMembers = useMemo(
    () => items.filter((m) => Boolean(m.id && (m.contactInfo || '').trim())),
    [items],
  );

  const getEffectiveContact = (m: CommitteeMember): string =>
    (m.id && privateContacts[m.id]) || (m.contactInfo || '').trim();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((m) => {
      if (termFilter !== 'all' && m.termLabel !== termFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.position.toLowerCase().includes(q) ||
        m.termLabel.toLowerCase().includes(q) ||
        getEffectiveContact(m).toLowerCase().includes(q)
      );
    });
  }, [items, search, termFilter, privateContacts]);

  const handleUploadAvatar = async (file: File) => {
    setUploading(true);
    setErrorMsg('');
    try {
      const res = await uploadStaffFile(file, canPublish ? 'public' : 'internal');
      setEditItem((prev) => (prev ? { ...prev, avatarUrl: res.fileUrl } : prev));
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải ảnh đại diện lên hệ thống.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;

    const fullName = (editItem.fullName || '').trim();
    const position = (editItem.position || '').trim();
    const termLabel = (editItem.termLabel || '').trim();
    const contactInfo = (editItem.contactInfo || '').trim();
    const avatarUrl = (editItem.avatarUrl || '').trim();
    const bioNote = (editItem.bioNote || '').trim();
    const termStartYear = Math.trunc(Number(editItem.termStartYear || new Date().getFullYear()));
    const sortOrder = Math.trunc(Number(editItem.sortOrder ?? items.length + 1));

    if (fullName.length < 2 || position.length < 2 || termLabel.length < 2) {
      setErrorMsg('Vui lòng nhập đầy đủ họ tên, chức vụ và nhiệm kỳ (tối thiểu 2 ký tự).');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const isNew = !editItem.id;
      const docId = editItem.id || generateDocId('btt');
      const payload: Record<string, unknown> = {
        fullName: fullName.slice(0, 140),
        position: position.slice(0, 120),
        termLabel: termLabel.slice(0, 100),
        termStartYear,
        isCurrentTerm: Boolean(editItem.isCurrentTerm),
        avatarUrl: avatarUrl.slice(0, 600),
        bioNote: bioNote.slice(0, 1000),
        sortOrder,
      };
      if (canPublish || isNew) {
        // Persist private contact BEFORE clearing public contactInfo so zero data can be lost.
        payload.contactInfo = '';
      }
      if (isNew) {
        payload.createdByUid = currentUser.uid;
        payload.isPublished = canPublish ? Boolean(editItem.isPublished) : false;
      } else if (canPublish) {
        payload.isPublished = Boolean(editItem.isPublished);
      }

      if (canPublish) {
        if (contactInfo) {
          await saveCommitteePrivateContact(docId, contactInfo, currentUser.uid);
        } else if (!isNew && privateContacts[docId]) {
          await deleteCommitteePrivateContact(docId);
        }
      }

      await saveDocumentWithId('committee_members', docId, payload, isNew);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: isNew ? 'Thêm thành viên Ban Tế tự' : 'Cập nhật thành viên Ban Tế tự',
        entityType: 'committee_members',
        entityId: docId,
        result: 'success',
        summary: `${isNew ? 'Thêm' : 'Cập nhật'} thành viên "${fullName}" (${position} - ${termLabel}).`,
      });
      setEditItem(null);
      setStatusMsg('Đã lưu thông tin thành viên Ban Tế tự (liên hệ được tách lưu nội bộ an toàn).');
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể lưu thông tin thành viên Ban Tế tự.'));
    } finally {
      setSaving(false);
    }
  };

  const handleMigratePrivateContacts = async () => {
    if (!canPublish || legacyPublicMembers.length === 0) return;
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    let migratedCount = 0;
    try {
      for (const m of legacyPublicMembers) {
        if (!m.id) continue;
        const legacyValue = (m.contactInfo || '').trim();
        if (!legacyValue) continue;
        // Write to private collection first, then clear public field.
        await saveCommitteePrivateContact(m.id, legacyValue, currentUser.uid);
        await saveDocumentWithId('committee_members', m.id, { contactInfo: '' }, false);
        migratedCount += 1;
      }
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Chuyển liên hệ Ban Tế tự sang kho nội bộ',
        entityType: 'committee_private_contacts',
        result: 'success',
        summary: `Đã chuyển ${migratedCount} thông tin liên hệ sang kho nội bộ và xóa khỏi bản công khai committee_members.`,
      });
      setStatusMsg(`Đã chuyển an toàn ${migratedCount} thông tin liên hệ sang kho nội bộ.`);
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể hoàn tất chuyển đổi thông tin liên hệ nội bộ.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (member: CommitteeMember) => {
    if (!canPublish || !member.id) return;
    try {
      await saveDocumentWithId(
        'committee_members',
        member.id,
        { isPublished: !member.isPublished },
        false,
      );
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: member.isPublished ? 'Ẩn thành viên Ban Tế tự' : 'Công khai thành viên Ban Tế tự',
        entityType: 'committee_members',
        entityId: member.id,
        result: 'success',
        summary: `${member.isPublished ? 'Ẩn' : 'Công khai'} hồ sơ "${member.fullName}".`,
      });
      setStatusMsg(member.isPublished ? 'Đã ẩn hồ sơ khỏi trang công khai.' : 'Đã công khai hồ sơ lên website.');
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể cập nhật trạng thái công khai.'));
    }
  };

  const handleDelete = async (id: string, title: string) => {
    try {
      if (canPublish && privateContacts[id]) {
        await deleteCommitteePrivateContact(id);
      }
      await deleteDocumentById('committee_members', id);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Xóa thành viên Ban Tế tự',
        entityType: 'committee_members',
        entityId: id,
        result: 'success',
        summary: `Đã xóa hồ sơ Ban Tế tự "${title}".`,
      });
      setStatusMsg(`Đã xóa hồ sơ "${title}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa hồ sơ thành viên Ban Tế tự.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">
            Quản lý Ban Tế tự qua các nhiệm kỳ
          </h2>
          <p className="text-sm text-[#493326]/80">
            Lưu trữ họ tên, chức vụ, nhiệm kỳ (đương nhiệm &amp; các nhiệm kỳ trước), liên hệ và ảnh đại diện.
          </p>
        </div>

        {!editItem && (
          <button
            type="button"
            onClick={() =>
              setEditItem({
                fullName: '',
                position: '',
                termLabel: `Nhiệm kỳ ${new Date().getFullYear()} - ${new Date().getFullYear() + 5}`,
                termStartYear: new Date().getFullYear(),
                isCurrentTerm: true,
                contactInfo: '',
                avatarUrl: '',
                bioNote: '',
                sortOrder: items.length + 1,
                isPublished: canPublish,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm thành viên Ban Tế tự</span>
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

      {editItem ? (
        <form onSubmit={handleSave} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4">
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            {editItem.id ? 'Chỉnh sửa thông tin thành viên Ban Tế tự' : 'Thêm thành viên Ban Tế tự mới'}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Họ và tên *</label>
              <input
                type="text"
                required
                maxLength={140}
                value={editItem.fullName || ''}
                onChange={(e) => setEditItem({ ...editItem, fullName: e.target.value })}
                placeholder="Ví dụ: Ông Nguyễn Văn..."
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Chức vụ trong Ban Tế tự *</label>
              <input
                type="text"
                required
                maxLength={120}
                value={editItem.position || ''}
                onChange={(e) => setEditItem({ ...editItem, position: e.target.value })}
                placeholder="Ví dụ: Trưởng Ban Tế tự, Phó Ban, Thủ quỹ, Chánh bái..."
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Tên nhiệm kỳ *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={editItem.termLabel || ''}
                onChange={(e) => setEditItem({ ...editItem, termLabel: e.target.value })}
                placeholder="Ví dụ: Nhiệm kỳ 2022 - 2027"
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Năm bắt đầu nhiệm kỳ *</label>
              <input
                type="number"
                required
                value={editItem.termStartYear ?? new Date().getFullYear()}
                onChange={(e) => setEditItem({ ...editItem, termStartYear: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Thứ tự sắp xếp</label>
              <input
                type="number"
                value={editItem.sortOrder ?? 1}
                onChange={(e) => setEditItem({ ...editItem, sortOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">
                Thông tin liên hệ nội bộ (chỉ Ban Quản lý &amp; Quản trị viên cao nhất)
              </label>
              <input
                type="text"
                maxLength={160}
                disabled={!canPublish}
                value={editItem.contactInfo || ''}
                onChange={(e) => setEditItem({ ...editItem, contactInfo: e.target.value })}
                placeholder={canPublish ? 'Số điện thoại / email nội bộ...' : 'Chỉ Ban Quản lý được chỉnh sửa liên hệ nội bộ'}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm disabled:opacity-60"
              />
              <p className="text-[11px] text-[#493326]/75 mt-1">
                Dữ liệu được lưu riêng tại <code>committee_private_contacts</code> và <strong>không</strong> xuất hiện trong bản công khai <code>committee_members</code>.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh đại diện</label>
              <div className="flex items-center gap-2">
                {editItem.avatarUrl ? (
                  <img
                    src={editItem.avatarUrl}
                    alt="Ảnh đại diện xem trước"
                    className="w-10 h-10 rounded object-contain bg-[#FBF8F0] border border-[#D7B875] shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded bg-[#F5EBD6] border border-[#D7B875] flex items-center justify-center text-[#7D1F25]/70 shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
                <input
                  type="text"
                  maxLength={600}
                  value={editItem.avatarUrl || ''}
                  onChange={(e) => setEditItem({ ...editItem, avatarUrl: e.target.value })}
                  placeholder="Đường dẫn ảnh hoặc tải lên từ thiết bị"
                  className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
                <label className="px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 inline mr-1" />
                  {uploading ? 'Đang tải...' : 'Tải ảnh'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadAvatar(f);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">
              Ghi chú tiểu sử / Công đức đóng góp
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={editItem.bioNote || ''}
              onChange={(e) => setEditItem({ ...editItem, bioNote: e.target.value })}
              placeholder="Ghi nhận ngắn gọn quá trình tham gia Ban Tế tự hoặc nhiệm vụ phụ trách..."
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
              <input
                type="checkbox"
                checked={Boolean(editItem.isCurrentTerm)}
                onChange={(e) => setEditItem({ ...editItem, isCurrentTerm: e.target.checked })}
              />
              <span>Thuộc Ban Tế tự đương nhiệm</span>
            </label>

            {canPublish && (
              <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
                <input
                  type="checkbox"
                  checked={Boolean(editItem.isPublished)}
                  onChange={(e) => setEditItem({ ...editItem, isPublished: e.target.checked })}
                />
                <span>Công khai trên website</span>
              </label>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu thông tin'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditItem(null)}
              className="px-4 py-2 rounded border border-[#D7B875] text-xs"
            >
              Hủy
            </button>
          </div>
        </form>
      ) : (
        <>
          {canPublish && legacyPublicMembers.length > 0 && (
            <div className="p-4 rounded-lg bg-[#F5EBD6] border border-[#7D1F25]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-[#332A23]">
                <ShieldAlert className="w-4 h-4 text-[#7D1F25] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-[#7D1F25]">
                    Phát hiện {legacyPublicMembers.length} hồ sơ vẫn còn số liên hệ trên bản công khai
                  </p>
                  <p className="text-[#493326]">
                    Nên chuyển sang kho nội bộ <code>committee_private_contacts</code> và xóa khỏi <code>committee_members</code> để ngăn lộ số điện thoại qua API công khai.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmMigrate(true)}
                className="px-3.5 py-2 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold shrink-0 disabled:opacity-60"
              >
                Chuyển sang kho nội bộ
              </button>
            </div>
          )}

          <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#493326]/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo họ tên, chức vụ, nhiệm kỳ hoặc liên hệ..."
                className="w-full pl-9 pr-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <select
              value={termFilter}
              onChange={(e) => setTermFilter(e.target.value)}
              className="px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            >
              <option value="all">Tất cả nhiệm kỳ ({items.length})</option>
              {termOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh sách Ban Tế tự...</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#493326]/80">
                Chưa có hồ sơ thành viên Ban Tế tự nào. Nhấn &quot;Thêm thành viên Ban Tế tự&quot; để tạo mới.
              </div>
            ) : (
              <div className="divide-y divide-[#D7B875]/35">
                {filtered.map((m) => (
                  <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      {m.avatarUrl ? (
                        <img
                          src={m.avatarUrl}
                          alt={m.fullName}
                          referrerPolicy="no-referrer"
                          className="w-12 h-14 rounded-md object-contain bg-[#FBF8F0] border border-[#D7B875]/70 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-14 rounded-md bg-[#F5EBD6] border border-[#D7B875]/70 flex items-center justify-center text-[#7D1F25]/70 shrink-0">
                          <User className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold text-[#7D1F25]">{m.position}</span>
                          <span className="text-[#493326]/60">·</span>
                          <span className="text-[#493326]">{m.termLabel}</span>
                          {m.isCurrentTerm && (
                            <span className="px-1.5 py-0.5 rounded bg-[#7D1F25] text-[#FBF8F0] text-[10px] font-semibold">
                              Đương nhiệm
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              m.isPublished
                                ? 'bg-[#F5EBD6] text-[#332A23]'
                                : 'bg-[#332A23]/10 text-[#493326]'
                            }`}
                          >
                            {m.isPublished ? 'Đã công khai' : 'Chưa công khai'}
                          </span>
                        </div>
                        <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23]">
                          {m.fullName}
                        </h4>
                        {getEffectiveContact(m) && (
                          <p className="text-xs text-[#493326]/85 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-[#A77B38]" />
                            <span>
                              {getEffectiveContact(m)}
                              {(m.contactInfo || '').trim() ? ' (đang ở bản công khai cũ)' : ' (nội bộ)'}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canPublish && (
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#D7B875] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
                          title={m.isPublished ? 'Ẩn khỏi website' : 'Công khai lên website'}
                        >
                          {m.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{m.isPublished ? 'Ẩn' : 'Công khai'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditItem({ ...m, contactInfo: getEffectiveContact(m) })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs font-medium"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>
                      {canDelete && m.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ id: m.id!, title: m.fullName })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                          aria-label={`Xóa ${m.fullName}`}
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
        </>
      )}

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title="Xác nhận xóa thành viên Ban Tế tự"
        message={`Bạn chắc chắn muốn xóa hồ sơ "${confirmTarget?.title || ''}" khỏi danh sách Ban Tế tự?`}
        confirmLabel="Xóa hồ sơ"
        onCancel={() => setConfirmTarget(null)}
        onConfirm={async () => {
          const t = confirmTarget;
          setConfirmTarget(null);
          if (t) await handleDelete(t.id, t.title);
        }}
      />

      <ConfirmModal
        open={confirmMigrate}
        title="Chuyển thông tin liên hệ sang kho nội bộ"
        message={`Sẽ sao chép ${legacyPublicMembers.length} thông tin liên hệ sang collection riêng committee_private_contacts (chỉ Ban Quản lý & Quản trị viên cao nhất được xem) rồi xóa khỏi document công khai committee_members. Tiếp tục?`}
        confirmLabel="Chuyển an toàn"
        danger={false}
        onCancel={() => setConfirmMigrate(false)}
        onConfirm={async () => {
          setConfirmMigrate(false);
          await handleMigratePrivateContacts();
        }}
      />
    </div>
  );
}

// 2. Mạnh thường quân, Cơ quan / Cá nhân có liên quan Manager
export function BenefactorsManager({ currentUser }: { currentUser: StaffAccount }) {
  const [items, setItems] = useState<BenefactorPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | BenefactorType>('all');
  const [editItem, setEditItem] = useState<Partial<BenefactorPartner> | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; title: string } | null>(null);

  const canPublish = currentUser.role === 'super_admin' || currentUser.role === 'management_board';
  const canDelete = canPublish;

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await fetchAllStaffCollection<BenefactorPartner>('benefactors_partners', 150);
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'));
      setItems(list);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách mạnh thường quân và đơn vị liên quan.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.entityType !== typeFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.roleOrContribution.toLowerCase().includes(q) ||
        (item.periodOrYear || '').toLowerCase().includes(q) ||
        (item.contactOrAddress || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, typeFilter]);

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    setErrorMsg('');
    try {
      const res = await uploadStaffFile(file, canPublish ? 'public' : 'internal');
      setEditItem((prev) => (prev ? { ...prev, avatarOrLogoUrl: res.fileUrl } : prev));
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải ảnh / biểu trưng lên hệ thống.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;

    const name = (editItem.name || '').trim();
    const roleOrContribution = (editItem.roleOrContribution || '').trim();
    const periodOrYear = (editItem.periodOrYear || '').trim();
    const contactOrAddress = (editItem.contactOrAddress || '').trim();
    const avatarOrLogoUrl = (editItem.avatarOrLogoUrl || '').trim();
    const notes = (editItem.notes || '').trim();
    const sortOrder = Math.trunc(Number(editItem.sortOrder ?? items.length + 1));

    if (name.length < 2 || roleOrContribution.length < 2) {
      setErrorMsg('Vui lòng nhập đầy đủ tên cá nhân / tổ chức và nội dung đóng góp hoặc vai trò liên quan.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const isNew = !editItem.id;
      const docId = editItem.id || generateDocId('mtq');
      const payload: Record<string, unknown> = {
        name: name.slice(0, 180),
        entityType: editItem.entityType || 'manh_thuong_quan',
        roleOrContribution: roleOrContribution.slice(0, 1000),
        periodOrYear: periodOrYear.slice(0, 100),
        contactOrAddress: contactOrAddress.slice(0, 240),
        avatarOrLogoUrl: avatarOrLogoUrl.slice(0, 600),
        notes: notes.slice(0, 1000),
        sortOrder,
      };
      if (isNew) {
        payload.createdByUid = currentUser.uid;
        payload.isPublished = canPublish ? Boolean(editItem.isPublished) : false;
      } else if (canPublish) {
        payload.isPublished = Boolean(editItem.isPublished);
      }

      await saveDocumentWithId('benefactors_partners', docId, payload, isNew);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: isNew ? 'Thêm mạnh thường quân / đối tác' : 'Cập nhật mạnh thường quân / đối tác',
        entityType: 'benefactors_partners',
        entityId: docId,
        result: 'success',
        summary: `${isNew ? 'Thêm' : 'Cập nhật'} hồ sơ "${name}".`,
      });
      setEditItem(null);
      setStatusMsg('Đã lưu thông tin thành công.');
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể lưu hồ sơ mạnh thường quân / đơn vị liên quan.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (partner: BenefactorPartner) => {
    if (!canPublish || !partner.id) return;
    try {
      await saveDocumentWithId(
        'benefactors_partners',
        partner.id,
        { isPublished: !partner.isPublished },
        false,
      );
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: partner.isPublished ? 'Ẩn mạnh thường quân / đối tác' : 'Công khai mạnh thường quân / đối tác',
        entityType: 'benefactors_partners',
        entityId: partner.id,
        result: 'success',
        summary: `${partner.isPublished ? 'Ẩn' : 'Công khai'} hồ sơ "${partner.name}".`,
      });
      setStatusMsg(partner.isPublished ? 'Đã ẩn hồ sơ khỏi trang công khai.' : 'Đã công khai hồ sơ lên website.');
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể cập nhật trạng thái công khai.'));
    }
  };

  const handleDelete = async (id: string, title: string) => {
    try {
      await deleteDocumentById('benefactors_partners', id);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Xóa mạnh thường quân / đối tác',
        entityType: 'benefactors_partners',
        entityId: id,
        result: 'success',
        summary: `Đã xóa hồ sơ "${title}".`,
      });
      setStatusMsg(`Đã xóa hồ sơ "${title}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa hồ sơ.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">
            Mạnh thường quân, Cơ quan &amp; Cá nhân có liên quan
          </h2>
          <p className="text-sm text-[#493326]/80">
            Quản lý danh sách nhà hảo tâm công đức, cơ quan phối hợp và các cá nhân đồng hành cùng Đình Thần Mỹ Thọ.
          </p>
        </div>

        {!editItem && (
          <button
            type="button"
            onClick={() =>
              setEditItem({
                name: '',
                entityType: 'manh_thuong_quan',
                roleOrContribution: '',
                periodOrYear: '',
                contactOrAddress: '',
                avatarOrLogoUrl: '',
                notes: '',
                sortOrder: items.length + 1,
                isPublished: canPublish,
              })
            }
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

      {editItem ? (
        <form onSubmit={handleSave} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-6 space-y-4">
          <h3 className="font-serif-heritage text-xl font-semibold text-[#332A23]">
            {editItem.id ? 'Chỉnh sửa hồ sơ' : 'Thêm Mạnh thường quân / Cơ quan / Cá nhân liên quan'}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#493326] mb-1">
                Tên Mạnh thường quân / Cơ quan / Cá nhân *
              </label>
              <input
                type="text"
                required
                maxLength={180}
                value={editItem.name || ''}
                onChange={(e) => setEditItem({ ...editItem, name: e.target.value })}
                placeholder="Nhập họ tên cá nhân, hộ gia đình hoặc tên cơ quan / đơn vị..."
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Phân nhóm *</label>
              <select
                value={editItem.entityType || 'manh_thuong_quan'}
                onChange={(e) =>
                  setEditItem({ ...editItem, entityType: e.target.value as BenefactorType })
                }
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              >
                {(Object.keys(BENEFACTOR_TYPE_LABELS) as BenefactorType[]).map((k) => (
                  <option key={k} value={k}>
                    {BENEFACTOR_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#493326] mb-1">
              Nội dung đóng góp / Vai trò phối hợp *
            </label>
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={editItem.roleOrContribution || ''}
              onChange={(e) => setEditItem({ ...editItem, roleOrContribution: e.target.value })}
              placeholder="Mô tả nội dung công đức, hỗ trợ trùng tu, bảo tồn hoặc vai trò phối hợp với đình..."
              className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Thời gian / Năm ghi nhận</label>
              <input
                type="text"
                maxLength={100}
                value={editItem.periodOrYear || ''}
                onChange={(e) => setEditItem({ ...editItem, periodOrYear: e.target.value })}
                placeholder="Ví dụ: Năm 2024, Thường niên..."
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Địa chỉ / Liên hệ công khai</label>
              <input
                type="text"
                maxLength={240}
                value={editItem.contactOrAddress || ''}
                onChange={(e) => setEditItem({ ...editItem, contactOrAddress: e.target.value })}
                placeholder="Ấp/Xã, cơ quan hoặc SĐT..."
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
              <p className="text-[11px] text-[#493326]/75 mt-1">
                {editItem.contactOrAddress?.trim()
                  ? `Hiển thị công khai: ${maskPersonalContact(editItem.contactOrAddress, {
                      isOrganization: editItem.entityType === 'co_quan',
                    })}`
                  : 'SĐT và địa chỉ cá nhân tự động hiển thị dạng ****097 trên website công khai.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Thứ tự hiển thị</label>
              <input
                type="number"
                value={editItem.sortOrder ?? 1}
                onChange={(e) => setEditItem({ ...editItem, sortOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm font-mono-code"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ảnh đại diện hoặc Logo đơn vị</label>
              <div className="flex items-center gap-2">
                {editItem.avatarOrLogoUrl ? (
                  <img
                    src={editItem.avatarOrLogoUrl}
                    alt="Xem trước"
                    className="w-10 h-10 rounded object-contain bg-[#FBF8F0] border border-[#D7B875] shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded bg-[#F5EBD6] border border-[#D7B875] flex items-center justify-center text-[#7D1F25]/70 shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                )}
                <input
                  type="text"
                  maxLength={600}
                  value={editItem.avatarOrLogoUrl || ''}
                  onChange={(e) => setEditItem({ ...editItem, avatarOrLogoUrl: e.target.value })}
                  placeholder="Liên kết ảnh hoặc tải tệp lên"
                  className="flex-1 px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
                />
                <label className="px-3 py-2 rounded bg-[#F5EBD6] border border-[#A77B38] text-xs font-medium cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 inline mr-1" />
                  {uploading ? 'Đang tải...' : 'Tải ảnh'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadImage(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ghi chú thêm</label>
              <input
                type="text"
                maxLength={1000}
                value={editItem.notes || ''}
                onChange={(e) => setEditItem({ ...editItem, notes: e.target.value })}
                placeholder="Ghi chú xác minh hoặc thông tin bổ sung..."
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
          </div>

          {canPublish && (
            <label className="inline-flex items-center gap-2 text-sm text-[#332A23]">
              <input
                type="checkbox"
                checked={Boolean(editItem.isPublished)}
                onChange={(e) => setEditItem({ ...editItem, isPublished: e.target.checked })}
              />
              <span>Công khai trên website</span>
            </label>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu thông tin'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditItem(null)}
              className="px-4 py-2 rounded border border-[#D7B875] text-xs"
            >
              Hủy
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#493326]/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên, nội dung đóng góp, năm hoặc địa chỉ..."
                className="w-full pl-9 pr-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | BenefactorType)}
              className="px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0] text-sm"
            >
              <option value="all">Tất cả phân nhóm ({items.length})</option>
              {(Object.keys(BENEFACTOR_TYPE_LABELS) as BenefactorType[]).map((k) => (
                <option key={k} value={k}>
                  {BENEFACTOR_TYPE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh sách...</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#493326]/80">
                Chưa có dữ liệu mạnh thường quân, cơ quan hay cá nhân liên quan nào.
              </div>
            ) : (
              <div className="divide-y divide-[#D7B875]/35">
                {filtered.map((item) => {
                  const Icon =
                    item.entityType === 'co_quan'
                      ? Building2
                      : item.entityType === 'ca_nhan_lien_quan'
                        ? UserCheck
                        : HeartHandshake;
                  return (
                    <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        {item.avatarOrLogoUrl ? (
                          <img
                            src={item.avatarOrLogoUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-md object-contain bg-[#FBF8F0] border border-[#D7B875]/70 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-md bg-[#F5EBD6] border border-[#D7B875]/70 flex items-center justify-center text-[#7D1F25]/70 shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-semibold text-[#7D1F25]">
                              {BENEFACTOR_TYPE_LABELS[item.entityType]}
                            </span>
                            {item.periodOrYear && (
                              <>
                                <span className="text-[#493326]/60">·</span>
                                <span className="text-[#493326]">{item.periodOrYear}</span>
                              </>
                            )}
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                item.isPublished
                                  ? 'bg-[#F5EBD6] text-[#332A23]'
                                  : 'bg-[#332A23]/10 text-[#493326]'
                              }`}
                            >
                              {item.isPublished ? 'Đã công khai' : 'Chưa công khai'}
                            </span>
                          </div>
                          <h4 className="font-serif-heritage text-lg font-semibold text-[#332A23]">
                            {item.name}
                          </h4>
                          <p className="text-xs text-[#493326]/90 line-clamp-2">{item.roleOrContribution}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canPublish && (
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#D7B875] text-xs font-medium text-[#493326] hover:bg-[#F5EBD6]"
                          >
                            {item.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{item.isPublished ? 'Ẩn' : 'Công khai'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditItem(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D7B875] text-xs font-medium"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        {canDelete && item.id && (
                          <button
                            type="button"
                            onClick={() => setConfirmTarget({ id: item.id!, title: item.name })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                            aria-label={`Xóa ${item.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title="Xác nhận xóa hồ sơ"
        message={`Bạn chắc chắn muốn xóa hồ sơ "${confirmTarget?.title || ''}" khỏi danh sách?`}
        confirmLabel="Xóa hồ sơ"
        onCancel={() => setConfirmTarget(null)}
        onConfirm={async () => {
          const t = confirmTarget;
          setConfirmTarget(null);
          if (t) await handleDelete(t.id, t.title);
        }}
      />
    </div>
  );
}
