import React from 'react';
import { X, ExternalLink, CheckCircle2, AlertCircle } from 'lucide-react';
import { StudentClearanceRecord } from '../types/classroom';

interface StudentDetailModalProps {
  studentName: string;
  studentEmail: string;
  records: StudentClearanceRecord[];
  onClose: () => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({
  studentName,
  studentEmail,
  records,
  onClose,
}) => {
  const totalAssignments = records.reduce((sum, r) => sum + r.totalAssignments, 0);
  const totalMissing = records.reduce((sum, r) => sum + r.missingCount, 0);
  const scoredRecords = records.filter((r) => r.overallScore !== null);
  const avgScore =
    scoredRecords.length > 0
      ? Math.round(
          scoredRecords.reduce((sum, r) => sum + (r.overallScore || 0), 0) /
            scoredRecords.length
        )
      : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">{studentName}</h2>
            <p className="text-xs text-slate-500 truncate">
              {studentEmail} · {records.length} mata pelajaran · {totalAssignments} tugas ·{' '}
              {totalMissing} belum tuntas
              {avgScore !== null ? ` · Overall Score: ${avgScore}%` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {records.map((rec) => (
            <div key={rec.id} className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{rec.subjectName}</p>
                  <p className="text-xs text-slate-500">
                    Kelas: {rec.className} · Selesai: {rec.turnedInCount}/{rec.totalAssignments}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-mono-tabular font-semibold text-slate-700">
                    Score: {rec.overallScore !== null ? `${rec.overallScore}%` : '—'}
                  </span>
                  {rec.status === 'CLEAR' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Clear
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {rec.missingCount} Belum Tuntas
                    </span>
                  )}
                </div>
              </div>

              {rec.assignments.length === 0 ? (
                <p className="px-4 py-4 text-xs text-slate-500">
                  Belum ada tugas pada mata pelajaran ini.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 bg-white">
                        <th className="py-2.5 px-4 font-semibold">Tugas</th>
                        <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Deadline</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Nilai</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Status</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Classroom</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rec.assignments.map((a) => (
                        <tr key={a.courseWorkId} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-medium text-slate-900 max-w-xs">
                            <p className="truncate">{a.title}</p>
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular text-slate-600 whitespace-nowrap">
                            {a.dueDateText}
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-700">
                            {a.assignedGrade !== null
                              ? `${a.assignedGrade}${a.maxPoints ? `/${a.maxPoints}` : ''}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                a.statusKey === 'MISSING'
                                  ? 'text-red-600'
                                  : a.statusKey === 'LATE' || a.statusKey === 'ASSIGNED'
                                  ? 'text-amber-600'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {a.statusLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {a.alternateLink ? (
                              <a
                                href={a.alternateLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-amber-800 hover:text-amber-950 font-semibold"
                              >
                                <span>Buka</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
