import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, CheckCircle2 } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../constants/roles';

export default function RoleWorkspacePage() {
  const { user } = useAuth();
  const meta = ROLE_META[user?.Role] || {
    label: user?.Role,
    badge: 'bg-slate-800 text-white',
    description: '',
    permissions: [],
  };

  return (
    <AppLayout
      title={`Không gian làm việc — ${meta.label}`}
      subtitle={`Đã đăng nhập JWT với vai trò ${user?.Role}`}
    >
      <div className="max-w-3xl space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${meta.badge}`}>
                {user?.Role}
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-2">{user?.FullName}</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                @{user?.Username} • {user?.Email}
              </p>
              <p className="text-sm text-slate-600 mt-3">{meta.description}</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="w-7 h-7" />
            </div>
          </div>

          {user?.ParentLinks && user.ParentLinks.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-bold uppercase text-slate-500 mb-2">
                Học viên liên kết (Student_Parents)
              </p>
              <div className="flex flex-wrap gap-2">
                {user.ParentLinks.map((link) => (
                  <span
                    key={link.StudentParentID}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
                  >
                    {link.Student.FullName} ({link.Relationship})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Phạm vi quyền hạn (RBAC) của vai trò {user?.Role}
          </h3>
          <ul className="space-y-2.5">
            {meta.permissions.map((perm) => (
              <li key={perm} className="flex items-start gap-2.5 text-sm text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{perm}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-900">Kiểm thử bảo vệ phân quyền RBAC</p>
              <p className="text-xs text-amber-800 mt-0.5">
                Thử truy cập trang ADMIN hoặc DIRECTOR để xác nhận hệ thống chặn quyền (403). Hoặc
                dùng thanh <strong>Quick Switch Role</strong> ở góc dưới phải màn hình.
              </p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Link
              to="/admin/users"
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Thử /admin/users
            </Link>
            <Link
              to="/director/dashboard"
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Thử /director/dashboard
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
