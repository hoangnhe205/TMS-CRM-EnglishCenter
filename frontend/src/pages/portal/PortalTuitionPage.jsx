import React, { useCallback, useEffect, useState } from 'react';
import {
  QrCode,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import ChildSelectorBanner from '../../components/portal/ChildSelectorBanner';
import { usePortalStudent } from '../../context/PortalStudentContext';
import {
  fetchPortalInvoices,
  initiatePortalPayment,
  sendPaymentWebhook,
} from '../../services/api';
import { formatDate, formatVND } from '../../constants/roles';

export default function PortalTuitionPage() {
  const { selectedStudentId, loadingChildren } = usePortalStudent();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [qrSession, setQrSession] = useState(null);
  const [method, setMethod] = useState('VIETQR');
  const [initiating, setInitiating] = useState(null);
  const [simulating, setSimulating] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const loadInvoices = useCallback(async () => {
    if (!selectedStudentId) return;
    setLoading(true);
    try {
      const res = await fetchPortalInvoices({ studentId: selectedStudentId });
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleOpenQR = async (inv, chosenMethod = method) => {
    setInitiating(inv.InvoiceID);
    try {
      const res = await initiatePortalPayment({
        studentId: Number(selectedStudentId),
        InvoiceID: Number(inv.InvoiceID),
        Amount: inv.remainingAmount,
        Method: chosenMethod,
      });
      setQrSession({ ...res.data, invoice: inv });
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tạo mã thanh toán');
    } finally {
      setInitiating(null);
    }
  };

  const handleSimulateWebhook = async (resultStatus) => {
    if (!qrSession) return;
    setSimulating(true);
    try {
      const res = await sendPaymentWebhook({
        ...qrSession.webhookPayload,
        Result: resultStatus,
      });
      setQrSession(null);
      showToast(
        resultStatus === 'SUCCESS' ? 'success' : 'error',
        res.message || (resultStatus === 'SUCCESS' ? 'Thanh toán thành công!' : 'Giao dịch thất bại!')
      );
      window.dispatchEvent(new CustomEvent('notifications:refresh'));
      await loadInvoices();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Gửi Webhook thất bại');
    } finally {
      setSimulating(false);
    }
  };

  return (
    <AppLayout
      title="Học phí & Thanh toán trực tuyến"
      subtitle="UC 4.2.24 — Tạo mã VietQR / VNPay giả lập & Webhook tự động gạch nợ tức thì"
    >
      <ChildSelectorBanner />

      {toast && (
        <div
          className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {loading || loadingChildren ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-cyan-600" />
        </div>
      ) : data ? (
        <div className="space-y-5">
          {/* Summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Đã thanh toán</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">{formatVND(data.summary.totalPaid)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Còn nợ học phí</p>
              <p className="text-xl font-bold text-red-600 mt-1">{formatVND(data.summary.totalDebt)}</p>
            </div>
          </div>

          {/* Method Picker */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-500">Cổng thanh toán:</span>
            {['VIETQR', 'VNPAY', 'MOMO'].map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  method === m ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Invoice Cards */}
          <div className="space-y-3">
            {data.items.map((inv) => (
              <div key={inv.InvoiceID} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-slate-500">HĐ #{inv.InvoiceID}</span>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{inv.CourseName}</h3>
                    <p className="text-xs text-slate-500">Hạn đóng: {formatDate(inv.DueDate)}</p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      inv.Status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-700'
                        : inv.Status === 'PARTIAL'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {inv.Status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-3 text-xs">
                  <div>
                    <p className="text-slate-400">Tổng HP</p>
                    <p className="font-bold text-slate-800">{formatVND(inv.TotalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Đã đóng</p>
                    <p className="font-bold text-emerald-700">{formatVND(inv.paidAmount)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Còn nợ</p>
                    <p className="font-bold text-red-600">{formatVND(inv.remainingAmount)}</p>
                  </div>
                </div>

                {['UNPAID', 'PARTIAL'].includes(inv.Status) && inv.remainingAmount > 0 && (
                  <button
                    onClick={() => handleOpenQR(inv, method)}
                    disabled={initiating === inv.InvoiceID}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-60"
                  >
                    {initiating === inv.InvoiceID ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <QrCode className="w-4 h-4" />
                    )}
                    Thanh toán {formatVND(inv.remainingAmount)} ({method})
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Mock VietQR / VNPay Modal + Signed Webhook Simulator */}
      {qrSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Quét mã {qrSession.payment.Method} — HĐ #{qrSession.invoice.InvoiceID}
                </h2>
                <p className="text-[11px] text-slate-500 font-mono">{qrSession.payment.TransactionCode}</p>
              </div>
              <button onClick={() => setQrSession(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 inline-block mx-auto">
                <img
                  src={qrSession.vietqr.qrImageUrl}
                  alt="VietQR Payment"
                  className="w-56 h-56 object-contain mx-auto rounded-lg"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <p className="text-xs font-bold text-indigo-700 mt-2">
                  {formatVND(qrSession.vietqr.amount)}
                </p>
              </div>

              <div className="text-left bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs space-y-1.5">
                <p>Ngân hàng: <strong>{qrSession.vietqr.bankCode}</strong></p>
                <p>Số TK: <strong className="font-mono">{qrSession.vietqr.accountNo}</strong></p>
                <p>Chủ TK: <strong>{qrSession.vietqr.accountName}</strong></p>
                <p>Nội dung CK: <strong className="font-mono text-indigo-700">{qrSession.vietqr.addInfo}</strong></p>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-left text-[11px] text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Ký số HMAC-SHA256 giả lập Webhook (Demo)
                </p>
                <p className="font-mono break-all text-[10px] text-amber-800">
                  sig: {qrSession.webhookPayload.Signature.slice(0, 32)}...
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  onClick={() => handleSimulateWebhook('SUCCESS')}
                  disabled={simulating}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm disabled:opacity-60"
                >
                  {simulating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Giả lập thanh toán thành công (Webhook)
                </button>
                <button
                  onClick={() => handleSimulateWebhook('FAILED')}
                  disabled={simulating}
                  className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4" />
                  Giả lập thanh toán thất bại
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
