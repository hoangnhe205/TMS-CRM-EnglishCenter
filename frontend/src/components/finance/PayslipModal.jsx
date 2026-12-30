import React from 'react';
import { X, Printer, CheckCircle2, FileText } from 'lucide-react';
import { formatDateTime, formatVND } from '../../constants/roles';

export default function PayslipModal({ payslipData, onClose }) {
  if (!payslipData) return null;
  const { centerName, issuedAt, payroll } = payslipData;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 print:bg-white print:p-0">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto print:shadow-none print:max-h-none">
        {/* Toolbar */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Phiếu lương điện tử — Kỳ {payroll.PeriodMonth}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              In / Lưu PDF
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Payslip Body */}
        <div className="p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b-2 border-slate-900 pb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                {centerName || 'Apex English Center'}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">
                PHIẾU LƯƠNG GIẢNG DẠY ĐIỆN TỬ
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Mã phiếu: <strong className="font-mono">PL-{payroll.PeriodMonth}-{payroll.PayrollID}</strong> • Ngày phát hành: {formatDateTime(issuedAt)}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 self-start">
              <CheckCircle2 className="w-4 h-4" />
              {payroll.Status}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs">
            <div className="space-y-1">
              <p className="text-slate-400 uppercase font-bold">Thông tin giáo viên</p>
              <p className="text-sm font-bold text-slate-900">{payroll.Teacher?.User?.FullName}</p>
              <p className="text-slate-600">{payroll.Teacher?.Specialization}</p>
              <p className="text-slate-500">{payroll.Teacher?.User?.Email}</p>
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="text-slate-400 uppercase font-bold">Kỳ lương & Đơn giá gốc</p>
              <p className="text-sm font-bold text-indigo-700 font-mono">{payroll.PeriodMonth}</p>
              <p className="text-slate-600">
                Đơn giá cơ bản: <strong>{formatVND(payroll.Teacher?.HourlyRate)}/giờ</strong>
              </p>
              <p className="text-slate-600">
                Tổng giờ dạy: <strong>{payroll.TotalHours} giờ</strong> ({payroll.Details.length} buổi)
              </p>
            </div>
          </div>

          {/* Itemized Details */}
          <div>
            <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
              Bảng kê chi tiết các buổi dạy đã chốt (Payroll_Details Snapshot)
            </h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Buổi dạy</th>
                    <th className="px-3 py-2.5 font-semibold">Lớp / Khóa</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Số giờ</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Hệ số</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Đơn giá chốt</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payroll.Details.map((d) => (
                    <tr key={d.PayrollDetailID}>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {formatDateTime(d.Schedule?.StartAt)}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-mono font-bold text-slate-800">{d.Schedule?.Class?.ClassCode}</p>
                        <p className="text-[11px] text-slate-500">{d.Schedule?.Class?.Course?.CourseName}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right">{d.TeachingHours}h</td>
                      <td className="px-3 py-2.5 text-right">×{d.Schedule?.Class?.Course?.RateFactor || 1}</td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {formatVND(d.AppliedHourlyRate)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {formatVND(d.Amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-sm bg-indigo-50/60 border border-indigo-200 rounded-xl p-4">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Lương cơ bản (BaseAmount)</span>
                <span className="font-semibold">{formatVND(payroll.BaseAmount)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Điều chỉnh (AdjustmentAmount)</span>
                <span className="font-semibold">{formatVND(payroll.AdjustmentAmount)}</span>
              </div>
              {payroll.AdjustmentReason && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  Lý do ĐC: {payroll.AdjustmentReason}
                </p>
              )}
              <div className="flex justify-between text-base font-bold text-indigo-900 pt-2 border-t border-indigo-200">
                <span>THỰC LĨNH</span>
                <span>{formatVND(payroll.TotalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Approval Signatures */}
          <div className="grid grid-cols-2 gap-6 pt-4 border-t border-slate-200 text-xs text-slate-600">
            <div>
              <p className="font-bold uppercase text-slate-500">Ban Giám đốc phê duyệt</p>
              <p className="mt-1 font-semibold text-slate-900">
                {payroll.Approver ? `${payroll.Approver.FullName} (@${payroll.Approver.Username})` : 'Chưa duyệt'}
              </p>
              <p className="text-[11px] text-slate-400">
                {payroll.ApprovedAt ? formatDateTime(payroll.ApprovedAt) : '—'}
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold uppercase text-slate-500">Trạng thái chi trả</p>
              <p className="mt-1 font-semibold text-slate-900">{payroll.Status}</p>
              <p className="text-[11px] text-slate-400">
                {payroll.PaidAt ? `Đã thanh toán: ${formatDateTime(payroll.PaidAt)}` : 'Chưa chi trả'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
