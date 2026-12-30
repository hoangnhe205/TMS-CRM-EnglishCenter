import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UserPlus,
  Search,
  LayoutGrid,
  Table2,
  RefreshCw,
  Phone,
  Mail,
  MessageSquare,
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  X,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import CourseRegistrationModal from '../../components/sales/CourseRegistrationModal';
import {
  checkLeadPhone,
  fetchSalesLeads,
  createSalesLead,
  updateSalesLeadStatus,
} from '../../services/api';
import {
  LEAD_STATUSES,
  LEAD_STATUS_META,
  LEAD_SOURCES,
  LEAD_SOURCE_LABELS,
} from '../../constants/crm';
import { formatDateTime } from '../../constants/roles';

const EMPTY_CREATE_FORM = {
  FullName: '',
  Phone: '',
  Email: '',
  Source: 'FACEBOOK',
  SalesID: '',
};

export default function LeadsPage() {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState('kanban');
  const [leads, setLeads] = useState([]);
  const [countsByStatus, setCountsByStatus] = useState({});
  const [salesUsers, setSalesUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [scope, setScope] = useState('all');

  const [draggingLeadId, setDraggingLeadId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const [toast, setToast] = useState(null);

  // Create Lead Modal + Real-time duplicate phone check
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [phoneCheck, setPhoneCheck] = useState({ checking: false, duplicate: false, existingLeads: [] });
  const [createError, setCreateError] = useState(null);
  const [creating, setCreating] = useState(false);

  // Course registration modal
  const [registerLead, setRegisterLead] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchSalesLeads({
        search: search.trim() || undefined,
        source: sourceFilter || undefined,
        scope,
      });
      setLeads(res.data.items || []);
      setCountsByStatus(res.data.countsByStatus || {});
      setSalesUsers(res.data.salesUsers || []);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải danh sách Lead');
    } finally {
      setLoading(false);
    }
  }, [search, sourceFilter, scope]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  // Real-time debounced duplicate phone check (UC 4.2.6)
  useEffect(() => {
    if (!createOpen) return undefined;
    const rawPhone = createForm.Phone.trim();
    const digits = rawPhone.replace(/[^\d]/g, '');
    if (digits.length < 8) {
      setPhoneCheck({ checking: false, duplicate: false, existingLeads: [] });
      return undefined;
    }

    setPhoneCheck((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(async () => {
      try {
        const res = await checkLeadPhone(rawPhone);
        setPhoneCheck({
          checking: false,
          duplicate: Boolean(res.data.duplicate),
          existingLeads: res.data.existingLeads || [],
        });
      } catch {
        setPhoneCheck({ checking: false, duplicate: false, existingLeads: [] });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [createOpen, createForm.Phone]);

  const handleOpenCreate = () => {
    setCreateForm(EMPTY_CREATE_FORM);
    setPhoneCheck({ checking: false, duplicate: false, existingLeads: [] });
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreateLead = async (e) => {
    e.preventDefault();
    if (phoneCheck.duplicate) {
      setCreateError('Số điện thoại đã tồn tại trong hệ thống, không thể tạo Lead trùng.');
      return;
    }
    setCreateError(null);
    setCreating(true);
    try {
      const payload = {
        FullName: createForm.FullName.trim(),
        Phone: createForm.Phone.trim(),
        Email: createForm.Email.trim() || null,
        Source: createForm.Source,
      };
      if (createForm.SalesID) payload.SalesID = Number(createForm.SalesID);

      await createSalesLead(payload);
      setCreateOpen(false);
      showToast('success', `Đã thêm Lead mới "${payload.FullName}" thành công`);
      await loadLeads();
    } catch (err) {
      const existingLead = err.response?.data?.details?.existingLead;
      if (existingLead) {
        setPhoneCheck({ checking: false, duplicate: true, existingLeads: [existingLead] });
      }
      setCreateError(err.response?.data?.message || 'Thêm Lead thất bại');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (lead, nextStatus) => {
    if (lead.Status === nextStatus) return;

    if (lead.Status === 'CONVERTED') {
      showToast('error', 'Lead đã chuyển đổi thành học viên, không thể đổi ngược trạng thái.');
      return;
    }

    // Converting requires opening Course Registration Modal (UC 4.2.8)
    if (nextStatus === 'CONVERTED') {
      setRegisterLead(lead);
      return;
    }

    try {
      await updateSalesLeadStatus(lead.LeadID, nextStatus);
      showToast('success', `Đã chuyển "${lead.FullName}" → ${LEAD_STATUS_META[nextStatus].short}`);
      await loadLeads();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Đổi trạng thái thất bại');
    }
  };

  const handleDragStart = (e, lead) => {
    setDraggingLeadId(lead.LeadID);
    e.dataTransfer.setData('text/plain', String(lead.LeadID));
  };

  const handleDropOnColumn = async (e, targetStatus) => {
    e.preventDefault();
    setDragOverStatus(null);
    const idStr = e.dataTransfer.getData('text/plain') || String(draggingLeadId);
    setDraggingLeadId(null);
    const lead = leads.find((l) => String(l.LeadID) === idStr);
    if (lead) {
      await handleStatusChange(lead, targetStatus);
    }
  };

  return (
    <AppLayout
      title="Quản lý Lead Tuyển sinh (CRM)"
      subtitle="UC 4.2.6 — Bảng & Kanban theo trạng thái, kiểm tra trùng SĐT thời gian thực"
      actions={
        <>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Bảng
            </button>
          </div>
          <button
            onClick={loadLeads}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            Thêm Lead
          </button>
        </>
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
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, số điện thoại, email..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">Tất cả nguồn</option>
          {LEAD_SOURCES.map((src) => (
            <option key={src} value={src}>
              {LEAD_SOURCE_LABELS[src]}
            </option>
          ))}
        </select>
        <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-white shrink-0">
          <button
            onClick={() => setScope('all')}
            className={`px-3.5 py-2 text-xs font-semibold ${
              scope === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Tất cả Lead
          </button>
          <button
            onClick={() => setScope('mine')}
            className={`px-3.5 py-2 text-xs font-semibold ${
              scope === 'mine' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Lead của tôi
          </button>
        </div>
      </div>

      {/* Kanban View */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {LEAD_STATUSES.map((status) => {
            const meta = LEAD_STATUS_META[status];
            const columnLeads = leads.filter((l) => l.Status === status);
            const isDragOver = dragOverStatus === status;

            return (
              <div
                key={status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStatus(status);
                }}
                onDragLeave={() => setDragOverStatus(null)}
                onDrop={(e) => handleDropOnColumn(e, status)}
                className={`rounded-2xl border p-3 min-h-[360px] transition-all ${meta.columnBg} ${
                  isDragOver ? 'ring-2 ring-indigo-500 border-indigo-400 scale-[1.01]' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${meta.headerBadge}`}
                    >
                      {status}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-600">
                    {countsByStatus[status] ?? columnLeads.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {columnLeads.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300/80 py-8 text-center text-[11px] text-slate-400">
                      Kéo thả Lead vào đây
                    </div>
                  ) : (
                    columnLeads.map((lead) => {
                      const nextDue = lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt) : null;
                      const isOverdue = nextDue && nextDue.getTime() < Date.now() && lead.Status !== 'CONVERTED' && lead.Status !== 'LOST';
                      return (
                        <div
                          key={lead.LeadID}
                          draggable={lead.Status !== 'CONVERTED'}
                          onDragStart={(e) => handleDragStart(e, lead)}
                          onClick={() => navigate(`/sales/leads/${lead.LeadID}`)}
                          className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm hover:shadow-md hover:border-indigo-300 cursor-pointer transition-all space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900 leading-snug">
                              {lead.FullName}
                            </p>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                              {LEAD_SOURCE_LABELS[lead.Source] || lead.Source}
                            </span>
                          </div>

                          <div className="space-y-1 text-xs text-slate-600">
                            <div className="flex items-center gap-1.5 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{lead.Phone}</span>
                            </div>
                            {lead.Sales && (
                              <p className="text-[11px] text-slate-500">
                                PT: <strong className="text-slate-700">{lead.Sales.FullName}</strong>
                              </p>
                            )}
                          </div>

                          {nextDue && lead.Status !== 'CONVERTED' && lead.Status !== 'LOST' && (
                            <div
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                isOverdue
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              }`}
                            >
                              <CalendarClock className="w-3 h-3" />
                              Hẹn: {formatDateTime(nextDue)}
                            </div>
                          )}

                          <div
                            className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <MessageSquare className="w-3 h-3" />
                              {lead.interactionsCount}
                            </span>
                            {lead.Status === 'CONVERTED' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                <GraduationCap className="w-3.5 h-3.5" />
                                Học viên #{lead.Student?.StudentID || ''}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => setRegisterLead(lead)}
                                  className="px-2 py-1 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                                  title="Tạo đơn đăng ký khóa học"
                                >
                                  Đăng ký
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Khách hàng (Lead)</th>
                  <th className="px-4 py-3 font-semibold">Liên hệ</th>
                  <th className="px-4 py-3 font-semibold">Nguồn</th>
                  <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 font-semibold">Sales phụ trách</th>
                  <th className="px-4 py-3 font-semibold">Tương tác</th>
                  <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && leads.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                      Đang tải danh sách Lead...
                    </td>
                  </tr>
                ) : leads.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Không có Lead nào phù hợp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  leads.map((lead) => {
                    const meta = LEAD_STATUS_META[lead.Status] || {};
                    return (
                      <tr key={lead.LeadID} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <Link
                            to={`/sales/leads/${lead.LeadID}`}
                            className="font-bold text-slate-900 hover:text-indigo-600"
                          >
                            {lead.FullName}
                          </Link>
                          <p className="text-[11px] text-slate-400">
                            Tạo: {formatDateTime(lead.CreatedAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-mono font-medium text-slate-800">{lead.Phone}</p>
                          <p className="text-slate-500 flex items-center gap-1 mt-0.5">
                            <Mail className="w-3 h-3" /> {lead.Email || '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {LEAD_SOURCE_LABELS[lead.Source] || lead.Source}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.pill}`}
                          >
                            {lead.Status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                          {lead.Sales?.FullName || 'Chưa phân công'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {lead.interactionsCount} lần
                          {lead.nextFollowUpAt && lead.Status !== 'CONVERTED' && (
                            <p className="text-[11px] text-indigo-600">
                              Hẹn: {formatDateTime(lead.nextFollowUpAt)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {lead.Status !== 'CONVERTED' && (
                              <button
                                onClick={() => setRegisterLead(lead)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                              >
                                Đăng ký khóa
                              </button>
                            )}
                            <Link
                              to={`/sales/leads/${lead.LeadID}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Chi tiết <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Lead Modal with Real-time Duplicate Phone Check (UC 4.2.6) */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Tiếp nhận Lead mới</h2>
                <p className="text-xs text-slate-500">
                  Hệ thống tự động kiểm tra trùng số điện thoại theo thời gian thực
                </p>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="p-6 space-y-4">
              {createError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số điện thoại * (kiểm tra trùng tự động)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={createForm.Phone}
                    onChange={(e) => setCreateForm({ ...createForm, Phone: e.target.value })}
                    placeholder="VD: 0911000101 (thử để xem cảnh báo trùng)"
                    className={`w-full pl-9 pr-10 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                      phoneCheck.duplicate
                        ? 'border-red-400 bg-red-50/40 focus:ring-red-400'
                        : 'border-slate-300 focus:ring-indigo-500'
                    }`}
                  />
                  {phoneCheck.checking && (
                    <Loader2 className="w-4 h-4 text-indigo-600 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                {/* Real-time Duplicate Warning Card */}
                {phoneCheck.duplicate && phoneCheck.existingLeads.length > 0 && (
                  <div className="mt-2 p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-800">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      CẢNH BÁO TRÙNG SỐ ĐIỆN THOẠI!
                    </div>
                    {phoneCheck.existingLeads.map((dup) => (
                      <div
                        key={dup.LeadID}
                        className="text-xs text-red-800 bg-white rounded-lg p-2.5 border border-red-100 space-y-1"
                      >
                        <p>
                          Lead đã tồn tại:{' '}
                          <Link
                            to={`/sales/leads/${dup.LeadID}`}
                            onClick={() => setCreateOpen(false)}
                            className="font-bold underline text-red-700"
                          >
                            {dup.FullName} (#{dup.LeadID})
                          </Link>{' '}
                          — Trạng thái: <strong>{dup.Status}</strong>
                        </p>
                        <p>
                          Sales phụ trách:{' '}
                          <strong>
                            {dup.Sales
                              ? `${dup.Sales.FullName} (@${dup.Sales.Username} • ${dup.Sales.Phone || ''})`
                              : 'Chưa phân công'}
                          </strong>
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {!phoneCheck.checking &&
                  !phoneCheck.duplicate &&
                  createForm.Phone.replace(/[^\d]/g, '').length >= 8 && (
                    <p className="mt-1.5 text-xs text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Số điện thoại hợp lệ, chưa tồn tại trong CRM.
                    </p>
                  )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ và tên khách hàng *
                </label>
                <input
                  type="text"
                  required
                  value={createForm.FullName}
                  onChange={(e) => setCreateForm({ ...createForm, FullName: e.target.value })}
                  placeholder="Nguyễn Thị Lan"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={createForm.Email}
                    onChange={(e) => setCreateForm({ ...createForm, Email: e.target.value })}
                    placeholder="lan@gmail.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nguồn *</label>
                  <select
                    value={createForm.Source}
                    onChange={(e) => setCreateForm({ ...createForm, Source: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    {LEAD_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {LEAD_SOURCE_LABELS[src]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phân công Sales (mặc định: chính bạn)
                </label>
                <select
                  value={createForm.SalesID}
                  onChange={(e) => setCreateForm({ ...createForm, SalesID: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                >
                  <option value="">-- Tự động gán cho tôi --</option>
                  {salesUsers.map((s) => (
                    <option key={s.UserID} value={s.UserID}>
                      {s.FullName} (@{s.Username})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating || phoneCheck.duplicate || phoneCheck.checking}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Lưu Lead mới
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Course Registration Modal (UC 4.2.8) */}
      <CourseRegistrationModal
        lead={registerLead}
        isOpen={Boolean(registerLead)}
        onClose={() => setRegisterLead(null)}
        onSuccess={() => {
          loadLeads();
        }}
      />
    </AppLayout>
  );
}
