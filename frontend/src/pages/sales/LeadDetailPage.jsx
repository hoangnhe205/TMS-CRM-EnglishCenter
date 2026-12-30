import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  Mail,
  MessageSquare,
  Users,
  CalendarClock,
  GraduationCap,
  Receipt,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Send,
  Pencil,
  X,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import CourseRegistrationModal from '../../components/sales/CourseRegistrationModal';
import {
  fetchSalesLeadDetail,
  updateSalesLead,
  updateSalesLeadStatus,
  addSalesLeadInteraction,
} from '../../services/api';
import {
  LEAD_STATUSES,
  LEAD_STATUS_META,
  LEAD_SOURCES,
  LEAD_SOURCE_LABELS,
  INTERACTION_TYPES,
  INTERACTION_TYPE_LABELS,
} from '../../constants/crm';
import { formatDate, formatDateTime, formatVND } from '../../constants/roles';

const INTERACTION_ICON = {
  CALL: Phone,
  MESSAGE: MessageSquare,
  MEETING: Users,
  EMAIL: Mail,
};

export default function LeadDetailPage() {
  const { id } = useParams();
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  // Add Interaction Form
  const [interType, setInterType] = useState('CALL');
  const [interContent, setInterContent] = useState('');
  const [nextFollowUpAt, setNextFollowUpAt] = useState('');
  const [savingInter, setSavingInter] = useState(false);

  // Edit Lead Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ FullName: '', Phone: '', Email: '', Source: 'FACEBOOK' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState(null);

  // Registration Modal
  const [registerOpen, setRegisterOpen] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSalesLeadDetail(id);
      setLead(res.data.lead);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải thông tin chi tiết Lead');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStatusClick = async (nextStatus) => {
    if (!lead || lead.Status === nextStatus) return;
    if (nextStatus === 'CONVERTED') {
      setRegisterOpen(true);
      return;
    }
    try {
      await updateSalesLeadStatus(lead.LeadID, nextStatus);
      showToast('success', `Đã cập nhật trạng thái Lead sang ${nextStatus}`);
      await loadDetail();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể đổi trạng thái');
    }
  };

  const handleAddInteraction = async (e) => {
    e.preventDefault();
    if (!interContent.trim()) return;
    setSavingInter(true);
    try {
      const res = await addSalesLeadInteraction(lead.LeadID, {
        InteractionType: interType,
        Content: interContent.trim(),
        NextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : null,
      });
      setInterContent('');
      setNextFollowUpAt('');
      showToast('success', res.message || 'Đã ghi nhận tương tác mới');
      await loadDetail();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Ghi nhận tương tác thất bại');
    } finally {
      setSavingInter(false);
    }
  };

  const openEdit = () => {
    if (!lead) return;
    setEditForm({
      FullName: lead.FullName,
      Phone: lead.Phone,
      Email: lead.Email || '',
      Source: lead.Source,
    });
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setEditError(null);
    setSavingEdit(true);
    try {
      await updateSalesLead(lead.LeadID, {
        FullName: editForm.FullName.trim(),
        Phone: editForm.Phone.trim(),
        Email: editForm.Email.trim() || null,
        Source: editForm.Source,
      });
      setEditOpen(false);
      showToast('success', 'Đã cập nhật thông tin Lead');
      await loadDetail();
    } catch (err) {
      setEditError(err.response?.data?.message || 'Cập nhật Lead thất bại');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <AppLayout
      title={lead ? `Lead: ${lead.FullName}` : 'Chi tiết Lead'}
      subtitle="UC 4.2.7 & UC 4.2.8 — Lịch sử tương tác, lịch hẹn chăm sóc & đăng ký khóa học"
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/sales/leads"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại
          </Link>
          {lead && (
            <button
              onClick={openEdit}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="w-3.5 h-3.5" />
              Sửa
            </button>
          )}
          {lead && lead.Status !== 'CONVERTED' && (
            <button
              onClick={() => setRegisterOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
            >
              <GraduationCap className="w-4 h-4" />
              Tạo đơn đăng ký khóa học
            </button>
          )}
        </div>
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
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto mb-2" />
          <p className="text-sm text-slate-500">Đang tải hồ sơ Lead...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-700">
          {error}
        </div>
      ) : lead ? (
        <div className="space-y-6">
          {/* Status Pipeline Stepper */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-2 items-center">
            <span className="text-xs font-bold uppercase text-slate-500 mr-2">Trạng thái:</span>
            {LEAD_STATUSES.map((st) => {
              const meta = LEAD_STATUS_META[st];
              const isCurrent = lead.Status === st;
              const disabled = lead.Status === 'CONVERTED' && st !== 'CONVERTED';
              return (
                <button
                  key={st}
                  onClick={() => handleStatusClick(st)}
                  disabled={disabled}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    isCurrent
                      ? `${meta.headerBadge} border-transparent shadow-sm`
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  } disabled:opacity-40 disabled:cursor-not-allowed`}
                >
                  {st} • {meta.short}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Profile & Converted Student Info */}
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Thông tin khách hàng</h3>
                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-400">Họ tên</p>
                    <p className="font-bold text-slate-900">{lead.FullName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Số điện thoại</p>
                    <p className="font-mono font-semibold text-slate-800">{lead.Phone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Email</p>
                    <p className="text-slate-700">{lead.Email || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Nguồn tiếp nhận</p>
                    <p className="text-slate-700">{LEAD_SOURCE_LABELS[lead.Source] || lead.Source}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Sales phụ trách</p>
                    <p className="font-medium text-slate-800">
                      {lead.Sales ? `${lead.Sales.FullName} (@${lead.Sales.Username})` : 'Chưa phân công'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Ngày tạo Lead</p>
                    <p className="text-xs text-slate-600">{formatDateTime(lead.CreatedAt)}</p>
                  </div>
                </div>
              </div>

              {/* Linked Student & Invoices if CONVERTED */}
              {lead.Student && (
                <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-900">
                    <GraduationCap className="w-5 h-5 text-emerald-600" />
                    <h3 className="text-sm font-bold">
                      Học viên đã chuyển đổi (#{lead.Student.StudentID})
                    </h3>
                  </div>
                  <p className="text-xs text-emerald-800">
                    <strong>{lead.Student.FullName}</strong> • SĐT: {lead.Student.Phone} • Trạng thái:{' '}
                    <strong>{lead.Student.Status}</strong>
                  </p>

                  {lead.Student.Invoices?.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-emerald-200">
                      <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5" />
                        Hóa đơn liên kết ({lead.Student.Invoices.length})
                      </p>
                      {lead.Student.Invoices.map((inv) => (
                        <div
                          key={inv.InvoiceID}
                          className="bg-white rounded-xl border border-emerald-200 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-800">
                              HĐ #{inv.InvoiceID}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
                          <p className="text-slate-700 font-medium">{inv.Course.CourseName}</p>
                          <div className="flex justify-between text-slate-500">
                            <span>Tổng: {formatVND(inv.TotalAmount)}</span>
                            <span>Hạn: {formatDate(inv.DueDate)}</span>
                          </div>
                          {inv.PromoCode && (
                            <p className="text-emerald-700">
                              Mã ưu đãi: <strong>{inv.PromoCode}</strong> (-
                              {formatVND(inv.DiscountAmount)})
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: Add Interaction + Timeline */}
            <div className="lg:col-span-2 space-y-5">
              {/* Add Interaction Form */}
              <form
                onSubmit={handleAddInteraction}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Ghi nhận tương tác & đặt lịch hẹn (UC 4.2.7)
                  </h3>
                  {lead.Status === 'NEW' && (
                    <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full">
                      Tự động chuyển sang CONTACTED
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {INTERACTION_TYPES.map((t) => {
                    const Icon = INTERACTION_ICON[t];
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setInterType(t)}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                          interType === t
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {INTERACTION_TYPE_LABELS[t]}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  rows={3}
                  required
                  value={interContent}
                  onChange={(e) => setInterContent(e.target.value)}
                  placeholder="Nhập nội dung trao đổi với khách hàng..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1 max-w-xs">
                    <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-indigo-500" />
                      Lịch hẹn chăm sóc tiếp theo (tùy chọn)
                    </label>
                    <input
                      type="datetime-local"
                      value={nextFollowUpAt}
                      onChange={(e) => setNextFollowUpAt(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingInter}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {savingInter ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Lưu tương tác
                  </button>
                </div>
              </form>

              {/* Interaction Timeline */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 mb-4">
                  Lịch sử chăm sóc ({lead.Interactions?.length || 0})
                </h3>

                {!lead.Interactions || lead.Interactions.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-8">
                    Chưa có tương tác nào được ghi nhận cho Lead này.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {lead.Interactions.map((item) => {
                      const Icon = INTERACTION_ICON[item.InteractionType] || MessageSquare;
                      const followUpDate = item.NextFollowUpAt ? new Date(item.NextFollowUpAt) : null;
                      const isOverdue =
                        followUpDate &&
                        followUpDate.getTime() < Date.now() &&
                        !['CONVERTED', 'LOST'].includes(lead.Status);
                      return (
                        <div key={item.InteractionID} className="flex gap-3.5">
                          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 bg-slate-50 rounded-xl border border-slate-200/80 p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  {INTERACTION_TYPE_LABELS[item.InteractionType] ||
                                    item.InteractionType}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  bởi {item.Sales?.FullName || 'Sales'}
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-400">
                                {formatDateTime(item.InteractionAt)}
                              </span>
                            </div>
                            <p className="text-sm text-slate-700 whitespace-pre-line">
                              {item.Content}
                            </p>
                            {followUpDate && (
                              <div
                                className={`mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                                  isOverdue
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                }`}
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                                Hẹn chăm sóc tiếp: {formatDateTime(followUpDate)}
                                {isOverdue && ' (Quá hạn)'}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit Lead Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Chỉnh sửa thông tin Lead</h2>
              <button
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              {editError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {editError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Họ tên *</label>
                <input
                  type="text"
                  required
                  value={editForm.FullName}
                  onChange={(e) => setEditForm({ ...editForm, FullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SĐT *</label>
                <input
                  type="text"
                  required
                  value={editForm.Phone}
                  onChange={(e) => setEditForm({ ...editForm, Phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editForm.Email}
                  onChange={(e) => setEditForm({ ...editForm, Email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nguồn</label>
                <select
                  value={editForm.Source}
                  onChange={(e) => setEditForm({ ...editForm, Source: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  {LEAD_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {LEAD_SOURCE_LABELS[src]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Course Registration Modal */}
      <CourseRegistrationModal
        lead={lead}
        isOpen={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSuccess={() => {
          loadDetail();
        }}
      />
    </AppLayout>
  );
}
