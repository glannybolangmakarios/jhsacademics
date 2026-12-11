import React, { useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileDown,
} from 'lucide-react';
import {
  AssignmentRecord,
  TeacherClearanceRecord,
  TeacherSummaryRecord,
} from '../types/classroom';
import { exportTeacherUngradedToPDF } from '../services/exporters';

interface TeacherGradingHubTabProps {
  summaries: TeacherSummaryRecord[];
  records: TeacherClearanceRecord[];
  assignments: AssignmentRecord[];
  isSyncing: boolean;
}

export const TeacherGradingHubTab: React.FC<TeacherGradingHubTabProps> = ({
  summaries,
  records,
  assignments,
  isSyncing,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NEEDS_GRADING' | 'CLEAR'>('ALL');
  const [expandedTeacherId, setExpandedTeacherId] = useState<string | null>(null);
  const [collapsedCourseIds, setCollapsedCourseIds] = useState<Record<string, boolean>>({});

  // Group assignments by courseId, sorted by ungradedCount desc then dueTimestamp desc
  const assignmentsByCourse = useMemo(() => {
    const map = new Map<string, AssignmentRecord[]>();
    for (const item of assignments) {
      const list = map.get(item.courseId) || [];
      list.push(item);
      map.set(item.courseId, list);
    }
    for (const [key, list] of map.entries()) {
      list.sort(
        (a, b) =>
          b.ungradedCount - a.ungradedCount ||
          (b.dueTimestamp || 0) - (a.dueTimestamp || 0) ||
          a.title.localeCompare(b.title)
      );
      map.set(key, list);
    }
    return map;
  }, [assignments]);

  // Group course records by teacherId, sorted alphabetically by courseName
  const coursesByTeacher = useMemo(() => {
    const map = new Map<string, TeacherClearanceRecord[]>();
    for (const rec of records) {
      const list = map.get(rec.teacherId) || [];
      list.push(rec);
      map.set(rec.teacherId, list);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => a.courseName.localeCompare(b.courseName));
      map.set(key, list);
    }
    return map;
  }, [records]);

  // Filter & auto-sort teachers alphabetically by teacherName
  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries
      .filter((t) => {
        if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
        if (!q) return true;
        if (
          t.teacherName.toLowerCase().includes(q) ||
          t.teacherEmail.toLowerCase().includes(q) ||
          t.courseNames.some((c) => c.toLowerCase().includes(q))
        ) {
          return true;
        }
        const teacherCourses = coursesByTeacher.get(t.teacherId) || [];
        return teacherCourses.some((course) => {
          const courseAssignments = assignmentsByCourse.get(course.courseId) || [];
          return courseAssignments.some((a) => a.title.toLowerCase().includes(q));
        });
      })
      .sort((a, b) => a.teacherName.localeCompare(b.teacherName));
  }, [summaries, search, statusFilter, coursesByTeacher, assignmentsByCourse]);

  const toggleCourseCollapse = (courseKey: string) => {
    setCollapsedCourseIds((prev) => ({
      ...prev,
      [courseKey]: !prev[courseKey],
    }));
  };

  const handleExportTeacherUngradedPDF = (
    e: React.MouseEvent,
    teacher: TeacherSummaryRecord
  ) => {
    e.stopPropagation();
    const teacherCourses = coursesByTeacher.get(teacher.teacherId) || [];
    const ungradedRows = teacherCourses.flatMap((course) => {
      const courseAssignments = assignmentsByCourse.get(course.courseId) || [];
      return courseAssignments
        .filter((a) => a.ungradedCount > 0)
        .map((a) => ({
          courseName: course.courseName,
          section: course.section,
          assignmentTitle: a.title,
          dueDateText: a.dueDateText,
          turnedInCount: a.turnedInCount,
          totalStudents: a.totalStudents,
          ungradedCount: a.ungradedCount,
        }));
    });

    exportTeacherUngradedToPDF({
      teacherName: teacher.teacherName,
      teacherEmail: teacher.teacherEmail,
      overallGradingRate: teacher.overallGradingRate,
      totalUngraded: teacher.totalUngraded,
      rows: ungradedRows,
    });
  };

  if (!isSyncing && summaries.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada data Teacher Grading Hub
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Klik tombol <strong>Sinkronkan Data</strong> di atas untuk memuat status penilaian guru.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama guru, email, mata pelajaran, atau nama tugas..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-slate-400 transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          {(['ALL', 'NEEDS_GRADING', 'CLEAR'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status === 'ALL'
                ? 'Semua'
                : status === 'CLEAR'
                ? 'Clear'
                : 'Perlu Nilai'}
            </button>
          ))}
        </div>
      </div>

      {/* Teachers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Guru</th>
                <th className="py-3 px-4 text-right">Tugas</th>
                <th className="py-3 px-4 text-right">Masuk</th>
                <th className="py-3 px-4 text-right">Dinilai</th>
                <th className="py-3 px-4 text-right">Belum Dinilai</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSummaries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                    Tidak ada data guru yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredSummaries.map((t) => {
                  const isExpanded = expandedTeacherId === t.teacherId;
                  const teacherCourses = coursesByTeacher.get(t.teacherId) || [];

                  return (
                    <React.Fragment key={t.teacherId}>
                      <tr
                        onClick={() =>
                          setExpandedTeacherId(isExpanded ? null : t.teacherId)
                        }
                        className={`transition-colors cursor-pointer ${
                          isExpanded ? 'bg-amber-50/50' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="text-slate-400 shrink-0">
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-amber-600" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-semibold text-slate-900 hover:text-amber-700 transition-colors">
                                  {t.teacherName}
                                </p>
                                <span
                                  className={`font-mono-tabular text-xs font-semibold px-2 py-0.5 rounded-md ${
                                    t.overallGradingRate === 100
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                                  }`}
                                >
                                  {t.overallGradingRate}%
                                </span>
                                <button
                                  type="button"
                                  disabled={t.totalUngraded === 0}
                                  onClick={(e) => handleExportTeacherUngradedPDF(e, t)}
                                  title={
                                    t.totalUngraded > 0
                                      ? `Cetak PDF tugas belum dinilai (${t.teacherName})`
                                      : 'Semua tugas sudah dinilai (Clear)'
                                  }
                                  aria-label={`Cetak PDF belum dinilai ${t.teacherName}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-md transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  <FileDown className="w-3.5 h-3.5" />
                                  <span>PDF</span>
                                </button>
                              </div>
                              <p className="text-xs text-slate-500">{t.teacherEmail}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                          {t.totalAssignments}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                          {t.totalTurnedIn}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700">
                          {t.totalGraded}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-amber-600">
                          {t.totalUngraded}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {t.status === 'CLEAR' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Clear
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Perlu Nilai
                            </span>
                          )}
                        </td>
                      </tr>

                      {/* Collapsible Menu: Classes + Assignment Names + Ungraded Student Count */}
                      <tr>
                        <td colSpan={6} className="p-0 border-0">
                          <div
                            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                              isExpanded
                                ? 'grid-rows-[1fr] opacity-100'
                                : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div className="bg-slate-50/90 border-t border-slate-200/80 px-4 sm:px-6 py-4 space-y-3">
                                <p className="text-xs font-semibold text-slate-600">
                                  Kelas & Daftar Tugas ({teacherCourses.length} kelas)
                                </p>

                                <div className="space-y-2.5">
                                  {teacherCourses.map((course) => {
                                    const courseAssignments =
                                      assignmentsByCourse.get(course.courseId) || [];
                                    const isCourseCollapsed = Boolean(
                                      collapsedCourseIds[course.id]
                                    );

                                    return (
                                      <div
                                        key={course.id}
                                        className="bg-white border border-slate-200 rounded-lg overflow-hidden"
                                      >
                                        {/* Collapsible Course Header */}
                                        <div
                                          onClick={() => toggleCourseCollapse(course.id)}
                                          className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50/60 hover:bg-slate-100/70 transition-colors cursor-pointer"
                                        >
                                          <div className="flex items-center gap-2 min-w-0 flex-1">
                                            <span className="text-slate-400 shrink-0">
                                              {isCourseCollapsed ? (
                                                <ChevronRight className="w-4 h-4" />
                                              ) : (
                                                <ChevronDown className="w-4 h-4 text-amber-600" />
                                              )}
                                            </span>
                                            <div className="min-w-0">
                                              <p className="font-semibold text-slate-900 truncate">
                                                {course.courseName}
                                              </p>
                                              <p className="text-slate-500 mt-0.5 font-mono-tabular">
                                                {course.section ? `${course.section} · ` : ''}
                                                {course.studentCount} siswa ·{' '}
                                                {course.totalAssignments} tugas ·{' '}
                                                <span className="text-amber-700 font-semibold">
                                                  {course.ungradedCount} belum dinilai
                                                </span>
                                              </p>
                                            </div>
                                          </div>

                                          <a
                                            href={course.courseLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={(e) => e.stopPropagation()}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFC800] hover:bg-[#eab800] text-slate-950 font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                                          >
                                            <span>Buka Kelas</span>
                                            <ExternalLink className="w-3.5 h-3.5" />
                                          </a>
                                        </div>

                                        {/* Collapsible Assignments List inside Course */}
                                        {!isCourseCollapsed && (
                                          <div className="border-t border-slate-200/80">
                                            {courseAssignments.length === 0 ? (
                                              <p className="px-4 py-3 text-xs text-slate-400">
                                                Belum ada tugas yang dipublikasikan pada kelas ini.
                                              </p>
                                            ) : (
                                              <table className="w-full text-left border-collapse text-xs">
                                                <thead>
                                                  <tr className="border-b border-slate-100 bg-white text-slate-500 font-medium">
                                                    <th className="py-2 px-4">Nama Tugas</th>
                                                    <th className="py-2 px-4 whitespace-nowrap">
                                                      Deadline
                                                    </th>
                                                    <th className="py-2 px-4 text-right whitespace-nowrap">
                                                      Terkumpul
                                                    </th>
                                                    <th className="py-2 px-4 text-right whitespace-nowrap">
                                                      Belum Dinilai
                                                    </th>
                                                  </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                  {courseAssignments.map((assignment) => (
                                                    <tr
                                                      key={assignment.id}
                                                      className="hover:bg-slate-50/70 transition-colors"
                                                    >
                                                      <td className="py-2 px-4">
                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                          <span className="font-medium text-slate-800 truncate">
                                                            {assignment.title}
                                                          </span>
                                                          {assignment.alternateLink && (
                                                            <a
                                                              href={assignment.alternateLink}
                                                              target="_blank"
                                                              rel="noopener noreferrer"
                                                              title="Buka tugas di Google Classroom"
                                                              onClick={(e) => e.stopPropagation()}
                                                              className="text-slate-400 hover:text-amber-700 shrink-0"
                                                            >
                                                              <ExternalLink className="w-3 h-3" />
                                                            </a>
                                                          )}
                                                        </div>
                                                      </td>
                                                      <td className="py-2 px-4 text-slate-500 font-mono-tabular whitespace-nowrap">
                                                        {assignment.dueDateText}
                                                      </td>
                                                      <td className="py-2 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                                                        {assignment.turnedInCount}/
                                                        {assignment.totalStudents}
                                                      </td>
                                                      <td className="py-2 px-4 text-right font-mono-tabular whitespace-nowrap">
                                                        {assignment.ungradedCount > 0 ? (
                                                          <span className="font-semibold text-amber-700">
                                                            {assignment.ungradedCount} siswa
                                                          </span>
                                                        ) : (
                                                          <span className="font-medium text-emerald-700">
                                                            0 (Clear)
                                                          </span>
                                                        )}
                                                      </td>
                                                    </tr>
                                                  ))}
                                                </tbody>
                                              </table>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
