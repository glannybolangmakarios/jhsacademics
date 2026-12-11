import React, { useEffect, useMemo, useState } from 'react';
import {
  RotateCcw,
  ExternalLink,
  FileText,
  ClipboardCheck,
  FileDown,
  FileSpreadsheet,
  Eye,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  AssignmentStatusKey,
  StudentAssignmentItem,
  StudentClearanceRecord,
} from '../types/classroom';
import { ExcelMultiSelect, MultiSelectOption } from './ExcelMultiSelect';
import { StudentDetailModal } from './StudentDetailModal';
import { StudentMonthlyReportModal } from './StudentMonthlyReportModal';
import { ClearanceChecklistModal } from './ClearanceChecklistModal';
import {
  ClearanceChecklistData,
  MonthlyReportData,
  exportMonthlyReportToDOCX,
  exportMonthlyReportToPDF,
  exportStudentClearanceToXLSX,
  inferSchoolLevel,
} from '../services/exporters';

interface StudentClearanceTabProps {
  records: StudentClearanceRecord[];
  isSyncing: boolean;
}

interface ClearanceDisplayRow {
  rowKey: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  className: string;
  subjectName: string;
  courseId: string;
  assignmentTitle: string;
  deadlineText: string;
  dueTimestamp: number | null;
  alternateLink: string;
  statusKey: AssignmentStatusKey;
  statusLabel: string;
  overallScore: number | null;
  isClearRow: boolean;
}

const STATUS_OPTIONS: { value: AssignmentStatusKey; label: string }[] = [
  { value: 'ASSIGNED', label: 'Ditugaskan / Assigned' },
  { value: 'MISSING', label: 'Missing' },
  { value: 'TURNED_IN', label: 'Diserahkan / Turned In' },
  { value: 'LATE', label: 'Terlambat / Late' },
  { value: 'GRADED', label: 'Sudah Dinilai / Graded' },
  { value: 'RETURNED', label: 'Dikembalikan / Returned' },
  { value: 'CLEAR', label: 'Sudah Clear' },
  { value: 'INCOMPLETE', label: 'Belum Selesai' },
];

const PAGE_SIZE = 25;

function getMonthKeyFromTs(ts: number | null): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthLabel(monthKey: string): string {
  if (!monthKey || monthKey === 'ALL') return 'Semua Bulan';
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function matchesDateFilters(
  assignment: StudentAssignmentItem,
  selectedMonth: string,
  monthMode: 'EXACT' | 'UP_TO',
  dateFrom: string,
  dateTo: string
): boolean {
  const refTs = assignment.dueTimestamp ?? assignment.creationTimestamp;
  if (selectedMonth !== 'ALL') {
    const mKey = getMonthKeyFromTs(refTs);
    if (!mKey) return false;
    if (monthMode === 'EXACT' && mKey !== selectedMonth) return false;
    if (monthMode === 'UP_TO' && mKey > selectedMonth) return false;
  }

  if (dateFrom) {
    const fromTs = new Date(`${dateFrom}T00:00:00`).getTime();
    if (!refTs || refTs < fromTs) return false;
  }

  if (dateTo) {
    const toTs = new Date(`${dateTo}T23:59:59`).getTime();
    if (!refTs || refTs > toTs) return false;
  }

  return true;
}

function matchesStatusFilter(
  statusKey: AssignmentStatusKey,
  isClearRow: boolean,
  selectedStatuses: string[]
): boolean {
  if (selectedStatuses.length === 0) return true;
  if (isClearRow) {
    return selectedStatuses.includes('CLEAR');
  }
  if (selectedStatuses.includes(statusKey)) return true;
  if (
    selectedStatuses.includes('INCOMPLETE') &&
    (statusKey === 'ASSIGNED' || statusKey === 'MISSING')
  ) {
    return true;
  }
  return false;
}

function getStatusBadgeClass(statusKey: AssignmentStatusKey): string {
  switch (statusKey) {
    case 'MISSING':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'ASSIGNED':
    case 'INCOMPLETE':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'LATE':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'TURNED_IN':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'GRADED':
    case 'RETURNED':
    case 'CLEAR':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const StudentClearanceTab: React.FC<StudentClearanceTabProps> = ({
  records,
  isSyncing,
}) => {
  // Filter States
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [monthMode, setMonthMode] = useState<'EXACT' | 'UP_TO'>('EXACT');
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // Modal States
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);
  const [showMonthlyReport, setShowMonthlyReport] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);

  // Build available options for Excel-style dropdowns
  const classOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      counts.set(r.className, (counts.get(r.className) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([value, count]) => ({ value, label: value, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [records]);

  const subjectOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      counts.set(r.subjectName, (counts.get(r.subjectName) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([value, count]) => ({ value, label: value, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [records]);

  const monthOptions: string[] = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      for (const a of r.assignments) {
        const key = getMonthKeyFromTs(a.dueTimestamp ?? a.creationTimestamp);
        if (key) set.add(key);
      }
    }
    return Array.from(set).sort().reverse();
  }, [records]);

  const studentOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; email: string }>();
    for (const r of records) {
      if (!map.has(r.studentId)) {
        map.set(r.studentId, {
          id: r.studentId,
          name: r.studentName,
          email: r.studentEmail,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [records]);

  // Build display rows: 1 row per incomplete assignment (or Clear row if tuntas)
  // If user explicitly filters completed statuses (TURNED_IN, LATE, GRADED, RETURNED), show those assignments too.
  const allCandidateRows = useMemo(() => {
    const includeCompleted = selectedStatuses.some((s) =>
      ['TURNED_IN', 'LATE', 'GRADED', 'RETURNED'].includes(s)
    );

    const rows: ClearanceDisplayRow[] = [];

    for (const rec of records) {
      if (selectedClasses.length > 0 && !selectedClasses.includes(rec.className)) {
        continue;
      }
      if (selectedSubjects.length > 0 && !selectedSubjects.includes(rec.subjectName)) {
        continue;
      }
      if (selectedStudentId && rec.studentId !== selectedStudentId) {
        continue;
      }

      const dateMatchedAssignments = rec.assignments.filter((a) =>
        matchesDateFilters(a, selectedMonth, monthMode, dateFrom, dateTo)
      );

      const targetAssignments = includeCompleted
        ? dateMatchedAssignments
        : dateMatchedAssignments.filter((a) => !a.isCompleted);

      if (targetAssignments.length === 0) {
        // Student is Clear for this subject under current date filters
        if (!includeCompleted) {
          rows.push({
            rowKey: `${rec.id}_CLEAR`,
            studentId: rec.studentId,
            studentName: rec.studentName,
            studentEmail: rec.studentEmail,
            className: rec.className,
            subjectName: rec.subjectName,
            courseId: rec.courseId,
            assignmentTitle: 'Semua tugas tuntas (Clear)',
            deadlineText: '—',
            dueTimestamp: null,
            alternateLink: '',
            statusKey: 'CLEAR',
            statusLabel: 'Sudah Clear',
            overallScore: rec.overallScore,
            isClearRow: true,
          });
        }
      } else {
        for (const a of targetAssignments) {
          rows.push({
            rowKey: `${rec.id}_${a.courseWorkId}`,
            studentId: rec.studentId,
            studentName: rec.studentName,
            studentEmail: rec.studentEmail,
            className: rec.className,
            subjectName: rec.subjectName,
            courseId: rec.courseId,
            assignmentTitle: a.title,
            deadlineText: a.dueDateText,
            dueTimestamp: a.dueTimestamp,
            alternateLink: a.alternateLink,
            statusKey: a.statusKey,
            statusLabel: a.statusLabel,
            overallScore: rec.overallScore,
            isClearRow: false,
          });
        }
      }
    }

    return rows;
  }, [
    records,
    selectedClasses,
    selectedSubjects,
    selectedStudentId,
    selectedMonth,
    monthMode,
    dateFrom,
    dateTo,
    selectedStatuses,
  ]);

  // Status option counts
  const statusSelectOptions: MultiSelectOption[] = useMemo(() => {
    return STATUS_OPTIONS.map((opt) => {
      let count = 0;
      for (const r of records) {
        if (opt.value === 'CLEAR') {
          if (r.status === 'CLEAR') count += 1;
        } else if (opt.value === 'INCOMPLETE') {
          count += r.assignments.filter((a) => !a.isCompleted).length;
        } else {
          count += r.assignments.filter((a) => a.statusKey === opt.value).length;
        }
      }
      return { value: opt.value, label: opt.label, count };
    });
  }, [records]);

  const filteredRows = useMemo(() => {
    return allCandidateRows.filter((row) => {
      if (!matchesStatusFilter(row.statusKey, row.isClearRow, selectedStatuses)) {
        return false;
      }
      return true;
    });
  }, [allCandidateRows, selectedStatuses]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [
    selectedClasses,
    selectedSubjects,
    selectedMonth,
    monthMode,
    selectedStatuses,
    selectedStudentId,
    dateFrom,
    dateTo,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, page]);

  const hasActiveFilters =
    selectedClasses.length > 0 ||
    selectedSubjects.length > 0 ||
    selectedMonth !== 'ALL' ||
    selectedStatuses.length > 0 ||
    selectedStudentId !== '' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetAllFilters = () => {
    setSelectedClasses([]);
    setSelectedSubjects([]);
    setSelectedMonth('ALL');
    setMonthMode('EXACT');
    setSelectedStatuses([]);
    setSelectedStudentId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  // Selected student data for Report & Checklist
  const activeStudentRecords = useMemo(() => {
    if (!selectedStudentId) return [];
    return records.filter((r) => r.studentId === selectedStudentId);
  }, [records, selectedStudentId]);

  const monthlyReportData: MonthlyReportData | null = useMemo(() => {
    if (activeStudentRecords.length === 0) return null;
    const first = activeStudentRecords[0];
    const schoolLevel = inferSchoolLevel(
      `${first.className} ${first.subjectName}`
    );
    const monthLabel = formatMonthLabel(selectedMonth);

    const rows = activeStudentRecords
      .slice()
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName))
      .map((rec, idx) => {
        const periodAssignments = rec.assignments.filter((a) =>
          matchesDateFilters(a, selectedMonth, monthMode, dateFrom, dateTo)
        );
        const missing = periodAssignments
          .filter((a) => !a.isCompleted)
          .map((a) => `${a.title} (${a.dueDateText})`);

        return {
          no: idx + 1,
          subject: rec.subjectName,
          overallScore: rec.overallScore !== null ? `${rec.overallScore}%` : '—',
          missingAssignments: missing,
        };
      });

    return {
      schoolLevel,
      studentName: first.studentName,
      studentEmail: first.studentEmail,
      className: first.className,
      monthLabel,
      rows,
    };
  }, [activeStudentRecords, selectedMonth, monthMode, dateFrom, dateTo]);

  const checklistData: ClearanceChecklistData | null = useMemo(() => {
    if (activeStudentRecords.length === 0) return null;
    const first = activeStudentRecords[0];
    const monthLabel = formatMonthLabel(selectedMonth);

    const items: {
      subject: string;
      description: string;
      deadline: string;
      sortTs: number;
    }[] = [];

    for (const rec of activeStudentRecords) {
      const periodAssignments = rec.assignments.filter((a) =>
        matchesDateFilters(a, selectedMonth, monthMode, dateFrom, dateTo)
      );
      for (const a of periodAssignments) {
        items.push({
          subject: rec.subjectName,
          description: a.title,
          deadline: a.dueDateText,
          sortTs: a.dueTimestamp ?? Number.MAX_SAFE_INTEGER,
        });
      }
    }

    // Sort by deadline ascending (earliest -> latest)
    items.sort((a, b) => a.sortTs - b.sortTs || a.subject.localeCompare(b.subject));

    return {
      studentName: first.studentName,
      className: first.className,
      monthLabel,
      rows: items.map((item, idx) => ({
        no: idx + 1,
        subject: item.subject,
        description: item.description,
        deadline: item.deadline,
      })),
    };
  }, [activeStudentRecords, selectedMonth, monthMode, dateFrom, dateTo]);

  const detailStudentRecords = useMemo(() => {
    if (!detailStudentId) return [];
    return records.filter((r) => r.studentId === detailStudentId);
  }, [records, detailStudentId]);

  const handleExportExcel = () => {
    const exportRows = filteredRows.map((r) => ({
      studentName: r.studentName,
      studentEmail: r.studentEmail,
      className: r.className,
      subjectName: r.subjectName,
      assignmentTitle: r.assignmentTitle,
      deadline: r.deadlineText,
      status: r.statusLabel,
      overallScore: r.overallScore !== null ? `${r.overallScore}%` : '—',
    }));
    const label = selectedStudentId
      ? activeStudentRecords[0]?.studentName || 'Siswa'
      : formatMonthLabel(selectedMonth);
    exportStudentClearanceToXLSX(exportRows, label);
  };

  if (!isSyncing && records.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada data Student Clearance
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Klik tombol <strong>Sinkronkan Data</strong> di atas untuk mengambil data siswa dari Google Classroom.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5 no-print">
        {/* 1. Top Filter Row (4 Columns) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Col 1: Filter Kelas */}
          <ExcelMultiSelect
            label="Filter Kelas"
            placeholder="Semua Kelas"
            options={classOptions}
            selected={selectedClasses}
            onChange={setSelectedClasses}
          />

          {/* Col 2: Filter Mata Pelajaran */}
          <ExcelMultiSelect
            label="Filter Mata Pelajaran"
            placeholder="Semua Mata Pelajaran"
            options={subjectOptions}
            selected={selectedSubjects}
            onChange={setSelectedSubjects}
          />

          {/* Col 3: Bulan Tugas + Toggle Mode */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-slate-500">
                Bulan Tugas
              </label>
              <div className="inline-flex items-center bg-slate-100 rounded p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setMonthMode('EXACT')}
                  className={`px-1.5 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                    monthMode === 'EXACT'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Tepat Bulan
                </button>
                <button
                  type="button"
                  onClick={() => setMonthMode('UP_TO')}
                  className={`px-1.5 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                    monthMode === 'UP_TO'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  s/d Bulan
                </button>
              </div>
            </div>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:bg-white focus:border-slate-400"
            >
              <option value="ALL">Semua Bulan</option>
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>

          {/* Col 4: Filter Status Tugas */}
          <ExcelMultiSelect
            label="Filter Status Tugas"
            placeholder="Semua Status"
            options={statusSelectOptions}
            selected={selectedStatuses}
            onChange={setSelectedStatuses}
          />
        </div>

        {/* 3. Second Row: Single-Student Selector + Action Buttons | Date From | Date To */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1 border-t border-slate-100 items-end">
          {/* Student Selector + Action Buttons */}
          <div className="lg:col-span-8 space-y-2">
            <label className="block text-[11px] font-semibold text-slate-500">
              Pemilih Nama Siswa & Aksi Rapor / Checklist
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="min-w-[210px] flex-1 px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-slate-400"
              >
                <option value="">— Pilih Satu Siswa ({studentOptions.length}) —</option>
                {studentOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.email})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!monthlyReportData}
                  onClick={() => setShowMonthlyReport(true)}
                  title="Pratinjau Rapor"
                  aria-label="Pratinjau Rapor"
                  className="inline-flex items-center justify-center p-2.5 bg-[#FFC800] hover:bg-[#eab800] text-slate-950 rounded-lg transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Eye className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  disabled={!checklistData}
                  onClick={() => setShowChecklist(true)}
                  title="Clearance Checklist"
                  aria-label="Clearance Checklist"
                  className="inline-flex items-center justify-center p-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <ClipboardCheck className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  disabled={!monthlyReportData}
                  onClick={() =>
                    monthlyReportData && exportMonthlyReportToPDF(monthlyReportData)
                  }
                  title="Export to PDF"
                  aria-label="Export to PDF"
                  className="inline-flex items-center justify-center p-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <FileDown className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  disabled={!monthlyReportData}
                  onClick={() =>
                    monthlyReportData && exportMonthlyReportToDOCX(monthlyReportData)
                  }
                  title="Export to Docs (.docx)"
                  aria-label="Export to Docs (.docx)"
                  className="inline-flex items-center justify-center p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <FileText className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  disabled={filteredRows.length === 0}
                  onClick={handleExportExcel}
                  title="Export to Excel (.xlsx)"
                  aria-label="Export to Excel (.xlsx)"
                  className="inline-flex items-center justify-center p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <FileSpreadsheet className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Date Range: Dari */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Rentang Waktu: Dari
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:bg-white focus:border-slate-400"
            />
          </div>

          {/* Date Range: Ke */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Rentang Waktu: Ke
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:bg-white focus:border-slate-400"
            />
          </div>
        </div>

        {/* Reset All Filters Button */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500 font-mono-tabular">
              Menampilkan {filteredRows.length} baris
            </span>
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Semua Filter</span>
            </button>
          </div>
        )}
      </div>

      {/* Data Table (1 row per incomplete assignment or Clear status) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Siswa</th>
                <th className="py-3 px-4">Kelas & Mapel</th>
                <th className="py-3 px-4">Tugas</th>
                <th className="py-3 px-4 whitespace-nowrap">Deadline</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Overall Score</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-500">
                    Tidak ada data Student Clearance yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => (
                  <tr
                    key={row.rowKey}
                    onClick={() => setDetailStudentId(row.studentId)}
                    className="hover:bg-amber-50/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{row.studentName}</p>
                      <p className="text-xs text-slate-500">{row.studentEmail}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{row.subjectName}</p>
                      <p className="text-xs text-slate-500">{row.className}</p>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p
                        className={`text-xs sm:text-sm truncate ${
                          row.isClearRow
                            ? 'text-emerald-700 font-medium'
                            : 'text-slate-900 font-medium'
                        }`}
                      >
                        {row.assignmentTitle}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-600 whitespace-nowrap">
                      {row.deadlineText}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border ${getStatusBadgeClass(
                          row.statusKey
                        )}`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-800">
                      {row.overallScore !== null ? `${row.overallScore}%` : '—'}
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        {row.alternateLink && (
                          <a
                            href={row.alternateLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Buka di Google Classroom"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-950"
                          >
                            <span>Classroom</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailStudentId(row.studentId)}
                          className="px-2 py-1 text-xs font-semibold text-slate-700 hover:text-slate-950 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredRows.length > PAGE_SIZE && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between gap-3 text-xs text-slate-600">
            <span className="font-mono-tabular">
              Halaman {page} dari {totalPages} · Total {filteredRows.length} baris
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {detailStudentId && detailStudentRecords.length > 0 && (
        <StudentDetailModal
          studentName={detailStudentRecords[0].studentName}
          studentEmail={detailStudentRecords[0].studentEmail}
          records={detailStudentRecords}
          onClose={() => setDetailStudentId(null)}
        />
      )}

      {showMonthlyReport && monthlyReportData && (
        <StudentMonthlyReportModal
          data={monthlyReportData}
          onClose={() => setShowMonthlyReport(false)}
        />
      )}

      {showChecklist && checklistData && (
        <ClearanceChecklistModal
          data={checklistData}
          onClose={() => setShowChecklist(false)}
        />
      )}
    </div>
  );
};
