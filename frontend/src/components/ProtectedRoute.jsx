import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_META, getHomeRouteForRole } from '../constants/roles';
import QuickSwitchRoleBar from './QuickSwitchRoleBar';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated, initializing } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 text-indigo-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">Đang xác thực phiên đăng nhập...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.Role)) {
    const meta = ROLE_META[user.Role] || {};
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm max-w-md w-full p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 mb-3">
            403 • Truy cập bị từ chối (RBAC)
          </span>
          <h1 className="text-xl font-bold text-slate-900">
            Bạn không có quyền xem trang này
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Trang này yêu cầu vai trò{' '}
            <span className="font-semibold text-slate-900">{allowedRoles.join(', ')}</span>. Tài
            khoản hiện tại của bạn là{' '}
            <span className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold ${meta.badge}`}>
              {user.Role}
            </span>
            .
          </p>
          <button
            onClick={() => navigate(getHomeRouteForRole(user.Role), { replace: true })}
            className="mt-6 inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Về trang chính của tôi
          </button>
        </div>
        <QuickSwitchRoleBar />
      </div>
    );
  }

  return children;
}
