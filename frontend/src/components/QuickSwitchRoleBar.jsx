import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Repeat2, X, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ALL_ROLES, ROLE_META, getHomeRouteForRole } from '../constants/roles';

export default function QuickSwitchRoleBar() {
  const { user, switchRoleDev } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(null);
  const [error, setError] = useState(null);

  // Strictly render ONLY in Vite development mode
  if (!import.meta.env.DEV) {
    return null;
  }

  const handleSwitch = async (role) => {
    const meta = ROLE_META[role];
    setError(null);
    setSwitchingRole(role);
    try {
      const nextUser = await switchRoleDev({ username: meta.username, role });
      setOpen(false);
      navigate(getHomeRouteForRole(nextUser.Role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Chuyển vai trò thất bại');
    } finally {
      setSwitchingRole(null);
    }
  };

  const hasMobileBottomNav = ['TEACHER', 'STUDENT', 'PARENT'].includes(user?.Role);

  return (
    <div
      className={`fixed ${
        hasMobileBottomNav ? 'bottom-20 lg:bottom-4' : 'bottom-4'
      } right-4 z-50 flex flex-col items-end gap-2`}
    >
      {open && (
        <div className="w-72 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <div>
                <p className="text-xs font-bold leading-tight">Quick Switch Role</p>
                <p className="text-[10px] text-slate-400">Chỉ bật ở môi trường DEV</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Đóng thanh chuyển vai trò"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="p-3 grid grid-cols-2 gap-2">
            {ALL_ROLES.map((role) => {
              const meta = ROLE_META[role];
              const isCurrent = user?.Role === role;
              const isSwitching = switchingRole === role;
              return (
                <button
                  key={role}
                  onClick={() => handleSwitch(role)}
                  disabled={Boolean(switchingRole)}
                  className={`flex flex-col items-start px-3 py-2 rounded-xl border text-left transition-all ${
                    isCurrent
                      ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  } disabled:opacity-60`}
                >
                  <div className="w-full flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${meta.badge}`}
                    >
                      {meta.shortLabel}
                    </span>
                    {isSwitching && <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />}
                    {isCurrent && !isSwitching && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-slate-700 mt-1 truncate w-full">
                    {meta.label}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">@{meta.username}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-lg border border-slate-700 transition-all"
      >
        <Repeat2 className="w-4 h-4 text-amber-400" />
        <span>Quick Switch Role</span>
        {user?.Role && (
          <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold">
            {user.Role}
          </span>
        )}
      </button>
    </div>
  );
}
