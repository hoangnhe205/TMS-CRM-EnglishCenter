import React, { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  Lock,
  Unlock,
  Pencil,
  Loader2,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAdminUsers,
  createAdminUser,
  updateAdminUser,
  updateAdminUserStatus,
} from '../../services/api';
import { ALL_ROLES, ROLE_META, formatDateTime, formatVND } from '../../constants/roles';

const EMPTY_FORM = {
  Username: '',
  Password: '',
  FullName: '',
  Email: '',
  Phone: '',
  Role: 'SALES',
  Specialization: '',
  HourlyRate: '280000',
};

export default function UsersManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, locked: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [toast, setToast] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminUsers({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit: 15,
      });
      setUsers(res.data.items);
      setSummary(res.data.summary);
      setPagination(res.data.pagination);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh sách người dùng');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setForm({
      Username: u.Username,
      Password: '',
      FullName: u.FullName,
      Email: u.Email,
      Phone: u.Phone || '',
      Role: u.Role,
      Specialization: u.TeacherProfile?.Specialization || '',
      HourlyRate: u.TeacherProfile?.HourlyRate ? String(Number(u.TeacherProfile.HourlyRate)) : '280000',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editingUser) {
        const payload = {
          FullName: form.FullName.trim(),
          Email: form.Email.trim(),
          Phone: form.Phone.trim() || null,
          Role: form.Role,
        };
        if (form.Password.trim()) payload.Password = form.Password.trim();
        if (form.Role === 'TEACHER') {
          payload.Specialization = form.Specialization.trim() || 'Tiếng Anh tổng quát';
          payload.HourlyRate = Number(form.HourlyRate) || 0;
        }
        await updateAdminUser(editingUser.UserID, payload);
        showToast('success', `Đã cập nhật tài khoản "${editingUser.Username}" (đã ghi Audit Log)`);
      } else {
        const payload = {
          Username: form.Username.trim(),
          Password: form.Password,
          FullName: form.FullName.trim(),
          Email: form.Email.trim(),
          Phone: form.Phone.trim() || null,
          Role: form.Role,
        };
        if (form.Role === 'TEACHER') {
          payload.Specialization = form.Specialization.trim() || 'Tiếng Anh tổng quát';
          payload.HourlyRate = Number(form.HourlyRate) || 0;
        }
        await createAdminUser(payload);
        showToast('success', `Đã tạo tài khoản "${payload.Username}" (đã ghi Audit Log)`);
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      const details = err.response?.data?.details;
      const detailText = Array.isArray(details)
        ? details.map((d) => `${d.field}: ${d.message}`).join(' • ')
        : '';
      setFormError(
        detailText || err.response?.data?.message || 'Lưu thông tin người dùng thất bại'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u) => {
    const nextStatus = u.Status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    setBusyId(u.UserID);
    try {
      await updateAdminUserStatus(u.UserID, nextStatus);
      showToast(
        'success',
        nextStatus === 'LOCKED'
          ? `Đã khóa tài khoản "${u.Username}" (đã ghi Audit Log)`
          : `Đã mở khóa tài khoản "${u.Username}" (đã ghi Audit Log)`
      );
      await loadUsers();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể đổi trạng thái tài khoản');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppLayout
      title="Quản lý người dùng & Phân quyền"
      subtitle="UC 4.2.1 — Tạo tài khoản, phân vai trò (8 role) và khóa/mở khóa người dùng"
      actions={
        <>
          <button
            onClick={loadUsers}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            Thêm tài khoản
          </button>
        </>
      }
    >
      {toast && (
        <div
          className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Summary Pills */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Tổng tài khoản</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Đang hoạt động</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{summary.active}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Đang bị khóa</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{summary.locked}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo username, họ tên, email, SĐT..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Tất cả vai trò</option>
          {ALL_ROLES.map((r) => (
            <option key={r} value={r}>
              {r} — {ROLE_META[r].label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">ACTIVE (Hoạt động)</option>
          <option value="LOCKED">LOCKED (Đã khóa)</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Người dùng</th>
                <th className="px-4 py-3 font-semibold">Liên hệ</th>
                <th className="px-4 py-3 font-semibold">Vai trò</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold">Ngày tạo</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                    Đang tải danh sách người dùng...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Không tìm thấy tài khoản nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const meta = ROLE_META[u.Role] || {};
                  const isSelf = Number(u.UserID) === Number(currentUser?.UserID);
                  const isBusy = busyId === u.UserID;
                  return (
                    <tr key={u.UserID} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{u.FullName}</span>
                          {isSelf && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Bạn
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-slate-500">@{u.Username}</p>
                        {u.TeacherProfile && (
                          <p className="text-[11px] text-emerald-700 mt-0.5">
                            {u.TeacherProfile.Specialization} •{' '}
                            {formatVND(u.TeacherProfile.HourlyRate)}/giờ
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs text-slate-700">{u.Email}</p>
                        <p className="text-xs text-slate-500">{u.Phone || '—'}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${meta.badge}`}
                        >
                          {u.Role}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.Status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.Status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                          {u.Status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(u.CreatedAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-100"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Sửa
                          </button>
                          <button
                            onClick={() => handleToggleStatus(u)}
                            disabled={isBusy || (isSelf && u.Status === 'ACTIVE')}
                            title={
                              isSelf && u.Status === 'ACTIVE'
                                ? 'Không thể tự khóa chính mình'
                                : u.Status === 'ACTIVE'
                                ? 'Khóa tài khoản'
                                : 'Mở khóa tài khoản'
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                              u.Status === 'ACTIVE'
                                ? 'border-red-200 text-red-700 bg-red-50 hover:bg-red-100'
                                : 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : u.Status === 'ACTIVE' ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                            {u.Status === 'ACTIVE' ? 'Khóa' : 'Mở'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Tổng <strong>{pagination.total}</strong> tài khoản • Trang {pagination.page}/
            {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              Trước
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              Sau
            </button>
          </div>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingUser ? `Chỉnh sửa tài khoản @${editingUser.Username}` : 'Tạo tài khoản mới'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingUser)}
                    value={form.Username}
                    onChange={(e) => setForm({ ...form, Username: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vai trò (RBAC) *
                  </label>
                  <select
                    value={form.Role}
                    onChange={(e) => setForm({ ...form, Role: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r} — {ROLE_META[r].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Họ tên *</label>
                <input
                  type="text"
                  required
                  value={form.FullName}
                  onChange={(e) => setForm({ ...form, FullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.Email}
                    onChange={(e) => setForm({ ...form, Email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số điện thoại
                  </label>
                  <input
                    type="text"
                    value={form.Phone}
                    onChange={(e) => setForm({ ...form, Phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {editingUser ? 'Đặt lại mật khẩu (bỏ trống nếu giữ nguyên)' : 'Mật khẩu *'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  minLength={6}
                  value={form.Password}
                  onChange={(e) => setForm({ ...form, Password: e.target.value })}
                  placeholder={editingUser ? 'Tối thiểu 6 ký tự nếu đổi' : 'Tối thiểu 6 ký tự'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              {form.Role === 'TEACHER' && (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      Chuyên môn GV
                    </label>
                    <input
                      type="text"
                      value={form.Specialization}
                      onChange={(e) => setForm({ ...form, Specialization: e.target.value })}
                      placeholder="VD: IELTS Academic"
                      className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-emerald-900 mb-1">
                      Đơn giá giờ dạy (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.HourlyRate}
                      onChange={(e) => setForm({ ...form, HourlyRate: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingUser ? 'Lưu thay đổi' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
