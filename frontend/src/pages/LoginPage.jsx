import React, { useState } from 'react';
import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  User,
  Loader2,
  AlertCircle,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ALL_ROLES, ROLE_META, getHomeRouteForRole } from '../constants/roles';

export default function LoginPage() {
  const { isAuthenticated, user, login, switchRoleDev } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(null);
  const [error, setError] = useState(null);

  if (isAuthenticated && user) {
    return <Navigate to={getHomeRouteForRole(user.Role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedUser = await login(identifier.trim(), password);
      const fallback = getHomeRouteForRole(loggedUser.Role);
      const from = location.state?.from;
      navigate(from && from !== '/login' ? from : fallback, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (role) => {
    const meta = ROLE_META[role];
    setError(null);
    setSwitchingRole(role);
    try {
      const loggedUser = await switchRoleDev({ username: meta.username, role });
      navigate(getHomeRouteForRole(loggedUser.Role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Chuyển nhanh tài khoản demo thất bại');
    } finally {
      setSwitchingRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-5/12 bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-800 text-white p-8 sm:p-12 flex flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-indigo-200" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">TMS-CRM English Center</h1>
            <p className="text-xs text-indigo-200/80">Hệ thống Quản lý Đào tạo & Tuyển sinh</p>
          </div>
        </div>

        <div className="my-10 space-y-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-indigo-100">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            JWT Authentication • 8-Role RBAC
          </span>
          <h2 className="text-3xl font-bold leading-tight">
            Điều hành trung tâm tiếng Anh trên một nền tảng duy nhất.
          </h2>
          <p className="text-sm text-indigo-100/80 leading-relaxed max-w-md">
            Phân quyền chặt chẽ cho 8 vai trò từ Quản trị viên, Ban Giám đốc, Tư vấn, Giáo vụ,
            Giáo viên, Kế toán đến Học viên và Phụ huynh — kèm Audit Log tự động theo từng thao tác.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { num: '24', label: 'Bảng MySQL 8.0' },
            { num: '8', label: 'Vai trò RBAC' },
            { num: '25', label: 'Use Cases chuẩn' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white/10 border border-white/10 rounded-xl p-3 backdrop-blur-sm"
            >
              <p className="text-xl font-bold">{stat.num}</p>
              <p className="text-[11px] text-indigo-100/80">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Đăng nhập hệ thống</h2>
            <p className="text-sm text-slate-500 mt-1">
              Sử dụng tên đăng nhập (username) hoặc email được cấp.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tên đăng nhập hoặc Email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="vd: admin hoặc director@englishcenter.vn"
                  required
                  autoFocus
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mật khẩu</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu (demo: 123456)"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || Boolean(switchingRole)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Đăng nhập
            </button>
          </form>

          {/* Dev-only Quick Login */}
          {import.meta.env.DEV && (
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Quick Login Demo (chỉ bật ở DEV)
                </span>
                <span className="text-[11px] text-slate-400 font-mono">pass: 123456</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ALL_ROLES.map((role) => {
                  const meta = ROLE_META[role];
                  const isBusy = switchingRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleQuickLogin(role)}
                      disabled={submitting || Boolean(switchingRole)}
                      className="flex flex-col items-start p-2 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors disabled:opacity-60"
                    >
                      <div className="w-full flex items-center justify-between">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${meta.badge}`}
                        >
                          {meta.shortLabel}
                        </span>
                        {isBusy && <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />}
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono mt-1">
                        @{meta.username}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
