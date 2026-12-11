import React, { useMemo, useState } from 'react';
import { GoogleUserProfile, StudentClearanceRecord } from '../types/classroom';

interface StudentAnalyticsTabProps {
  user: GoogleUserProfile;
  records: StudentClearanceRecord[];
  isSyncing: boolean;
  isStudentAccount: boolean;
}

export const StudentAnalyticsTab: React.FC<StudentAnalyticsTabProps> = ({
  user,
  records,
  isStudentAccount,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

  const studentOptions = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; email: string; photoUrl?: string }
    >();
    for (const r of records) {
      if (!map.has(r.studentId)) {
        map.set(r.studentId, {
          id: r.studentId,
          name: r.studentName,
          email: r.studentEmail,
          photoUrl: r.studentPhotoUrl,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [records]);

  const effectiveStudentId = useMemo(() => {
    if (isStudentAccount) return '';
    if (selectedStudentId && studentOptions.some((s) => s.id === selectedStudentId)) {
      return selectedStudentId;
    }
    return studentOptions[0]?.id || '';
  }, [isStudentAccount, selectedStudentId, studentOptions]);

  const activeProfile = useMemo(() => {
    if (isStudentAccount) {
      return {
        name: user.displayName,
        email: user.email,
        photoUrl: user.photoURL,
      };
    }
    const found = studentOptions.find((s) => s.id === effectiveStudentId);
    return {
      name: found?.name || user.displayName,
      email: found?.email || user.email,
      photoUrl: found?.photoUrl || user.photoURL,
    };
  }, [isStudentAccount, user, studentOptions, effectiveStudentId]);

  return (
    <div className="space-y-6">
      {/* Teacher-only Student Selector */}
      {!isStudentAccount && studentOptions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
            Pilih Siswa:
          </label>
          <select
            value={effectiveStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="flex-1 px-3 py-2 text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-slate-400"
          >
            {studentOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.email})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Clean Centered Profile Only: Square Photo, Name, Email */}
      <div className="bg-white border border-slate-200 rounded-2xl px-6 py-10 flex flex-col items-center text-center">
        {activeProfile.photoUrl ? (
          <img
            src={activeProfile.photoUrl}
            alt={activeProfile.name}
            referrerPolicy="no-referrer"
            className="w-28 h-28 rounded-xl object-cover border-2 border-[#FFC800] shadow-xs"
          />
        ) : (
          <div className="w-28 h-28 rounded-xl bg-[#FFC800] text-slate-950 font-extrabold text-3xl flex items-center justify-center">
            {activeProfile.name.charAt(0).toUpperCase()}
          </div>
        )}
        <h1 className="mt-4 text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {activeProfile.name}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          {activeProfile.email}
        </p>
      </div>
    </div>
  );
};
