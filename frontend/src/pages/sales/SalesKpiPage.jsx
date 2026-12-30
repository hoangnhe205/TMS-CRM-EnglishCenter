import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Target,
  TrendingUp,
  DollarSign,
  Award,
  RefreshCw,
  Loader2,
  CalendarClock,
  ArrowRight,
  Receipt,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import AppLayout from '../../components/AppLayout';
import { fetchSalesKpi } from '../../services/api';
import { formatDateTime, formatVND } from '../../constants/roles';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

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

export default function SalesKpiPage() {
  const [month, setMonth] = useState(getCurrentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadKpi = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSalesKpi({ month });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải báo cáo KPI cá nhân');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadKpi();
  }, [loadKpi]);

  return (
    <AppLayout
      title="KPI & Hoa hồng cá nhân"
      subtitle="UC 4.2.9 — Theo dõi hiệu suất tuyển sinh, doanh thu thực thu & kỳ hoa hồng theo tháng"
      actions={
        <>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          />
          <button
            onClick={loadKpi}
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
          <p className="text-sm text-slate-500">Đang tổng hợp KPI & hoa hồng của bạn...</p>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              icon={Target}
              label={`Lead tháng ${data.periodMonth}`}
              value={data.kpis.leadsAssignedMonth}
              subtext={`Tổng lũy kế: ${data.kpis.totalLeadsAllTime} Lead • ${data.kpis.interactionsMonth} tương tác`}
              colorClass="bg-amber-50 text-amber-600"
            />
            <KpiCard
              icon={TrendingUp}
              label="Tỷ lệ chuyển đổi"
              value={`${data.kpis.conversionRateMonth}%`}
              subtext={`Lũy kế: ${data.kpis.totalConvertedAllTime}/${data.kpis.totalLeadsAllTime} (${data.kpis.overallConversionRate}%)`}
              colorClass="bg-sky-50 text-sky-600"
            />
            <KpiCard
              icon={DollarSign}
              label="Doanh thu thực thu"
              value={formatVND(data.kpis.qualifiedRevenueMonth)}
              subtext={`Chưa chốt HH: ${formatVND(data.kpis.unsettledRevenueMonth)}`}
              colorClass="bg-emerald-50 text-emerald-600"
            />
            <KpiCard
              icon={Award}
              label={data.kpis.isOfficialCommission ? 'Hoa hồng đã chốt' : 'Hoa hồng tạm tính'}
              value={formatVND(data.kpis.estimatedCommissionMonth)}
              subtext={`Tỷ lệ: ${data.commissionRate}%${
                data.currentMonthCommission ? ` • ${data.currentMonthCommission.Status}` : ' (chưa quyết toán)'
              }`}
              colorClass="bg-indigo-50 text-indigo-600"
            />
          </section>

          {/* Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Doanh thu thực thu & Hoa hồng (6 tháng)
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Doanh thu tính theo `Payments.Status = SUCCESS` thuộc hóa đơn do bạn phụ trách
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={data.monthlyTrend}
                    margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}M`}
                    />
                    <Tooltip formatter={(val, name) => [formatVND(val), name]} />
                    <Legend />
                    <Bar
                      dataKey="qualifiedRevenue"
                      name="Doanh thu thực thu"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="commissionAmount"
                      name="Hoa hồng"
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">
                Lead tiếp nhận vs Chốt đăng ký (6 tháng)
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                So sánh số lượng Lead phụ trách và số Lead đã chuyển đổi thành học viên
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.monthlyTrend}
                    margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="leadsCount"
                      name="Lead tiếp nhận"
                      fill="#f59e0b"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="convertedCount"
                      name="Lead đã chốt"
                      fill="#0ea5e9"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Upcoming Follow-ups & Commission History */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Follow-up reminders */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Lịch hẹn chăm sóc sắp tới ({data.upcomingFollowUps.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {data.upcomingFollowUps.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-400">
                    Chưa có lịch hẹn chăm sóc nào sắp tới.
                  </p>
                ) : (
                  data.upcomingFollowUps.map((f) => (
                    <Link
                      key={f.interactionId}
                      to={`/sales/leads/${f.leadId}`}
                      className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-slate-900 truncate">{f.leadName}</p>
                          {f.isOverdue && (
                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                              Quá hạn
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{f.content}</p>
                        <p
                          className={`text-[11px] font-medium mt-1 ${
                            f.isOverdue ? 'text-red-600' : 'text-indigo-600'
                          }`}
                        >
                          {formatDateTime(f.nextFollowUpAt)}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* Commission History */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">Lịch sử quyết toán hoa hồng</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Kỳ</th>
                      <th className="px-4 py-3 font-semibold text-right">Doanh thu</th>
                      <th className="px-4 py-3 font-semibold text-right">Tỷ lệ</th>
                      <th className="px-4 py-3 font-semibold text-right">Thưởng/ĐC</th>
                      <th className="px-4 py-3 font-semibold text-right">Thực lĩnh</th>
                      <th className="px-4 py-3 font-semibold">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.commissionHistory.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          Chưa có kỳ hoa hồng nào được chốt.
                        </td>
                      </tr>
                    ) : (
                      data.commissionHistory.map((c) => (
                        <tr key={c.CommissionID} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-bold text-slate-800">
                            {c.PeriodMonth}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {formatVND(c.QualifiedRevenue)}
                          </td>
                          <td className="px-4 py-3 text-right">{c.CommissionRate}%</td>
                          <td className="px-4 py-3 text-right text-emerald-700">
                            {formatVND(c.AdjustmentAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-indigo-700">
                            {formatVND(c.TotalAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                c.Status === 'PAID'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : c.Status === 'APPROVED'
                                  ? 'bg-indigo-100 text-indigo-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {c.Status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Current Month Invoices */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Hóa đơn phát sinh / thu tiền trong tháng {data.periodMonth} (
                {data.monthInvoices.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Mã HĐ</th>
                    <th className="px-5 py-3 font-semibold">Học viên</th>
                    <th className="px-5 py-3 font-semibold">Khóa học</th>
                    <th className="px-5 py-3 font-semibold text-right">Tổng tiền</th>
                    <th className="px-5 py-3 font-semibold text-right">Thực thu tháng này</th>
                    <th className="px-5 py-3 font-semibold">Trạng thái HĐ</th>
                    <th className="px-5 py-3 font-semibold">Hoa hồng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.monthInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                        Chưa có hóa đơn hoặc giao dịch thu phí nào trong tháng {data.periodMonth}.
                      </td>
                    </tr>
                  ) : (
                    data.monthInvoices.map((inv) => (
                      <tr key={inv.invoiceId} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-mono text-xs font-semibold">
                          #{inv.invoiceId}
                        </td>
                        <td className="px-5 py-3 font-medium text-slate-900">{inv.studentName}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{inv.courseName}</td>
                        <td className="px-5 py-3 text-right text-xs">
                          {formatVND(inv.totalAmount)}
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-bold text-emerald-700">
                          {formatVND(inv.paidInMonth)}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              inv.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-700'
                                : inv.status === 'PARTIAL'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs">
                          {inv.paidInMonth <= 0 ? (
                            <span className="text-slate-400">Chưa thu</span>
                          ) : inv.commissionSettled ? (
                            <span className="text-indigo-700 font-semibold">Đã chốt kỳ</span>
                          ) : (
                            <span className="text-amber-700 font-semibold">Chờ quyết toán</span>
                          )}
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
