import React, { useMemo, useState } from 'react';
import { Edit2, Lock, Power, Search, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import {
  Badge,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormSheet,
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

  // Insert modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('front_desk');
  const [newBranches, setNewBranches] = useState<BranchId[]>(['jkt-pusat']);
  const [newPassword, setNewPassword] = useState('budi123');
  const [createError, setCreateError] = useState('');

  // Edit modal state
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('front_desk');
  const [editBranches, setEditBranches] = useState<BranchId[]>(['jkt-pusat']);
  const [editPassword, setEditPassword] = useState('');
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
  };

  const openEditModal = (user: UserAccount) => {
    setEditingUser(user);
    setEditDisplayName(user.displayName);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditBranches(user.branchIds.length > 0 ? user.branchIds : ['jkt-pusat']);
    setEditPassword('');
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
    setEditingUser(null);
  };

  return (
    <div data-testid="admin-users-panel">
    <Card className="p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Users className="h-4 w-4 text-blue-600" />
            {isEn ? 'Users & Roles Directory' : 'Direktori Pengguna & Peran'}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {isEn
              ? `${activeCount} active of ${users.length} total accounts. Owner cannot create or elevate Superadmin accounts.`
              : `${activeCount} aktif dari ${users.length} akun. Pemilik tidak dapat membuat atau menaikkan peran ke Superadmin.`}
          </p>
        </div>

        <button
          type="button"
          disabled={!canManageUsers}
          onClick={openCreateModal}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <UserPlus className="h-4 w-4" />
          {isEn ? 'Insert User' : 'Tambah Pengguna'}
        </button>
      </div>

      {!isSuperadmin && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            {canManageUsers
              ? isEn
                ? 'Owner Scope: You can manage staff & customer accounts, but Superadmin creation/elevation is restricted to Superadmin.'
                : 'Cakupan Pemilik: Anda dapat mengelola staf & pelanggan, namun pembuatan/elevasi Superadmin khusus untuk Superadmin.'
              : isEn
                ? 'Read-only view: Only Owner or Superadmin can insert, edit, or deactivate user accounts.'
                : 'Tampilan baca-saja: Hanya Pemilik atau Superadmin yang dapat menambah, mengubah, atau menonaktifkan akun.'}
          </span>
        </div>
      )}

      {/* Search & Filter */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label="Search Users"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isEn ? 'Search name, username, or email...' : 'Cari nama, username, atau email...'}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by Role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700"
        >
          <option value="all">{isEn ? 'All Roles' : 'Semua Peran'}</option>
          {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r][lang]}
            </option>
          ))}
        </select>
      </div>

      {filteredUsers.length === 0 ? (
        <EmptyState
          title={isEn ? 'No matching users' : 'Tidak ada pengguna cocok'}
          description={
            isEn
              ? 'Try clearing your search filter or insert a new staff account.'
              : 'Coba hapus filter pencarian atau tambahkan akun baru.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2.5 font-semibold">{isEn ? 'User' : 'Pengguna'}</th>
                <th className="px-3 py-2.5 font-semibold">{isEn ? 'Role' : 'Peran'}</th>
                <th className="px-3 py-2.5 font-semibold">{isEn ? 'Branches' : 'Cabang'}</th>
                <th className="px-3 py-2.5 font-semibold">{isEn ? 'Status' : 'Status'}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{isEn ? 'Actions' : 'Aksi'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredUsers.map((u) => {
                const isRootSuper = u.id === 'USR-SUPER';
                const protectedFromNonSuper = !isSuperadmin && u.role === 'superadmin';
                const canEditThisUser = canManageUsers && !protectedFromNonSuper;
                const canToggleThisUser = canManageUsers && !isRootSuper && !protectedFromNonSuper;

                return (
                  <tr key={u.id} data-testid={`user-row-${u.username}`}>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{u.displayName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        @{u.username} · {u.email || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge variant={u.role === 'superadmin' ? 'purple' : u.role === 'owner' ? 'blue' : 'neutral'}>
                        {ROLE_LABELS[u.role][lang]}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {u.branchIds.map((bId) => (
                          <span
                            key={bId}
                            className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                          >
                            {bId}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge variant={u.active ? 'green' : 'red'}>
                        {u.active ? (isEn ? 'Active' : 'Aktif') : isEn ? 'Inactive' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={!canEditThisUser}
                          onClick={() => openEditModal(u)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Edit2 className="h-3 w-3" />
                          {isEn ? 'Edit' : 'Ubah'}
                        </button>
                        {isRootSuper ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-500">
                            <Lock className="h-3 w-3" />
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
                            <Power className="h-3 w-3" />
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Insert User FormSheet */}
      <FormSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={isEn ? 'Insert New User' : 'Tambah Pengguna Baru'}
        subtitle={
          isEn
            ? 'Creates a new staff or portal account and logs USER_CREATED to the hash chain.'
            : 'Membuat akun baru dan mencatat USER_CREATED ke rantai hash.'
        }
        onSubmit={handleCreateSubmit}
        submitLabel={isEn ? 'Create User' : 'Buat Pengguna'}
      >
        {createError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {createError}
          </div>
        )}
        <div>
          <label htmlFor="create-user-username" className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Username' : 'Nama Pengguna'}
          </label>
          <input
            id="create-user-username"
            type="text"
            required
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="e.g. tech_dewi"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="create-user-displayName" className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Display Name' : 'Nama Tampilan'}
          </label>
          <input
            id="create-user-displayName"
            type="text"
            required
            value={newDisplayName}
            onChange={(e) => setNewDisplayName(e.target.value)}
            placeholder="e.g. Dewi (Tech L2)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="create-user-email" className="mb-1 block text-xs font-medium text-slate-700">
            Email
          </label>
          <input
            id="create-user-email"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="dewi@budirepair.id"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="create-user-role" className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Role' : 'Peran'}
          </label>
          <select
            id="create-user-role"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as UserRole)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            {assignableRoles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r][lang]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Branch Scope' : 'Cakupan Cabang'}
          </span>
          <div className="flex flex-wrap gap-2">
            {branches.map((b) => (
              <label
                key={b.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={newBranches.includes(b.id)}
                  onChange={() => toggleBranchSelection(newBranches, b.id, setNewBranches)}
                />
                {b.name}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="create-user-password" className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Initial Password' : 'Kata Sandi Awal'}
          </label>
          <input
            id="create-user-password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </FormSheet>

      {/* Edit User FormSheet */}
      <FormSheet
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={
          editingUser
            ? `${isEn ? 'Edit User' : 'Ubah Pengguna'}: @${editingUser.username}`
            : ''
        }
        onSubmit={handleEditSubmit}
        submitLabel={isEn ? 'Save Changes' : 'Simpan Perubahan'}
      >
        {editError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {editError}
          </div>
        )}
        <div>
          <label htmlFor="edit-user-displayName" className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Display Name' : 'Nama Tampilan'}
          </label>
          <input
            id="edit-user-displayName"
            type="text"
            required
            value={editDisplayName}
            onChange={(e) => setEditDisplayName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="edit-user-email" className="mb-1 block text-xs font-medium text-slate-700">
            Email
          </label>
          <input
            id="edit-user-email"
            type="email"
            value={editEmail}
            onChange={(e) => setEditEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="edit-user-role" className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Role' : 'Peran'}
          </label>
          <select
            id="edit-user-role"
            value={editRole}
            onChange={(e) => setEditRole(e.target.value as UserRole)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            {assignableRoles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r][lang]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Branch Scope' : 'Cakupan Cabang'}
          </span>
          <div className="flex flex-wrap gap-2">
            {branches.map((b) => (
              <label
                key={b.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={editBranches.includes(b.id)}
                  onChange={() => toggleBranchSelection(editBranches, b.id, setEditBranches)}
                />
                {b.name}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="edit-user-password" className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'New Password (optional)' : 'Kata Sandi Baru (opsional)'}
          </label>
          <input
            id="edit-user-password"
            type="password"
            value={editPassword}
            onChange={(e) => setEditPassword(e.target.value)}
            placeholder={isEn ? 'Leave blank to keep existing' : 'Kosongkan jika tetap'}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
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
            toggleUserActive(toggleTarget.id);
          }
        }}
      />
    </Card>
    </div>
  );
};
