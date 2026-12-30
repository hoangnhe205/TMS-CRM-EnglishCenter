import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  Eye,
  X,
  Loader2,
  ScrollText,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import { fetchAdminAuditLogs } from '../../services/api';
import { ROLE_META, formatDateTime } from '../../constants/roles';

function getActionBadgeClass(action = '') {
  if (action.includes('LOCK')) return 'bg-red-100 text-red-700 border-red-200';
  if (action.includes('UNLOCK')) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  if (action.includes('CREATE')) return 'bg-sky-100 text-sky-700 border-sky-200';
  if (action.includes('UPDATE')) return 'bg-amber-100 text-amber-800 border-amber-200';
  if (action.includes('LOGIN') || action.includes('SWITCH')) {
    return 'bg-indigo-100 text-indigo-700 border-indigo-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ actions: [], entityNames: [] });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [detailLog, setDetailLog] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminAuditLogs({
        search: search.trim() || undefined,
        action: actionFilter || undefined,
        entityName: entityFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        limit: 20,
      });
      setLogs(res.data.items);
      setPagination(res.data.pagination);
      setFilters(res.data.filters);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter, entityFilter, fromDate, toDate, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <AppLayout
      title="Nhật ký hệ thống (Audit Log)"
      subtitle="UC 4.2.4 — Tự động ghi lại các thao tác đăng nhập, thêm/sửa/khóa người dùng & cấu hình"
      actions={
        <button
          onClick={loadLogs}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      }
    >
      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo username, action, IP..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">Tất cả hành động</option>
          {filters.actions.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>
        <select
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">Tất cả bảng/đối tượng</option>
          {filters.entityNames.map((ent) => (
            <option key={ent} value={ent}>
              {ent}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 text-xs"
            title="Từ ngày"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 text-xs"
            title="Đến ngày"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Thời gian</th>
                <th className="px-4 py-3 font-semibold">Người thực hiện</th>
                <th className="px-4 py-3 font-semibold">Hành động</th>
                <th className="px-4 py-3 font-semibold">Đối tượng</th>
                <th className="px-4 py-3 font-semibold">IP</th>
                <th className="px-4 py-3 font-semibold text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                    Đang tải Audit Log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Chưa có nhật ký nào khớp điều kiện lọc.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const roleMeta = ROLE_META[log.User?.Role] || {};
                  return (
                    <tr key={log.AuditLogID} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(log.CreatedAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {log.User ? (
                          <div className="flex items-center gap-2">
                            <div>
                              <p className="text-xs font-semibold text-slate-900">
                                {log.User.FullName}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500">
                                @{log.User.Username}
                              </p>
                            </div>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${roleMeta.badge}`}
                            >
                              {log.User.Role}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">System</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${getActionBadgeClass(
                            log.Action
                          )}`}
                        >
                          {log.Action}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-700">
                        {log.EntityName}
                        {log.EntityID ? ` #${log.EntityID}` : ''}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {log.IpAddress || '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => setDetailLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Xem JSON
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Tổng <strong>{pagination.total}</strong> bản ghi • Trang {pagination.page}/
            {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              Trước
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              Sau
            </button>
          </div>
        </div>
      </div>

      {/* JSON Diff Modal */}
      {detailLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScrollText className="w-5 h-5 text-indigo-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Chi tiết Audit Log #{detailLog.AuditLogID} — {detailLog.Action}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {detailLog.EntityName}
                    {detailLog.EntityID ? ` #${detailLog.EntityID}` : ''} •{' '}
                    {formatDateTime(detailLog.CreatedAt)} • IP: {detailLog.IpAddress || '—'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDetailLog(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Giá trị cũ (OldValues)
                </p>
                <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-80">
                  {detailLog.OldValues ? JSON.stringify(detailLog.OldValues, null, 2) : 'null'}
                </pre>
              </div>
              <div>
                <p className="text-xs font-bold uppercase text-emerald-700 mb-2">
                  Giá trị mới (NewValues)
                </p>
                <pre className="p-3.5 rounded-xl bg-slate-900 text-emerald-300 text-xs font-mono overflow-x-auto max-h-80">
                  {detailLog.NewValues ? JSON.stringify(detailLog.NewValues, null, 2) : 'null'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
