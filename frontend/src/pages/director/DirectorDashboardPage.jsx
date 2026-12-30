import React, { useCallback, useEffect, useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  UserCheck,
  RefreshCw,
  Loader2,
  GraduationCap,
  Layers,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import AppLayout from '../../components/AppLayout';
import { fetchDirectorDashboard } from '../../services/api';
import { formatDate, formatVND } from '../../constants/roles';

const LEAD_LABELS = {
  NEW: 'Mới',
  CONTACTED: 'Đã liên hệ',
  QUALIFIED: 'Tiềm năng',
  CONVERTED: 'Đã chốt',
  LOST: 'Thất bại',
};

const ATTENDANCE_LABELS = {
  PRESENT: 'Có mặt',
  LATE: 'Đi trễ',
  EXCUSED: 'Có phép',
  ABSENT: 'Vắng KP',
};

const ATTENDANCE_COLORS = {
  PRESENT: '#10b981',
  LATE: '#f59e0b',
  EXCUSED: '#3b82f6',
  ABSENT: '#ef4444',
};

function KpiCard({ icon: Icon, label, value, subtext, colorClass }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
        </div>
        <div className={`p-3 rounded-xl shrink-0 ${colorClass}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function DirectorDashboardPage() {
  const [data, setData] = useState(null);
  const [months, setMonths] = useState(6);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDirectorDashboard({ months });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu Dashboard Ban Giám đốc');
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const funnelData = data
    ? data.leadFunnel.map((item) => ({
        ...item,
        label: LEAD_LABELS[item.status] || item.status,
      }))
    : [];

  const attendanceData = data
    ? data.attendanceBreakdown.map((item) => ({
        ...item,
        label: ATTENDANCE_LABELS[item.status] || item.status,
      }))
    : [];

  return (
    <AppLayout
      title="Dashboard điều hành — Ban Giám đốc"
      subtitle="UC 4.2.3 — Theo dõi doanh thu thực thu, tỷ lệ chuyển đổi Lead, công nợ quá hạn & chuyên cần"
      actions={
        <>
          <select
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <option value={3}>3 tháng gần nhất</option>
            <option value={6}>6 tháng gần nhất</option>
            <option value={12}>12 tháng gần nhất</option>
          </select>
          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-500">Đang tổng hợp số liệu báo cáo...</p>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Primary 4 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              icon={DollarSign}
              label="Doanh thu thực thu"
              value={formatVND(data.kpis.totalActualRevenue)}
              subtext={`Tháng ${data.kpis.currentMonthKey}: ${formatVND(data.kpis.currentMonthRevenue)}`}
              colorClass="bg-emerald-50 text-emerald-600"
            />
            <KpiCard
              icon={TrendingUp}
              label="Tỷ lệ chuyển đổi Lead"
              value={`${data.kpis.leadConversionRate}%`}
              subtext={`${data.kpis.convertedLeads} / ${data.kpis.totalLeads} Lead đã chốt`}
              colorClass="bg-indigo-50 text-indigo-600"
            />
            <KpiCard
              icon={AlertTriangle}
              label="Công nợ quá hạn"
              value={formatVND(data.kpis.overdueDebtAmount)}
              subtext={`${data.kpis.overdueInvoicesCount} hóa đơn quá hạn thanh toán`}
              colorClass="bg-red-50 text-red-600"
            />
            <KpiCard
              icon={UserCheck}
              label="Tỷ lệ chuyên cần"
              value={`${data.kpis.attendanceRate}%`}
              subtext={`Trên tổng ${data.kpis.totalAttendanceRecords} lượt điểm danh`}
              colorClass="bg-sky-50 text-sky-600"
            />
          </section>

          {/* Secondary Strip */}
          <section className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
              <GraduationCap className="w-5 h-5 text-cyan-600 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Học viên đang học</p>
                <p className="text-lg font-bold text-slate-900">{data.kpis.activeStudentsCount}</p>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
              <Layers className="w-5 h-5 text-violet-600 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Lớp đang mở</p>
                <p className="text-lg font-bold text-slate-900">{data.kpis.openClassesCount}</p>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3">
              <Users className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Lấp đầy TB</p>
                <p className="text-lg font-bold text-slate-900">
                  {data.kpis.averageOccupancyRate}%
                </p>
              </div>
            </div>
          </section>

          {/* Charts Row 1 */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Monthly Revenue */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Doanh thu thực thu theo tháng</h3>
              <p className="text-xs text-slate-500 mb-4">
                Tổng hợp từ các giao dịch thanh toán thành công (`Payments.Status = SUCCESS`)
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.monthlyRevenue}
                    margin={{ top: 10, right: 16, left: 6, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}M`}
                    />
                    <Tooltip
                      formatter={(val) => [formatVND(val), 'Thực thu']}
                      labelFormatter={(label) => `Tháng ${label}`}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#revGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Lead Conversion Funnel */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Phễu chuyển đổi Lead ({data.kpis.leadConversionRate}%)
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Phân bổ trạng thái khách hàng tiềm năng từ tiếp nhận đến chốt đăng ký
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={funnelData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(val, _n, item) => [
                        `${val} Lead (${item.payload.percentage}%)`,
                        'Số lượng',
                      ]}
                    />
                    <Bar dataKey="count" fill="#0ea5e9" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Charts Row 2 */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Attendance Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Tỷ lệ chuyên cần ({data.kpis.attendanceRate}%)
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Cơ cấu Có mặt / Đi trễ / Có phép / Vắng không phép trên các buổi đã điểm danh
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={attendanceData}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={92}
                      paddingAngle={3}
                      label={({ label, percentage }) =>
                        percentage > 0 ? `${label}: ${percentage}%` : ''
                      }
                    >
                      {attendanceData.map((entry) => (
                        <Cell key={entry.status} fill={ATTENDANCE_COLORS[entry.status]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name, item) => [
                        `${val} lượt (${item.payload.percentage}%)`,
                        name,
                      ]}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Class Occupancy */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Sĩ số & Tỷ lệ lấp đầy các lớp đang mở
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                So sánh số học viên ACTIVE so với sĩ số tối đa của từng lớp
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.classOccupancy}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="classCode" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="activeStudents"
                      name="Học viên ACTIVE"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="maxStudents"
                      name="Sĩ số tối đa"
                      fill="#cbd5e1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Overdue Debt Table */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Danh sách hóa đơn công nợ quá hạn
                </h3>
                <p className="text-xs text-slate-500">
                  Các hóa đơn `UNPAID` / `PARTIAL` đã quá ngày đến hạn (`DueDate`)
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                Tổng quá hạn: {formatVND(data.kpis.overdueDebtAmount)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Mã HĐ</th>
                    <th className="px-5 py-3 font-semibold">Học viên</th>
                    <th className="px-5 py-3 font-semibold">Khóa học</th>
                    <th className="px-5 py-3 font-semibold">Hạn đóng</th>
                    <th className="px-5 py-3 font-semibold">Quá hạn</th>
                    <th className="px-5 py-3 font-semibold text-right">Đã đóng</th>
                    <th className="px-5 py-3 font-semibold text-right">Còn nợ</th>
                    <th className="px-5 py-3 font-semibold">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.overdueInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-8 text-center text-slate-500">
                        Không có hóa đơn công nợ quá hạn 🎉
                      </td>
                    </tr>
                  ) : (
                    data.overdueInvoices.map((inv) => (
                      <tr key={inv.invoiceId} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">
                          #{inv.invoiceId}
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-900">{inv.studentName}</p>
                          <p className="text-xs text-slate-500">{inv.studentPhone || '—'}</p>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-700">{inv.courseName}</td>
                        <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(inv.dueDate)}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                            {inv.daysOverdue} ngày
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right text-xs text-slate-600 whitespace-nowrap">
                          {formatVND(inv.paidAmount)}
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-bold text-red-600 whitespace-nowrap">
                          {formatVND(inv.remainingAmount)}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              inv.status === 'PARTIAL'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </AppLayout>
  );
}
