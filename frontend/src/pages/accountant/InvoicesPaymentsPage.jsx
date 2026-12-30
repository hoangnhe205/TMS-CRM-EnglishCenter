import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  DollarSign,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  CreditCard,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import { fetchAccountantInvoices, confirmInvoicePayment } from '../../services/api';
import { formatDate, formatVND } from '../../constants/roles';

const METHODS = ['CASH', 'BANK_TRANSFER', 'VIETQR', 'VNPAY', 'MOMO'];

export default function InvoicesPaymentsPage() {
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({ totalReceivable: 0, totalCollected: 0, totalDebt: 0, overdueCount: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [payModal, setPayModal] = useState(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('CASH');
  const [txCode, setTxCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAccountantInvoices({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        overdueOnly: overdueOnly ? 'true' : undefined,
      });
      setInvoices(res.data.items || []);
      setSummary(res.data.summary || { totalReceivable: 0, totalCollected: 0, totalDebt: 0, overdueCount: 0 });
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh sách hóa đơn');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, overdueOnly]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const openPayModal = (inv) => {
    setPayModal(inv);
    setAmount(String(inv.remainingAmount));
    setMethod('BANK_TRANSFER');
    setTxCode('');
    setFormError(null);
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await confirmInvoicePayment(payModal.InvoiceID, {
        Amount: Number(amount),
        Method: method,
        TransactionCode: txCode.trim() || null,
      });
      showToast(
        'success',
        `Đã thu ${formatVND(amount)} cho HĐ #${payModal.InvoiceID} → Trạng thái ${res.data.invoice.Status}`
      );
      setPayModal(null);
      await loadInvoices();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Xác nhận thu phí thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Quản lý Hóa đơn & Thu phí"
      subtitle="UC 4.2.18 — Xác nhận thu tiền mặt/chuyển khoản, gạch nợ tự động UNPAID → PARTIAL → PAID"
      actions={
        <button
          onClick={loadInvoices}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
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
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Tổng phải thu</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{formatVND(summary.totalReceivable)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Đã thu (SUCCESS)</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatVND(summary.totalCollected)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Còn nợ</p>
          <p className="text-xl font-bold text-amber-600 mt-1">{formatVND(summary.totalDebt)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Hóa đơn quá hạn</p>
          <p className="text-xl font-bold text-red-600 mt-1">{summary.overdueCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo học viên, SĐT, khóa học..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="UNPAID">UNPAID</option>
          <option value="PARTIAL">PARTIAL</option>
          <option value="PAID">PAID</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
            className="rounded"
          />
          Chỉ quá hạn
        </label>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">HĐ</th>
                <th className="px-4 py-3 font-semibold">Học viên & Khóa</th>
                <th className="px-4 py-3 font-semibold">Hạn đóng</th>
                <th className="px-4 py-3 font-semibold text-right">Tổng tiền</th>
                <th className="px-4 py-3 font-semibold text-right">Đã đóng</th>
                <th className="px-4 py-3 font-semibold text-right">Còn nợ</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.InvoiceID} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700">#{inv.InvoiceID}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{inv.Student.FullName}</p>
                    <p className="text-xs text-slate-500">{inv.Course.CourseName}</p>
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap">
                    <p className="text-slate-700">{formatDate(inv.DueDate)}</p>
                    {inv.daysOverdue > 0 && (
                      <span className="text-[10px] font-bold text-red-600">Quá hạn {inv.daysOverdue} ngày</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-medium">{formatVND(inv.TotalAmount)}</td>
                  <td className="px-4 py-3 text-right text-xs font-semibold text-emerald-700">{formatVND(inv.paidAmount)}</td>
                  <td className="px-4 py-3 text-right text-xs font-bold text-red-600">{formatVND(inv.remainingAmount)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      inv.Status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-700'
                        : inv.Status === 'PARTIAL'
                        ? 'bg-amber-100 text-amber-800'
                        : inv.Status === 'REFUNDED'
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {inv.Status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {['UNPAID', 'PARTIAL'].includes(inv.Status) && inv.remainingAmount > 0 && (
                      <button
                        onClick={() => openPayModal(inv)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold"
                      >
                        <DollarSign className="w-3.5 h-3.5" /> Thu phí
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-purple-600" />
                <h2 className="text-base font-bold text-slate-900">Xác nhận thu phí HĐ #{payModal.InvoiceID}</h2>
              </div>
              <button onClick={() => setPayModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleConfirmPayment} className="p-6 space-y-4">
              {formError && <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p>Học viên: <strong>{payModal.Student.FullName}</strong></p>
                <p>Còn nợ tối đa: <strong className="text-red-600">{formatVND(payModal.remainingAmount)}</strong></p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Số tiền thu (VNĐ) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={payModal.remainingAmount}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phương thức *</label>
                <select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm">
                  {METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mã giao dịch (tùy chọn)</label>
                <input value={txCode} onChange={(e) => setTxCode(e.target.value)} placeholder="Tự sinh nếu để trống" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPayModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Hủy</button>
                <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 text-white text-sm font-semibold disabled:opacity-60">
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Xác nhận gạch nợ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
