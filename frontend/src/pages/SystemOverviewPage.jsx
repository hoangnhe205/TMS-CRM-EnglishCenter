import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Users,
  BookOpen,
  DoorOpen,
  UserPlus,
  GraduationCap,
  CalendarDays,
  Receipt,
  Layers,
  ShieldCheck,
  Terminal,
  Copy,
  Check,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { fetchSystemSummary } from '../services/api';

const ROLE_STYLES = {
  ADMIN: 'bg-slate-900 text-white',
  DIRECTOR: 'bg-indigo-100 text-indigo-800 border border-indigo-200',
  SALES: 'bg-amber-100 text-amber-800 border border-amber-200',
  ACADEMIC: 'bg-sky-100 text-sky-800 border border-sky-200',
  TEACHER: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  ACCOUNTANT: 'bg-purple-100 text-purple-800 border border-purple-200',
  STUDENT: 'bg-cyan-100 text-cyan-800 border border-cyan-200',
  PARENT: 'bg-rose-100 text-rose-800 border border-rose-200',
};

const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  DIRECTOR: 'Ban Giám đốc',
  SALES: 'Tư vấn viên',
  ACADEMIC: 'Giáo vụ',
  TEACHER: 'Giáo viên',
  ACCOUNTANT: 'Kế toán',
  STUDENT: 'Học viên',
  PARENT: 'Phụ huynh',
};

const INVOICE_COLORS = {
  PAID: '#10b981',
  PARTIAL: '#f59e0b',
  UNPAID: '#ef4444',
  REFUNDED: '#64748b',
  CANCELLED: '#94a3b8',
};

const LEAD_STATUS_LABELS = {
  NEW: 'Mới',
  CONTACTED: 'Đã liên hệ',
  QUALIFIED: 'Tiềm năng',
  CONVERTED: 'Đã chốt',
  LOST: 'Thất bại',
};

function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

function StatCard({ icon: Icon, label, value, subtext, colorClass }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
          {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
        </div>
        <div className={`p-2.5 rounded-lg ${colorClass}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function SystemOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedUser, setCopiedUser] = useState(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSystemSummary();
      setData(res.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Không thể kết nối đến Backend API (http://localhost:4000)'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleCopyUsername = (username) => {
    navigator.clipboard?.writeText(username);
    setCopiedUser(username);
    setTimeout(() => setCopiedUser(null), 1500);
  };

  const invoiceChartData = data
    ? ['PAID', 'PARTIAL', 'UNPAID'].map((status) => ({
        status,
        label:
          status === 'PAID'
            ? 'Đã đóng'
            : status === 'PARTIAL'
            ? 'Đóng 1 phần'
            : 'Chưa đóng',
        count: data.invoicesByStatus?.[status]?.count || 0,
        amount: data.invoicesByStatus?.[status]?.totalAmount || 0,
      }))
    : [];

  const leadChartData = data
    ? ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'].map((status) => ({
        status,
        label: LEAD_STATUS_LABELS[status],
        count: data.leadsByStatus?.[status] || 0,
      }))
    : [];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                TMS-CRM English Center
              </h1>
              <p className="text-xs text-slate-500">
                Giai đoạn 1 — Khởi tạo Full-stack, Schema 24 bảng & Dữ liệu mẫu
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {data?.database?.connected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                MySQL {data.database.version} • {data.database.actualTablesCount}/
                {data.database.expectedTablesCount} bảng • {data.database.latencyMs}ms
              </span>
            ) : !loading ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
                <AlertTriangle className="w-3.5 h-3.5" />
                Chưa kết nối DB / API
              </span>
            ) : null}

            <button
              onClick={loadSummary}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-2 flex-1">
                <h2 className="text-sm font-semibold text-red-900">
                  Không thể tải dữ liệu kiểm tra hệ thống
                </h2>
                <p className="text-sm text-red-700">{error}</p>
                <div className="bg-slate-900 text-slate-100 rounded-lg p-3.5 text-xs font-mono space-y-1">
                  <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Gợi ý khởi động nhanh:</span>
                  </div>
                  <p>1. docker compose up -d</p>
                  <p>2. cd backend && npm run db:migrate && npm run db:seed</p>
                  <p>3. npm run db:check</p>
                  <p>4. npm run dev</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && !data && (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <RefreshCw className="w-7 h-7 text-indigo-600 animate-spin mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-600">
              Đang kiểm tra kết nối Backend API và MySQL 8.0...
            </p>
          </div>
        )}

        {/* Loaded Dashboard */}
        {data && (
          <>
            {/* Connection Banner */}
            <section className="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-2xl p-5 text-white shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 bg-white/15 rounded-xl backdrop-blur">
                    <Database className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold">
                      Kết nối cơ sở dữ liệu thành công — {data.database.name}
                    </h2>
                    <p className="text-sm text-indigo-100 mt-0.5">
                      MySQL {data.database.version} (InnoDB, utf8mb4_unicode_ci) • Đã xác minh{' '}
                      <strong>
                        {data.database.actualTablesCount}/{data.database.expectedTablesCount} bảng
                      </strong>{' '}
                      (18 bảng lõi + 6 bảng phụ trợ) • Độ trễ {data.database.latencyMs}ms
                    </p>
                  </div>
                </div>
                <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-2.5 text-right shrink-0">
                  <p className="text-xs text-indigo-100">Tổng thực thu (SUCCESS)</p>
                  <p className="text-lg font-bold">
                    {formatVND(data.counts.paymentsSuccessTotal)}
                  </p>
                </div>
              </div>
            </section>

            {/* KPI Grid */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                icon={Users}
                label="Tài khoản / Vai trò"
                value={data.counts.users}
                subtext={`${data.counts.rolesCount}/8 vai trò RBAC • ${data.counts.teachers} GV`}
                colorClass="bg-indigo-50 text-indigo-600"
              />
              <StatCard
                icon={BookOpen}
                label="Khóa học"
                value={data.counts.courses}
                subtext={`${data.counts.classes} lớp học đang mở`}
                colorClass="bg-sky-50 text-sky-600"
              />
              <StatCard
                icon={DoorOpen}
                label="Phòng học"
                value={data.counts.rooms}
                subtext="3 phòng Offline + 1 Online"
                colorClass="bg-emerald-50 text-emerald-600"
              />
              <StatCard
                icon={UserPlus}
                label="Lead CRM"
                value={data.counts.leads}
                subtext="Đủ 5 trạng thái phễu"
                colorClass="bg-amber-50 text-amber-600"
              />
              <StatCard
                icon={GraduationCap}
                label="Học viên"
                value={data.counts.students}
                subtext={`${data.counts.enrollments} lượt ghi danh`}
                colorClass="bg-cyan-50 text-cyan-600"
              />
              <StatCard
                icon={Layers}
                label="Lớp học"
                value={data.counts.classes}
                subtext="IELTS, TOEIC & Giao tiếp"
                colorClass="bg-violet-50 text-violet-600"
              />
              <StatCard
                icon={CalendarDays}
                label="Lịch học tuần này"
                value={data.counts.currentWeekSchedules}
                subtext={`Tổng ${data.counts.schedulesTotal} buổi (gồm lịch sử)`}
                colorClass="bg-rose-50 text-rose-600"
              />
              <StatCard
                icon={Receipt}
                label="Hóa đơn"
                value={data.counts.invoicesTotal}
                subtext={`${data.counts.paymentsSuccessCount} giao dịch thành công`}
                colorClass="bg-purple-50 text-purple-600"
              />
            </section>

            {/* Charts */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-1">
                  Phân bổ Hóa đơn theo trạng thái
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Dữ liệu mẫu gồm hóa đơn đã đóng, đóng một phần và chưa đóng
                </p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={invoiceChartData}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={88}
                        paddingAngle={4}
                        label={({ label, count }) => `${label}: ${count}`}
                      >
                        {invoiceChartData.map((entry) => (
                          <Cell key={entry.status} fill={INVOICE_COLORS[entry.status]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name, item) => [
                          `${value} hóa đơn (${formatVND(item.payload.amount)})`,
                          name,
                        ]}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-1">
                  Phễu Lead tuyển sinh (CRM)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Trạng thái 10 Lead mẫu phục vụ Kanban & báo cáo chuyển đổi
                </p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={leadChartData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(val) => [`${val} Lead`, 'Số lượng']} />
                      <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            {/* Demo Accounts Table */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      8 Tài khoản Demo cho 8 vai trò (RBAC)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Mật khẩu chung cho tất cả tài khoản:{' '}
                      <code className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-800 font-semibold">
                        123456
                      </code>
                    </p>
                  </div>
                </div>
                <span className="text-xs text-slate-500">
                  Sẵn sàng cho bước 2: Đăng nhập JWT & Quick Switch Role
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Vai trò</th>
                      <th className="px-5 py-3 font-semibold">Username</th>
                      <th className="px-5 py-3 font-semibold">Họ tên</th>
                      <th className="px-5 py-3 font-semibold">Email</th>
                      <th className="px-5 py-3 font-semibold">Mật khẩu</th>
                      <th className="px-5 py-3 font-semibold">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.demoAccounts.map((acc) => (
                      <tr key={acc.UserID} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              ROLE_STYLES[acc.Role] || 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {acc.Role}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">
                            {ROLE_LABELS[acc.Role]}
                          </span>
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <button
                            onClick={() => handleCopyUsername(acc.Username)}
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                            title="Sao chép username"
                          >
                            <span>{acc.Username}</span>
                            {copiedUser === acc.Username ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 opacity-60" />
                            )}
                          </button>
                        </td>
                        <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                          {acc.FullName}
                        </td>
                        <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{acc.Email}</td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs">
                            123456
                          </code>
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            {acc.Status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Auxiliary Tables Summary */}
            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { name: 'System_Settings', val: data.counts.systemSettings },
                { name: 'Audit_Logs', val: data.counts.auditLogs },
                { name: 'Student_Requests', val: data.counts.studentRequests },
                { name: 'Teacher_Leave_Req', val: data.counts.teacherLeaveRequests },
                { name: 'Refund_Requests', val: data.counts.refundRequests },
                { name: 'Notifications', val: data.counts.notifications },
              ].map((item) => (
                <div
                  key={item.name}
                  className="bg-white rounded-lg border border-slate-200 px-3.5 py-2.5 flex items-center justify-between"
                >
                  <span className="text-[11px] font-mono text-slate-600 truncate pr-2">
                    {item.name}
                  </span>
                  <span className="text-sm font-bold text-slate-900">{item.val}</span>
                </div>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
