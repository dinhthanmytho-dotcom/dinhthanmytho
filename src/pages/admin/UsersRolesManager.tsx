import React, { useEffect, useState } from 'react';
import { Lock, Plus, Save, ShieldCheck, Trash2, Unlock, UserPlus } from 'lucide-react';
import type { RoleDefinition, StaffAccount, StaffInvite, StaffRole } from '../../types.ts';
import { ROLE_LABELS } from '../../types.ts';
import {
  DEFAULT_ROLES,
  deleteDocumentById,
  fetchAllStaffCollection,
  logActivitySafe,
  sanitizeEmailKey,
  saveDocumentWithId,
} from '../../lib/db.ts';
import { formatTimestampVi, toVietnameseError } from '../../lib/errorMessages.ts';
import { ROOT_ADMIN_EMAIL } from '../../lib/firebase.ts';
import { ConfirmModal } from '../../components/ConfirmModal.tsx';

export function UsersManager({ currentUser }: { currentUser: StaffAccount }) {
  const [accounts, setAccounts] = useState<StaffAccount[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('editor');
  const [inviteNote, setInviteNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<StaffAccount | null>(null);
  const [confirmDeleteInvite, setConfirmDeleteInvite] = useState<StaffInvite | null>(null);

  const isSuperAdmin = currentUser.role === 'super_admin';

  const loadUsers = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [accList, invList] = await Promise.all([
        fetchAllStaffCollection<StaffAccount>('staff_accounts', 100),
        isSuperAdmin ? fetchAllStaffCollection<StaffInvite>('staff_invites', 100) : Promise.resolve([]),
      ]);
      setAccounts(accList);
      setInvites(invList);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách tài khoản nội bộ.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [currentUser.role]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !inviteName.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ địa chỉ email Google hợp lệ và họ tên thành viên.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const inviteId = sanitizeEmailKey(cleanEmail);
      const isExisting = invites.some((inv) => inv.id === inviteId);
      await saveDocumentWithId(
        'staff_invites',
        inviteId,
        {
          email: cleanEmail,
          displayName: inviteName.trim(),
          role: inviteRole,
          status: 'active',
          departmentNote: inviteNote.trim(),
          ...(isExisting ? {} : { invitedByUid: currentUser.uid }),
        },
        !isExisting,
      );

      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Cấp quyền truy cập nội bộ theo email',
        entityType: 'staff_invites',
        entityId: inviteId,
        result: 'success',
        summary: `Đã cấp quyền vai trò ${ROLE_LABELS[inviteRole]} cho email ${cleanEmail}.`,
      });

      setStatusMsg(
        `Đã cấp quyền cho ${cleanEmail} (${ROLE_LABELS[inviteRole]}). Thành viên này có thể dùng Google đăng nhập tại trang quản trị ngay.`,
      );
      setInviteEmail('');
      setInviteName('');
      setInviteNote('');
      setShowInviteForm(false);
      await loadUsers();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tạo lời mời cấp quyền.'));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateAccount = async (
    acc: StaffAccount,
    patch: Partial<Pick<StaffAccount, 'role' | 'status'>>,
  ) => {
    if (!isSuperAdmin || !acc.uid) return;
    if (acc.email.toLowerCase() === ROOT_ADMIN_EMAIL && patch.status === 'locked') {
      setErrorMsg('Không thể khóa tài khoản Quản trị viên gốc.');
      return;
    }
    setErrorMsg('');
    try {
      await saveDocumentWithId('staff_accounts', acc.uid, patch, false);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Cập nhật tài khoản thành viên',
        entityType: 'staff_accounts',
        entityId: acc.uid,
        result: 'success',
        summary: `Cập nhật tài khoản ${acc.displayName} (${acc.email}).`,
      });
      setStatusMsg(`Đã cập nhật tài khoản "${acc.displayName}".`);
      await loadUsers();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể cập nhật tài khoản.'));
    }
  };

  const handleDeleteAccount = async (acc: StaffAccount) => {
    if (!isSuperAdmin || !acc.uid) return;
    if (acc.uid === currentUser.uid || acc.email.toLowerCase() === ROOT_ADMIN_EMAIL) {
      setErrorMsg('Không thể xóa tài khoản đang đăng nhập hoặc tài khoản quản trị gốc.');
      return;
    }
    try {
      await deleteDocumentById('staff_accounts', acc.uid);
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Xóa tài khoản nội bộ',
        entityType: 'staff_accounts',
        entityId: acc.uid,
        result: 'success',
        summary: `Đã xóa tài khoản ${acc.displayName} (${acc.email}).`,
      });
      setStatusMsg(`Đã xóa tài khoản "${acc.displayName}".`);
      await loadUsers();
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể xóa tài khoản.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">Quản lý Người dùng nội bộ</h2>
          <p className="text-sm text-[#493326]/80">
            Cấp quyền trước theo địa chỉ email Google, điều chỉnh vai trò, khóa hoặc mở khóa tài khoản thành viên.
          </p>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setShowInviteForm((s) => !s)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#7D1F25] hover:bg-[#632027] text-[#FBF8F0] text-xs font-semibold shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Cấp quyền thành viên mới</span>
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

      {showInviteForm && isSuperAdmin && (
        <form onSubmit={handleCreateInvite} className="bg-[#FFFFFF] border border-[#D7B875] rounded-lg p-5 space-y-4">
          <h3 className="font-serif-heritage text-lg font-bold text-[#332A23]">
            Cấp quyền đăng nhập cho thành viên Ban Quản lý / Cộng tác viên
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Email tài khoản Google *</label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="thanhvien@gmail.com"
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Họ và tên hiển thị *</label>
              <input
                type="text"
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Ông / Bà Nguyễn Văn A"
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Vai trò phân quyền *</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
              >
                {(Object.keys(ROLE_LABELS) as StaffRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#493326] mb-1">Ghi chú nhiệm vụ</label>
              <input
                type="text"
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                placeholder="Phụ trách tư liệu ảnh lễ hội"
                className="w-full px-3 py-2 rounded border border-[#D7B875] bg-[#FBF8F0]"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu phân quyền'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowInviteForm(false)}
              className="px-4 py-2 rounded border border-[#D7B875] text-xs"
            >
              Đóng
            </button>
          </div>
        </form>
      )}

      {/* Active Accounts */}
      <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-[#F5EBD6]/70 border-b border-[#D7B875]/40">
          <h3 className="font-semibold text-sm text-[#332A23]">
            Danh sách tài khoản đã kích hoạt ({accounts.length})
          </h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-[#493326]">Đang tải danh sách tài khoản...</div>
        ) : accounts.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#493326]/80">Chưa có tài khoản nào.</div>
        ) : (
          <div className="divide-y divide-[#D7B875]/35">
            {accounts.map((acc) => {
              const isSelfOrRoot = acc.uid === currentUser.uid || acc.email.toLowerCase() === ROOT_ADMIN_EMAIL;
              return (
                <div key={acc.uid} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#7D1F25] font-medium flex flex-wrap items-center gap-2">
                      <span>{ROLE_LABELS[acc.role]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{acc.status === 'active' ? 'Đang hoạt động' : 'Đã tạm khóa'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Đăng nhập gần nhất: {formatTimestampVi(acc.lastLoginAt)}</span>
                    </div>
                    <h4 className="font-semibold text-base text-[#332A23]">
                      {acc.displayName} <span className="text-xs font-normal text-[#493326]/75">({acc.email})</span>
                    </h4>
                  </div>

                  {isSuperAdmin && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={acc.role}
                        disabled={isSelfOrRoot}
                        onChange={(e) => handleUpdateAccount(acc, { role: e.target.value as StaffRole })}
                        className="px-2.5 py-1.5 rounded border border-[#D7B875] bg-[#FBF8F0] text-xs disabled:opacity-60"
                      >
                        {(Object.keys(ROLE_LABELS) as StaffRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isSelfOrRoot}
                        onClick={() =>
                          handleUpdateAccount(acc, { status: acc.status === 'active' ? 'locked' : 'active' })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#A77B38] text-xs disabled:opacity-50"
                      >
                        {acc.status === 'active' ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>{acc.status === 'active' ? 'Khóa' : 'Mở khóa'}</span>
                      </button>

                      {!isSelfOrRoot && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAccount(acc)}
                          className="p-1.5 rounded border border-[#7D1F25]/40 text-[#7D1F25]"
                          aria-label="Xóa tài khoản"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pre-authorized Invites */}
      {isSuperAdmin && (
        <div className="bg-[#FFFFFF] border border-[#D7B875]/55 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#F5EBD6]/70 border-b border-[#D7B875]/40">
            <h3 className="font-semibold text-sm text-[#332A23]">
              Danh sách email đã cấp quyền chờ đăng nhập ({invites.length})
            </h3>
          </div>
          {invites.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#493326]/75">
              Chưa có email nào trong danh sách mời.
            </div>
          ) : (
            <div className="divide-y divide-[#D7B875]/35">
              {invites.map((inv) => (
                <div key={inv.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#7D1F25] font-medium">
                      {ROLE_LABELS[inv.role]} · {inv.status === 'active' ? 'Cho phép kích hoạt' : 'Tạm khóa lời mời'}
                    </p>
                    <p className="text-sm font-semibold text-[#332A23]">
                      {inv.displayName} ({inv.email})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteInvite(inv)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#7D1F25]/40 text-xs text-[#7D1F25]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Thu hồi</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteAccount)}
        title="Xác nhận xóa tài khoản nội bộ"
        message={`Bạn chắc chắn muốn thu hồi và xóa tài khoản "${confirmDeleteAccount?.displayName || ''}"?`}
        confirmLabel="Xóa tài khoản"
        onCancel={() => setConfirmDeleteAccount(null)}
        onConfirm={() => {
          const target = confirmDeleteAccount;
          setConfirmDeleteAccount(null);
          if (target) handleDeleteAccount(target);
        }}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteInvite)}
        title="Thu hồi lời mời cấp quyền"
        message={`Thu hồi quyền kích hoạt đối với email "${confirmDeleteInvite?.email || ''}"?`}
        confirmLabel="Thu hồi"
        onCancel={() => setConfirmDeleteInvite(null)}
        onConfirm={async () => {
          const target = confirmDeleteInvite;
          setConfirmDeleteInvite(null);
          if (target?.id) {
            await deleteDocumentById('staff_invites', target.id);
            setStatusMsg(`Đã thu hồi lời mời đối với ${target.email}.`);
            loadUsers();
          }
        }}
      />
    </div>
  );
}

export function RolesManager({ currentUser }: { currentUser: StaffAccount }) {
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const isSuperAdmin = currentUser.role === 'super_admin';

  const loadRoles = async () => {
    setLoading(true);
    try {
      const list = await fetchAllStaffCollection<RoleDefinition>('roles', 20);
      if (list.length === 0) {
        setRoles(DEFAULT_ROLES);
      } else {
        const order: StaffRole[] = ['super_admin', 'management_board', 'editor', 'archivist', 'contributor'];
        list.sort((a, b) => order.indexOf(a.roleKey) - order.indexOf(b.roleKey));
        setRoles(list);
      }
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể tải danh sách phân quyền.'));
      setRoles(DEFAULT_ROLES);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const toggleField = (roleKey: StaffRole, field: keyof Omit<RoleDefinition, 'id' | 'roleKey' | 'label' | 'description' | 'updatedAt'>) => {
    if (!isSuperAdmin || roleKey === 'super_admin') return;
    setRoles((prev) =>
      prev.map((r) => (r.roleKey === roleKey ? { ...r, [field]: !r[field] } : r)),
    );
  };

  const handleSaveRole = async (roleDef: RoleDefinition) => {
    if (!isSuperAdmin) return;
    setSavingKey(roleDef.roleKey);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await saveDocumentWithId(
        'roles',
        roleDef.roleKey,
        {
          roleKey: roleDef.roleKey,
          label: roleDef.label,
          description: roleDef.description || '',
          canPublish: roleDef.canPublish,
          canApprove: roleDef.canApprove,
          canManageMedia: roleDef.canManageMedia,
          canManageHeritage: roleDef.canManageHeritage,
          canManageUsers: roleDef.canManageUsers,
          canBackup: roleDef.canBackup,
        },
        false,
      ).catch(async () => {
        await saveDocumentWithId(
          'roles',
          roleDef.roleKey,
          {
            roleKey: roleDef.roleKey,
            label: roleDef.label,
            description: roleDef.description || '',
            canPublish: roleDef.canPublish,
            canApprove: roleDef.canApprove,
            canManageMedia: roleDef.canManageMedia,
            canManageHeritage: roleDef.canManageHeritage,
            canManageUsers: roleDef.canManageUsers,
            canBackup: roleDef.canBackup,
          },
          true,
        );
      });
      await logActivitySafe({
        actorUid: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: currentUser.role,
        action: 'Cập nhật ma trận phân quyền',
        entityType: 'roles',
        entityId: roleDef.roleKey,
        result: 'success',
        summary: `Cập nhật quyền cho vai trò ${roleDef.label}.`,
      });
      setStatusMsg(`Đã lưu cấu hình quyền cho nhóm "${roleDef.label}".`);
    } catch (err) {
      setErrorMsg(toVietnameseError(err, 'Không thể lưu cấu hình phân quyền.'));
    } finally {
      setSavingKey(null);
    }
  };

  const PERM_LABELS: Array<{ key: keyof RoleDefinition; label: string }> = [
    { key: 'canPublish', label: 'Xuất bản công khai' },
    { key: 'canApprove', label: 'Duyệt nội dung / đóng góp' },
    { key: 'canManageMedia', label: 'Quản lý kho ảnh, video, PDF' },
    { key: 'canManageHeritage', label: 'Quản lý lịch sử, thần tích, sắc phong' },
    { key: 'canManageUsers', label: 'Quản lý tài khoản & phân quyền' },
    { key: 'canBackup', label: 'Sao lưu & phục hồi' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-serif-heritage text-2xl font-bold text-[#332A23]">Phân quyền Hệ thống (RBAC)</h2>
        <p className="text-sm text-[#493326]/80">
          5 nhóm vai trò chuẩn được thực thi đồng thời ở giao diện và lớp quy tắc bảo mật cơ sở dữ liệu.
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

      {loading ? (
        <div className="p-8 text-center text-sm text-[#493326]">Đang tải cấu hình vai trò...</div>
      ) : (
        <div className="space-y-4">
          {roles.map((r) => (
            <div key={r.roleKey} className="bg-[#FFFFFF] border border-[#D7B875]/60 rounded-lg p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#D7B875]/35 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#7D1F25]" />
                    <h3 className="font-serif-heritage text-lg font-bold text-[#332A23]">{r.label}</h3>
                  </div>
                  <p className="text-xs text-[#493326]/80 mt-0.5">{r.description}</p>
                </div>

                {isSuperAdmin && r.roleKey !== 'super_admin' && (
                  <button
                    type="button"
                    disabled={savingKey === r.roleKey}
                    onClick={() => handleSaveRole(r)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#7D1F25] text-[#FBF8F0] text-xs font-semibold shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingKey === r.roleKey ? 'Đang lưu...' : 'Lưu quyền'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {PERM_LABELS.map((perm) => (
                  <label
                    key={String(perm.key)}
                    className="flex items-center gap-2 p-2.5 rounded bg-[#FBF8F0] border border-[#D7B875]/45"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(r[perm.key])}
                      disabled={!isSuperAdmin || r.roleKey === 'super_admin'}
                      onChange={() =>
                        toggleField(
                          r.roleKey,
                          perm.key as keyof Omit<RoleDefinition, 'id' | 'roleKey' | 'label' | 'description' | 'updatedAt'>,
                        )
                      }
                    />
                    <span className="text-[#332A23]">{perm.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
