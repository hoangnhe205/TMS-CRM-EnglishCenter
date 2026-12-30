import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin, UserCheck, Loader2 } from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import ChildSelectorBanner from '../../components/portal/ChildSelectorBanner';
import { usePortalStudent } from '../../context/PortalStudentContext';
import { fetchPortalSchedules } from '../../services/api';
import { formatDate, formatDateTime } from '../../constants/roles';

function getMonday(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function toIsoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function PortalSchedulePage() {
  const { selectedStudentId, loadingChildren } = usePortalStudent();
  const [weekMonday, setWeekMonday] = useState(() => getMonday(new Date()));
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadSchedules = useCallback(async () => {
    if (!selectedStudentId) return;
    setLoading(true);
    try {
      const res = await fetchPortalSchedules({
        studentId: selectedStudentId,
        weekStart: toIsoDate(weekMonday),
      });
      setSchedules(res.data.items || []);
    } catch {
      setSchedules([]);
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, weekMonday]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const shiftWeek = (days) => {
    const next = new Date(weekMonday.getTime());
    next.setDate(next.getDate() + days);
    setWeekMonday(next);
  };

  const weekEnd = new Date(weekMonday.getTime() + 6 * 86400000);

  return (
    <AppLayout
      title="Lịch học & Thời khóa biểu"
      subtitle="UC 4.2.22 — Theo dõi lịch học theo tuần trên di động"
    >
      <ChildSelectorBanner />

      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 mb-5 flex items-center justify-between shadow-sm">
        <button onClick={() => shiftWeek(-7)} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <p className="text-xs font-bold text-slate-900">
            {formatDate(weekMonday)} — {formatDate(weekEnd)}
          </p>
          <button
            onClick={() => setWeekMonday(getMonday(new Date()))}
            className="text-[11px] font-semibold text-indigo-600 hover:underline"
          >
            Tuần hiện tại
          </button>
        </div>
        <button onClick={() => shiftWeek(7)} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {loading || loadingChildren ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-cyan-600" />
        </div>
      ) : schedules.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Chưa có buổi học nào trong tuần này.
        </div>
      ) : (
        <div className="space-y-3">
          {schedules.map((s) => (
            <div key={s.ScheduleID} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200">
                    {s.ClassCode}
                  </span>
                  {s.SessionType === 'MAKEUP' && (
                    <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                      HỌC BÙ
                    </span>
                  )}
                  <h3 className="text-sm font-bold text-slate-900 mt-1.5">{s.CourseName}</h3>
                </div>
                {s.myAttendance ? (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      s.myAttendance.Status === 'PRESENT'
                        ? 'bg-emerald-100 text-emerald-700'
                        : s.myAttendance.Status === 'LATE'
                        ? 'bg-amber-100 text-amber-800'
                        : s.myAttendance.Status === 'EXCUSED'
                        ? 'bg-sky-100 text-sky-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {s.myAttendance.Status}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                    {s.Status}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs text-slate-600">
                <p className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {formatDateTime(s.StartAt)} → {new Date(s.EndAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {s.RoomName} {s.Location ? `• ${s.Location}` : ''}
                </p>
                <p className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                  GV: {s.TeacherName}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
