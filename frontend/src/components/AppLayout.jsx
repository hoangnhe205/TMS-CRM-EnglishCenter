import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Users,
  Settings,
  ScrollText,
  LayoutDashboard,
  Database,
  LogOut,
  Menu,
  X,
  Briefcase,
  Target,
  Award,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileCheck2,
  CalendarOff,
  Receipt,
  RotateCcw,
  Wallet,
  BadgeDollarSign,
  CreditCard,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../constants/roles';
import QuickSwitchRoleBar from './QuickSwitchRoleBar';
import NotificationBell from './NotificationBell';

const MOBILE_BOTTOM_ROLES = new Set(['TEACHER', 'STUDENT', 'PARENT']);

function getNavItemsForRole(role) {
  if (role === 'ADMIN') {
    return [
      { to: '/admin/users', label: 'Người dùng & Phân quyền', icon: Users },
      { to: '/admin/settings', label: 'Cấu hình hệ thống', icon: Settings },
      { to: '/admin/audit-logs', label: 'Nhật ký Audit Log', icon: ScrollText },
      { to: '/system', label: 'Kiểm tra DB & Seed', icon: Database },
    ];
  }
  if (role === 'DIRECTOR') {
    return [
      { to: '/director/dashboard', label: 'Dashboard tổng quan', icon: LayoutDashboard },
      { to: '/director/approvals', label: 'Duyệt Lương & Hoa hồng', icon: FileCheck2 },
      { to: '/system', label: 'Kiểm tra DB & Seed', icon: Database },
    ];
  }
  if (role === 'ACCOUNTANT') {
    return [
      { to: '/accountant/invoices', label: 'Thu phí & Công nợ', icon: Receipt },
      { to: '/accountant/refunds', label: 'Hoàn phí học viên', icon: RotateCcw },
      { to: '/accountant/payroll', label: 'Bảng lương giảng dạy', icon: Wallet },
      { to: '/accountant/commissions', label: 'Quyết toán hoa hồng', icon: BadgeDollarSign },
      { to: '/system', label: 'Kiểm tra DB & Seed', icon: Database },
    ];
  }
  if (role === 'SALES') {
    return [
      { to: '/sales/leads', label: 'Quản lý Lead (CRM)', icon: Target },
      { to: '/sales/kpi', label: 'KPI & Hoa hồng', icon: Award },
      { to: '/system', label: 'Kiểm tra DB & Seed', icon: Database },
    ];
  }
  if (role === 'ACADEMIC') {
    return [
      { to: '/academic/classes', label: 'Lớp học & Xếp lịch', icon: CalendarDays },
      { to: '/academic/catalog', label: 'Khóa học & Phòng học', icon: BookOpen },
      { to: '/academic/requests', label: 'Duyệt đơn từ', icon: FileCheck2 },
      { to: '/system', label: 'Kiểm tra DB & Seed', icon: Database },
    ];
  }
  if (role === 'TEACHER') {
    return [
      { to: '/teacher/schedule', label: 'Lịch dạy', shortLabel: 'Lịch dạy', icon: CalendarDays },
      { to: '/teacher/scores', label: 'Điểm & Nhận xét', shortLabel: 'Điểm số', icon: ClipboardCheck },
      { to: '/teacher/leave-requests', label: 'Báo bận / Dạy bù', shortLabel: 'Báo bận', icon: CalendarOff },
    ];
  }
  if (role === 'STUDENT' || role === 'PARENT') {
    return [
      { to: '/portal/schedule', label: 'Lịch học', shortLabel: 'Lịch học', icon: CalendarDays },
      { to: '/portal/academics', label: 'Điểm & Chuyên cần', shortLabel: 'Kết quả', icon: ClipboardCheck },
      { to: '/portal/tuition', label: 'Học phí online', shortLabel: 'Học phí', icon: CreditCard },
      { to: '/portal/requests', label: 'Đơn kiến nghị', shortLabel: 'Đơn từ', icon: Send },
    ];
  }
  return [
    { to: '/workspace', label: 'Không gian làm việc', icon: Briefcase },
    { to: '/system', label: 'Kiểm tra DB & Seed', icon: Database },
  ];
}

export default function AppLayout({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const roleMeta = ROLE_META[user?.Role] || {
    label: user?.Role || 'User',
    badge: 'bg-slate-800 text-white',
  };
  const navItems = getNavItemsForRole(user?.Role);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderNavLinks = (onClick) =>
    navItems.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onClick}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              isActive
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`
          }
        >
          <Icon className="w-4 h-4 shrink-0" />
          <span>{item.label}</span>
        </NavLink>
      );
    });

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 sticky top-0 h-screen shrink-0">
        <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">TMS-CRM English</p>
            <p className="text-[11px] text-slate-500 truncate">Apex English Center</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">{renderNavLinks()}</nav>

        <div className="p-3 border-t border-slate-100 space-y-2">
          <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900 truncate">{user?.FullName}</p>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${roleMeta.badge}`}>
                {user?.Role}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">{user?.Email}</p>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl z-10">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="text-sm font-bold text-slate-900">TMS-CRM English</span>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">{renderNavLinks(() => setSidebarOpen(false))}</nav>
            <div className="p-3 border-t border-slate-100">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-600 bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                Đăng xuất ({user?.Username})
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
          <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Mở menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {title}
                </h1>
                {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <NotificationBell />
              {actions}
            </div>
          </div>
        </header>

        <main
          className={`flex-1 px-4 sm:px-6 lg:px-8 py-5 ${
            MOBILE_BOTTOM_ROLES.has(user?.Role) ? 'pb-36 lg:pb-24' : 'pb-24'
          } max-w-[1400px] w-full mx-auto`}
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar for Mobile-first roles */}
      {MOBILE_BOTTOM_ROLES.has(user?.Role) && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex items-center justify-around px-2 py-1.5 shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                    isActive ? 'text-indigo-600 bg-indigo-50' : 'text-slate-500'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel || item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}

      <QuickSwitchRoleBar />
    </div>
  );
}
