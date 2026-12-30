import React, { useCallback, useEffect, useState } from 'react';
import { Award, UserCheck, Loader2 } from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import ChildSelectorBanner from '../../components/portal/ChildSelectorBanner';
import { usePortalStudent } from '../../context/PortalStudentContext';
import { fetchPortalAcademics } from '../../services/api';
import { formatDate, formatDateTime } from '../../constants/roles';

export default function PortalAcademicsPage() {
  const { selectedStudentId, loadingChildren } = usePortalStudent();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!selectedStudentId) return;
    setLoading(true);
    try {
      const res = await fetchPortalAcademics({ studentId: selectedStudentId });
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppLayout
      title="Kết quả học tập & Điểm danh"
      subtitle="UC 4.2.23 — Tra cứu điểm số, nhận xét giáo viên và tỷ lệ chuyên cần"
    >
      <ChildSelectorBanner />

      {loading || loadingChildren ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-cyan-600" />
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Điểm trung bình</p>
                <p className="text-2xl font-bold text-indigo-700 mt-1">
                  {data.summary.averageScore !== null ? `${data.summary.averageScore} / 10` : '—'}
                </p>
                <p className="text-[11px] text-slate-400">{data.summary.scoresCount} bài kiểm tra</p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
                <Award className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Tỷ lệ chuyên cần</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{data.summary.attendanceRate}%</p>
                <p className="text-[11px] text-slate-400">
                  Có mặt: {data.summary.breakdown.PRESENT} • Trễ: {data.summary.breakdown.LATE} • Vắng: {data.summary.breakdown.ABSENT}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                <UserCheck className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Scores */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">Bảng điểm & Nhận xét giáo viên</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {data.scores.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-400">Chưa có điểm kiểm tra nào.</p>
              ) : (
                data.scores.map((sc) => (
                  <div key={sc.ScoreID} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                          {sc.AssessmentType}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{sc.AssessmentName}</span>
                        <span className="text-xs font-mono text-slate-400">{sc.ClassCode}</span>
                      </div>
                      {sc.Comment && (
                        <p className="text-xs text-slate-600 mt-1.5 bg-slate-50 rounded-lg px-3 py-1.5 border border-slate-100">
                          Nhận xét GV ({sc.GradedBy}): “{sc.Comment}”
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-slate-400">{formatDate(sc.ExamDate)}</span>
                      <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-700">
                        {sc.ScoreValue} / 10
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Attendance History */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">Lịch sử điểm danh ({data.attendances.length})</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {data.attendances.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-400">Chưa có lịch sử điểm danh.</p>
              ) : (
                data.attendances.map((a) => (
                  <div key={a.AttendanceID} className="px-5 py-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {a.ClassCode} • {formatDateTime(a.StartAt)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {a.RoomName} {a.Note ? `• ${a.Note}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        a.Status === 'PRESENT'
                          ? 'bg-emerald-100 text-emerald-700'
                          : a.Status === 'LATE'
                          ? 'bg-amber-100 text-amber-800'
                          : a.Status === 'EXCUSED'
                          ? 'bg-sky-100 text-sky-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {a.Status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}
    </AppLayout>
  );
}
