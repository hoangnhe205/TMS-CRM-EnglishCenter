import React from 'react';
import { Users } from 'lucide-react';
import { usePortalStudent } from '../../context/PortalStudentContext';

export default function ChildSelectorBanner() {
  const { students, selectedStudentId, setSelectedStudentId, isParent } = usePortalStudent();

  if (!isParent || students.length === 0) return null;

  return (
    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <div className="flex items-center gap-2 text-rose-900">
        <Users className="w-4 h-4 text-rose-600 shrink-0" />
        <span className="text-xs font-bold">
          Đang xem hồ sơ học viên ({students.length} con liên kết):
        </span>
      </div>
      <select
        value={selectedStudentId}
        onChange={(e) => setSelectedStudentId(e.target.value)}
        className="px-3 py-2 rounded-xl border border-rose-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-400"
      >
        {students.map((st) => (
          <option key={st.StudentID} value={st.StudentID}>
            {st.FullName} ({st.Relationship}) — {st.Status}
          </option>
        ))}
      </select>
    </div>
  );
}
