import React, { useMemo, useState } from 'react';
import { Edit2, Eye, EyeOff, Lock, Power, Search, UserPlus, Users } from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import {
  Badge,
  Button,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormField,
  FormSheet,
  InlineAlert,
  Input,
  Select,
  Toast,
} from '../../components/UiPrimitives';
import { ROLE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type { BranchId, UserAccount, UserRole } from '../../types/domain';

export const AdminUsersTab: React.FC = () => {
  const {
    lang,
    users,
    branches,
    effectiveRole,
    policy,
    createUser,
    updateUser,
    toggleUserActive,
  } = useShopStore();
  const isEn = lang === 'en';

  const isSuperadmin = effectiveRole === 'superadmin';
  const canManageUsers =
    isSuperadmin ||
    ACTOR_SHELLS[effectiveRole].canManageUsers ||
    policy.shopMode === 'solo_counter';

  const assignableRoles = useMemo(
    () => (Object.keys(ROLE_LABELS) as UserRole[]).filter((r) => isSuperadmin || r !== 'superadmin'),
    [isSuperadmin]
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Add user modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('front_desk');
  const [newBranches, setNewBranches] = useState<BranchId[]>(['jkt-pusat']);
  const [newPassword, setNewPassword] = useState('budi123');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [createError, setCreateError] = useState('');

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('front_desk');
  const [editBranches, setEditBranches] = useState<BranchId[]>(['jkt-pusat']);
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editError, setEditError] = useState('');

  // Activate / Deactivate modal state
  const [toggleTarget, setToggleTarget] = useState<UserAccount | null>(null);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, searchTerm, roleFilter]);

  const activeCount = users.filter((u) => u.active).length;

  const toggleBranchSelection = (
    current: BranchId[],
    branchId: BranchId,
    setter: React.Dispatch<React.SetStateAction<BranchId[]>>
  ) => {
    if (current.includes(branchId)) {
      if (current.length === 1) return;
      setter(current.filter((id) => id !== branchId));
    } else {
      setter([...current, branchId]);
    }
  };

  const openCreateModal = () => {
    setNewUsername('');
    setNewDisplayName('');
    setNewEmail('');
    setNewRole('front_desk');
    setNewBranches(['jkt-pusat']);
    setNewPassword('budi123');
    setShowNewPassword(false);
    setCreateError('');
    setCreateOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createUser({
      username: newUsername,
      displayName: newDisplayName,
      email: newEmail,
      role: newRole,
      branchIds: newBranches,
      password: newPassword,
    });
    if (!res.ok) {
      setCreateError(res.error ?? 'Failed to create user.');
      return;
    }
    setCreateOpen(false);
    setToastMsg(
      isEn
        ? `Account @${newUsername.trim()} added.`
        : `Akun @${newUsername.trim()} ditambahkan.`
    );
  };

  const openEditModal = (user: UserAccount) => {
    setEditingUser(user);
    setEditDisplayName(user.displayName);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditBranches(user.branchIds.length > 0 ? user.branchIds : ['jkt-pusat']);
    setEditPassword('');
    setShowEditPassword(false);
    setEditError('');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const res = updateUser(editingUser.id, {
      displayName: editDisplayName.trim(),
      email: editEmail.trim(),
      role: editRole,
      branchIds: editBranches,
      newPassword: editPassword.trim() ? editPassword.trim() : undefined,
    });
    if (!res.ok) {
      setEditError(res.error ?? 'Failed to update user.');
      return;
    }
    setToastMsg(
      isEn
        ? `Updated account @${editingUser.username}.`
        : `Akun @${editingUser.username} diperbarui.`
    );
    setEditingUser(null);
  };

  return (
    <div data-testid="admin-users-panel">
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Users className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              {isEn ? 'Staff & Account Directory' : 'Direktori Staf & Akun'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn
                ? `${activeCount} active of ${users.length} total accounts. Only Superadmin can create or elevate Superadmin accounts.`
                : `${activeCount} aktif dari ${users.length} akun. Hanya Superadmin yang dapat membuat atau menaikkan peran Superadmin.`}
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            disabled={!canManageUsers}
            onClick={openCreateModal}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {isEn ? 'Add User' : 'Tambah Pengguna'}
          </Button>
        </div>

        {!isSuperadmin && (
          <div className="mb-4">
            <InlineAlert tone="warning">
              {canManageUsers
                ? isEn
                  ? 'Owner Scope: You can manage staff & customer accounts, while Superadmin creation stays restricted to Superadmin.'
                  : 'Cakupan Pemilik: Anda dapat mengelola akun staf & pelanggan, sedangkan pembuatan Superadmin dibatasi untuk Superadmin.'
                : isEn
                  ? 'Read-only view: Only Owner or Superadmin can add, edit, or deactivate accounts.'
                  : 'Tampilan baca-saja: Hanya Pemilik atau Superadmin yang dapat menambah, mengubah, atau menonaktifkan akun.'}
            </InlineAlert>
          </div>
        )}

        {/* Search & Filter */}
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="text"
              aria-label="Search Users"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                isEn ? 'Search name, username, or email...' : 'Cari nama, username, atau email...'
              }
              className="pl-8"
            />
          </div>
          <Select
            aria-label="Filter by Role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="sm:w-56"
          >
            <option value="all">{isEn ? 'All Roles' : 'Semua Peran'}</option>
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r][lang]}
              </option>
            ))}
          </Select>
        </div>

        {filteredUsers.length === 0 ? (
          <EmptyState
            icon={<Users className="h-8 w-8" />}
            title={isEn ? 'No matching users' : 'Tidak ada pengguna cocok'}
            description={
              isEn
                ? 'Clear your search filter or add a new staff account.'
                : 'Hapus filter pencarian atau tambahkan akun staf baru.'
            }
          />
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {/* Desktop column header */}
            <div className="hidden bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-500 md:grid md:grid-cols-12 md:gap-3">
              <div className="col-span-4">{isEn ? 'User' : 'Pengguna'}</div>
              <div className="col-span-2">{isEn ? 'Role' : 'Peran'}</div>
              <div className="col-span-2">{isEn ? 'Branches' : 'Cabang'}</div>
              <div className="col-span-2">{isEn ? 'Status' : 'Status'}</div>
              <div className="col-span-2 text-right">{isEn ? 'Actions' : 'Aksi'}</div>
            </div>

            {filteredUsers.map((u) => {
              const isRootSuper = u.id === 'USR-SUPER';
              const protectedFromNonSuper = !isSuperadmin && u.role === 'superadmin';
              const canEditThisUser = canManageUsers && !protectedFromNonSuper;
              const canToggleThisUser = canManageUsers && !isRootSuper && !protectedFromNonSuper;

              return (
                <div
                  key={u.id}
                  data-testid={`user-row-${u.username}`}
                  className="flex flex-col gap-3 p-3.5 text-xs md:grid md:grid-cols-12 md:items-center md:gap-3"
                >
                  <div className="min-w-0 md:col-span-4">
                    <div className="truncate font-semibold text-slate-900">{u.displayName}</div>
                    <div className="truncate font-mono text-[11px] text-slate-500" translate="no">
                      @{u.username} · {u.email || '—'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                    <Badge
                      variant={
                        u.role === 'superadmin' ? 'purple' : u.role === 'owner' ? 'indigo' : 'neutral'
                      }
                    >
                      {ROLE_LABELS[u.role][lang]}
                    </Badge>
                    <span className="md:hidden">
                      <Badge variant={u.active ? 'green' : 'red'}>
                        {u.active ? (isEn ? 'Active' : 'Aktif') : isEn ? 'Inactive' : 'Nonaktif'}
                      </Badge>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1 md:col-span-2">
                    {u.branchIds.map((bId) => (
                      <span
                        key={bId}
                        className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                        translate="no"
                      >
                        {bId}
                      </span>
                    ))}
                  </div>

                  <div className="hidden md:col-span-2 md:block">
                    <Badge variant={u.active ? 'green' : 'red'}>
                      {u.active ? (isEn ? 'Active' : 'Aktif') : isEn ? 'Inactive' : 'Nonaktif'}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 md:col-span-2 md:justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!canEditThisUser}
                      onClick={() => openEditModal(u)}
                    >
                      <Edit2 className="h-3 w-3" aria-hidden="true" />
                      {isEn ? 'Edit' : 'Ubah'}
                    </Button>
                    {isRootSuper ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-500">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        {isEn ? 'Protected' : 'Dilindungi'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canToggleThisUser}
                        onClick={() => setToggleTarget(u)}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                          u.active
                            ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        <Power className="h-3 w-3" aria-hidden="true" />
                        {u.active
                          ? isEn
                            ? 'Deactivate'
                            : 'Nonaktifkan'
                          : isEn
                            ? 'Activate'
                            : 'Aktifkan'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add User FormSheet */}
        <FormSheet
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title={isEn ? 'Add New User' : 'Tambah Pengguna Baru'}
          subtitle={
            isEn
              ? 'Creates a new staff or customer account and logs the event to the audit chain.'
              : 'Membuat akun staf atau pelanggan baru dan mencatatnya ke log audit.'
          }
          onSubmit={handleCreateSubmit}
          submitLabel={isEn ? 'Create User' : 'Buat Pengguna'}
        >
          {createError && <InlineAlert tone="danger">{createError}</InlineAlert>}

          <FormField id="create-user-username" label={isEn ? 'Username' : 'Nama Pengguna'}>
            <Input
              id="create-user-username"
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="e.g. tech_dewi"
            />
          </FormField>

          <FormField id="create-user-displayName" label={isEn ? 'Display Name' : 'Nama Tampilan'}>
            <Input
              id="create-user-displayName"
              type="text"
              required
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="e.g. Dewi (Tech L2)"
            />
          </FormField>

          <FormField id="create-user-email" label="Email" optional>
            <Input
              id="create-user-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="dewi@budirepair.id"
            />
          </FormField>

          <FormField id="create-user-role" label={isEn ? 'Role' : 'Peran'}>
            <Select
              id="create-user-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r][lang]}
                </option>
              ))}
            </Select>
          </FormField>

          <div>
            <span className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Branch Scope (at least 1 required)' : 'Cakupan Cabang (minimal 1 wajib)'}
            </span>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => {
                const checked = newBranches.includes(b.id);
                const onlyOneLeft = checked && newBranches.length === 1;
                return (
                  <label
                    key={b.id}
                    title={
                      onlyOneLeft
                        ? isEn
                          ? 'At least one branch must stay assigned'
                          : 'Minimal satu cabang harus tetap dipilih'
                        : undefined
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs ${
                      onlyOneLeft
                        ? 'cursor-not-allowed border-indigo-200 bg-indigo-50/70 text-slate-700'
                        : 'cursor-pointer border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={onlyOneLeft}
                      onChange={() => toggleBranchSelection(newBranches, b.id, setNewBranches)}
                    />
                    {b.name}
                  </label>
                );
              })}
            </div>
          </div>

          <FormField id="create-user-password" label={isEn ? 'Initial Password' : 'Kata Sandi Awal'}>
            <div className="relative">
              <Input
                id="create-user-password"
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="pr-10"
              />
              <button
                type="button"
                aria-label={
                  showNewPassword
                    ? isEn
                      ? 'Hide initial password'
                      : 'Sembunyikan kata sandi'
                    : isEn
                      ? 'Show initial password'
                      : 'Tampilkan kata sandi'
                }
                onClick={() => setShowNewPassword((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </FormField>
        </FormSheet>

        {/* Edit User FormSheet */}
        <FormSheet
          open={Boolean(editingUser)}
          onClose={() => setEditingUser(null)}
          title={
            editingUser ? `${isEn ? 'Edit User' : 'Ubah Pengguna'}: @${editingUser.username}` : ''
          }
          onSubmit={handleEditSubmit}
          submitLabel={isEn ? 'Save Changes' : 'Simpan Perubahan'}
        >
          {editError && <InlineAlert tone="danger">{editError}</InlineAlert>}

          <FormField id="edit-user-displayName" label={isEn ? 'Display Name' : 'Nama Tampilan'}>
            <Input
              id="edit-user-displayName"
              type="text"
              required
              value={editDisplayName}
              onChange={(e) => setEditDisplayName(e.target.value)}
            />
          </FormField>

          <FormField id="edit-user-email" label="Email" optional>
            <Input
              id="edit-user-email"
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
            />
          </FormField>

          <FormField id="edit-user-role" label={isEn ? 'Role' : 'Peran'}>
            <Select
              id="edit-user-role"
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as UserRole)}
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r][lang]}
                </option>
              ))}
            </Select>
          </FormField>

          <div>
            <span className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Branch Scope (at least 1 required)' : 'Cakupan Cabang (minimal 1 wajib)'}
            </span>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => {
                const checked = editBranches.includes(b.id);
                const onlyOneLeft = checked && editBranches.length === 1;
                return (
                  <label
                    key={b.id}
                    title={
                      onlyOneLeft
                        ? isEn
                          ? 'At least one branch must stay assigned'
                          : 'Minimal satu cabang harus tetap dipilih'
                        : undefined
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs ${
                      onlyOneLeft
                        ? 'cursor-not-allowed border-indigo-200 bg-indigo-50/70 text-slate-700'
                        : 'cursor-pointer border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={onlyOneLeft}
                      onChange={() => toggleBranchSelection(editBranches, b.id, setEditBranches)}
                    />
                    {b.name}
                  </label>
                );
              })}
            </div>
          </div>

          <FormField id="edit-user-password" label={isEn ? 'New Password' : 'Kata Sandi Baru'} optional>
            <div className="relative">
              <Input
                id="edit-user-password"
                type={showEditPassword ? 'text' : 'password'}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder={isEn ? 'Leave blank to keep existing' : 'Kosongkan jika tetap'}
                className="pr-10"
              />
              <button
                type="button"
                aria-label={
                  showEditPassword
                    ? isEn
                      ? 'Hide new password'
                      : 'Sembunyikan kata sandi baru'
                    : isEn
                      ? 'Show new password'
                      : 'Tampilkan kata sandi baru'
                }
                onClick={() => setShowEditPassword((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showEditPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </FormField>
        </FormSheet>

        {/* Activate / Deactivate ConfirmActionModal */}
        <ConfirmActionModal
          open={Boolean(toggleTarget)}
          onClose={() => setToggleTarget(null)}
          title={
            toggleTarget?.active
              ? isEn
                ? 'Deactivate User Account'
                : 'Nonaktifkan Akun Pengguna'
              : isEn
                ? 'Activate User Account'
                : 'Aktifkan Akun Pengguna'
          }
          description={
            toggleTarget
              ? toggleTarget.active
                ? isEn
                  ? `Deactivate ${toggleTarget.displayName} (@${toggleTarget.username})? They will no longer be able to sign in.`
                  : `Nonaktifkan ${toggleTarget.displayName} (@${toggleTarget.username})? Akun tidak akan dapat masuk.`
                : isEn
                  ? `Re-activate ${toggleTarget.displayName} (@${toggleTarget.username})?`
                  : `Aktifkan kembali ${toggleTarget.displayName} (@${toggleTarget.username})?`
              : ''
          }
          confirmLabel={
            toggleTarget?.active
              ? isEn
                ? 'Confirm Deactivate'
                : 'Konfirmasi Nonaktifkan'
              : isEn
                ? 'Confirm Activate'
                : 'Konfirmasi Aktifkan'
          }
          requireReason={false}
          onConfirm={() => {
            if (toggleTarget) {
              const wasActive = toggleTarget.active;
              toggleUserActive(toggleTarget.id);
              setToastMsg(
                isEn
                  ? `@${toggleTarget.username} ${wasActive ? 'deactivated' : 'activated'}.`
                  : `@${toggleTarget.username} ${wasActive ? 'dinonaktifkan' : 'diaktifkan'}.`
              );
            }
          }}
        />
      </Card>

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </div>
  );
};
