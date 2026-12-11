import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  FileDown,
  FileText,
  FileSpreadsheet,
  Printer,
  X,
  ChevronDown,
  Check,
  ArrowDownUp,
  ExternalLink,
} from 'lucide-react';
import { StudentClearanceRecord } from '../types/classroom';
import {
  AssignmentTrackerExportData,
  exportAssignmentTrackerToDOCX,
  exportAssignmentTrackerToPDF,
  exportAssignmentTrackerToXLSX,
} from '../services/exporters';

interface AssignmentTrackerTabProps {
  studentRecords: StudentClearanceRecord[];
  isSyncing: boolean;
}

type TrackerStatusKey = 'BELUM_DIKERJAKAN' | 'DISERAHKAN' | 'DINILAI' | 'TERLAMBAT';

interface TrackerRow {
  id: string;
  subject: string;
  title: string;
  description: string;
  alternateLink: string;
  deadlineDate: string;
  deadlineTime: string;
  dueTimestamp: number | null;
  statusKey: TrackerStatusKey;
  statusLabel: string;
  statusTextForExport: string;
}

const TRACKER_STATUS_OPTIONS: { key: TrackerStatusKey; label: string }[] = [
  { key: 'BELUM_DIKERJAKAN', label: 'Belum Dikerjakan' },
  { key: 'DISERAHKAN', label: 'Diserahkan' },
  { key: 'DINILAI', label: 'Dinilai' },
  { key: 'TERLAMBAT', label: 'Terlambat' },
];

function splitDeadline(ts: number | null): { date: string; time: string } {
  if (!ts) {
    return { date: '—', time: '—' };
  }
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) {
    return { date: '—', time: '—' };
  }
  const date = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const time = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return { date, time };
}

function getStatusBadgeClass(key: TrackerStatusKey): string {
  switch (key) {
    case 'BELUM_DIKERJAKAN':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'TERLAMBAT':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'DISERAHKAN':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'DINILAI':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export const AssignmentTrackerTab: React.FC<AssignmentTrackerTabProps> = ({
  studentRecords,
  isSyncing,
}) => {
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'THIS_MONTH'>('ALL');
  const [selectedStatuses, setSelectedStatuses] = useState<TrackerStatusKey[]>([
    'BELUM_DIKERJAKAN',
    'DISERAHKAN',
    'DINILAI',
    'TERLAMBAT',
  ]);
  const [sortOrder, setSortOrder] = useState<'RECENT' | 'OLDEST'>('RECENT');
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setStatusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const classOptions = useMemo(() => {
    return Array.from(new Set(studentRecords.map((r) => r.className))).sort();
  }, [studentRecords]);

  const studentOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; className: string }>();
    for (const r of studentRecords) {
      if (selectedClass !== 'ALL' && r.className !== selectedClass) continue;
      if (!map.has(r.studentId)) {
        map.set(r.studentId, {
          id: r.studentId,
          name: r.studentName,
          className: r.className,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [studentRecords, selectedClass]);

  // Auto-select first student if none selected or not in current class
  useEffect(() => {
    if (studentOptions.length === 0) {
      setSelectedStudentId('');
      return;
    }
    if (!studentOptions.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(studentOptions[0].id);
    }
  }, [studentOptions, selectedStudentId]);

  const activeStudent = useMemo(() => {
    return studentOptions.find((s) => s.id === selectedStudentId) || null;
  }, [studentOptions, selectedStudentId]);

  // All assignments for the selected student (before status filter, after date filter)
  const dateFilteredRows = useMemo(() => {
    if (!selectedStudentId) return [];
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    const rows: TrackerRow[] = [];
    for (const rec of studentRecords) {
      if (rec.studentId !== selectedStudentId) continue;
      if (selectedClass !== 'ALL' && rec.className !== selectedClass) continue;

      for (const a of rec.assignments) {
        const refTs = a.dueTimestamp ?? a.creationTimestamp;
        if (dateFilter === 'THIS_MONTH') {
          if (!refTs) continue;
          const d = new Date(refTs);
          if (d.getFullYear() !== curYear || d.getMonth() !== curMonth) continue;
        }

        let statusKey: TrackerStatusKey = 'BELUM_DIKERJAKAN';
        let statusLabel = 'Belum Dikerjakan';
        let statusTextForExport = 'Belum Dikerjakan';

        if (a.isGraded || a.isReturned) {
          statusKey = 'DINILAI';
          const scoreStr =
            a.assignedGrade !== null
              ? a.maxPoints
                ? `${a.assignedGrade}/${a.maxPoints}`
                : `${a.assignedGrade}`
              : '';
          statusLabel = scoreStr ? `Dinilai (${scoreStr})` : 'Dinilai';
          statusTextForExport = statusLabel;
        } else if (a.late && a.isCompleted) {
          statusKey = 'TERLAMBAT';
          statusLabel = 'Terlambat';
          statusTextForExport = 'Terlambat';
        } else if (a.isCompleted) {
          statusKey = 'DISERAHKAN';
          statusLabel = 'Diserahkan';
          statusTextForExport = 'Diserahkan';
        } else {
          statusKey = 'BELUM_DIKERJAKAN';
          statusLabel = 'Belum Dikerjakan';
          statusTextForExport = 'Belum Dikerjakan';
        }

        const { date, time } = splitDeadline(a.dueTimestamp);
        rows.push({
          id: `${rec.courseId}_${a.courseWorkId}`,
          subject: rec.subjectName,
          title: a.title,
          description: a.description.slice(0, 140),
          alternateLink: a.alternateLink,
          deadlineDate: date,
          deadlineTime: time,
          dueTimestamp: a.dueTimestamp,
          statusKey,
          statusLabel,
          statusTextForExport,
        });
      }
    }

    return rows;
  }, [studentRecords, selectedStudentId, selectedClass, dateFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<TrackerStatusKey, number> = {
      BELUM_DIKERJAKAN: 0,
      DISERAHKAN: 0,
      DINILAI: 0,
      TERLAMBAT: 0,
    };
    for (const r of dateFilteredRows) {
      counts[r.statusKey] += 1;
    }
    return counts;
  }, [dateFilteredRows]);

  const displayedRows = useMemo(() => {
    const filtered = dateFilteredRows.filter((r) =>
      selectedStatuses.includes(r.statusKey)
    );

    return filtered.sort((a, b) => {
      const tsA = a.dueTimestamp ?? (sortOrder === 'RECENT' ? -Infinity : Infinity);
      const tsB = b.dueTimestamp ?? (sortOrder === 'RECENT' ? -Infinity : Infinity);
      if (sortOrder === 'RECENT') {
        return tsB - tsA;
      }
      return tsA - tsB;
    });
  }, [dateFilteredRows, selectedStatuses, sortOrder]);

  const allStatusesSelected =
    selectedStatuses.length === TRACKER_STATUS_OPTIONS.length;

  const toggleAllStatuses = () => {
    if (allStatusesSelected) {
      setSelectedStatuses([]);
    } else {
      setSelectedStatuses(TRACKER_STATUS_OPTIONS.map((o) => o.key));
    }
  };

  const toggleStatus = (key: TrackerStatusKey) => {
    if (selectedStatuses.includes(key)) {
      setSelectedStatuses(selectedStatuses.filter((k) => k !== key));
    } else {
      setSelectedStatuses([...selectedStatuses, key]);
    }
  };

  const exportData: AssignmentTrackerExportData = useMemo(
    () => ({
      studentName: activeStudent?.name || 'Siswa',
      className: activeStudent?.className || '',
      rows: displayedRows.map((r) => ({
        subject: r.subject,
        title: r.title,
        description: r.description,
        deadlineDate: r.deadlineDate,
        deadlineTime: r.deadlineTime,
        statusText: r.statusTextForExport,
      })),
    }),
    [activeStudent, displayedRows]
  );

  if (!isSyncing && studentRecords.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada data Classroom Assignment Tracker
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Klik tombol <strong>Sinkronkan Data</strong> di atas untuk memuat daftar tugas siswa.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6 print-only-container">
      {/* BAGIAN 1: Header, Identitas Siswa & 4 Tombol Aksi Ikon (Tanpa Teks) */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-2.5">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
            Classroom Assignment Tracker
          </h1>

          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <span className="font-semibold text-slate-700">
              Name:{' '}
              <span className="text-slate-950 font-bold">
                {activeStudent?.name || '—'}
              </span>
            </span>

            <div className="no-print flex flex-wrap items-center gap-2">
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                aria-label="Pilih Kelas"
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:bg-white focus:border-slate-400"
              >
                <option value="ALL">Semua Kelas</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                aria-label="Pilih Nama Siswa"
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-slate-400 min-w-[200px]"
              >
                {studentOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 4 Tombol Ikon Besar Tanpa Teks */}
        <div className="no-print flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!activeStudent}
            onClick={() => setShowPreview(true)}
            title="Preview"
            aria-label="Preview"
            className="inline-flex items-center justify-center p-2.5 bg-[#FFC800] hover:bg-[#eab800] text-slate-950 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Eye className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={!activeStudent}
            onClick={() => exportAssignmentTrackerToPDF(exportData)}
            title="Export as PDF"
            aria-label="Export as PDF"
            className="inline-flex items-center justify-center p-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <FileDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={!activeStudent}
            onClick={() => exportAssignmentTrackerToDOCX(exportData)}
            title="Export as Docs (.docx)"
            aria-label="Export as Docs (.docx)"
            className="inline-flex items-center justify-center p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <FileText className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={!activeStudent}
            onClick={() => exportAssignmentTrackerToXLSX(exportData)}
            title="Export as Excel (.xlsx)"
            aria-label="Export as Excel (.xlsx)"
            className="inline-flex items-center justify-center p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* BAGIAN 2: Baris Filter & Urutan */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Date Toggle: All / This Month */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Date:</span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setDateFilter('ALL')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  dateFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('THIS_MONTH')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  dateFilter === 'THIS_MONTH'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                This Month
              </button>
            </div>
          </div>

          {/* Assignment Status Multi-Select Checkbox Dropdown */}
          <div ref={statusMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setStatusMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-white border border-slate-200 rounded-lg text-slate-800 transition-colors cursor-pointer"
            >
              <span>Assignment Status</span>
              <span className="font-mono-tabular text-[11px] px-1.5 py-0.5 rounded bg-[#FFC800] text-slate-950 font-bold">
                {allStatusesSelected ? 'All' : selectedStatuses.length}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  statusMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {statusMenuOpen && (
              <div className="absolute left-0 mt-1.5 z-40 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-2 space-y-1">
                {/* Master Checkbox */}
                <button
                  type="button"
                  onClick={toggleAllStatuses}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold text-slate-900 hover:bg-slate-50 border-b border-slate-100 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        allStatusesSelected
                          ? 'bg-[#FFC800] border-[#FFC800] text-slate-950'
                          : 'bg-white border-slate-300'
                      }`}
                    >
                      {allStatusesSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span>Semua Status (All)</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-500">
                    {dateFilteredRows.length}
                  </span>
                </button>

                {TRACKER_STATUS_OPTIONS.map((opt) => {
                  const checked = selectedStatuses.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => toggleStatus(opt.key)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            checked
                              ? 'bg-[#FFC800] border-[#FFC800] text-slate-950'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span className={checked ? 'font-semibold text-slate-900' : ''}>
                          {opt.label}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {statusCounts[opt.key]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Deadline Sort Toggle */}
        <button
          type="button"
          onClick={() =>
            setSortOrder((prev) => (prev === 'RECENT' ? 'OLDEST' : 'RECENT'))
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-white border border-slate-200 rounded-lg text-slate-800 transition-colors cursor-pointer"
        >
          <ArrowDownUp className="w-3.5 h-3.5 text-slate-500" />
          <span>
            {sortOrder === 'RECENT'
              ? 'Paling Recent (Terdekat → Lama)'
              : 'Paling Lama (Terjauh → Recent)'}
          </span>
        </button>
      </div>

      {/* BAGIAN 3: Tabel 7 Kolom + Area Tanda Tangan */}
      <div className="space-y-8">
        <div className="overflow-x-auto border border-slate-300 rounded-xl print:rounded-none print:border-slate-400">
          <table className="w-full text-left border-collapse print-repeat-header">
            <thead>
              <tr className="bg-slate-800 text-white text-xs font-semibold">
                <th className="py-3 px-3 border-r border-slate-700 w-36">Subject</th>
                <th className="py-3 px-3 border-r border-slate-700">Description</th>
                <th className="py-3 px-3 border-r border-slate-700 text-center whitespace-nowrap w-28">
                  Deadline Tanggal
                </th>
                <th className="py-3 px-3 border-r border-slate-700 text-center whitespace-nowrap w-24">
                  Deadline Waktu
                </th>
                <th className="py-3 px-3 border-r border-slate-700 text-center whitespace-nowrap w-32">
                  Assignment Status
                </th>
                <th className="py-3 px-3 border-r border-slate-700 text-center w-28">
                  Paraf Guru Mata Pelajaran
                </th>
                <th className="py-3 px-3 text-center w-24">Paraf Orangtua</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    Tidak ada tugas untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => (
                  <tr key={row.id} className="align-top hover:bg-slate-50/70">
                    <td className="py-3 px-3 border-r border-slate-200 font-semibold text-slate-900">
                      {row.subject}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200">
                      <p className="font-semibold text-slate-900">{row.title}</p>
                      {row.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {row.description}
                        </p>
                      )}
                      {row.alternateLink && (
                        <a
                          href={row.alternateLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="no-print inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:text-amber-950 mt-1"
                        >
                          <span>Buka di Google Classroom</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200 text-center font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {row.deadlineDate}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200 text-center font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {row.deadlineTime}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border ${getStatusBadgeClass(
                          row.statusKey
                        )}`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>
                    <td className="py-3 px-3 border-r border-slate-200 h-12"></td>
                    <td className="py-3 px-3 h-12"></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Area Tanda Tangan */}
        <div className="grid grid-cols-2 gap-8 pt-6 pb-2 text-center text-xs sm:text-sm">
          <div>
            <p className="font-medium text-slate-700">Student Signature</p>
            <div className="h-16" />
            <div className="w-48 mx-auto border-b border-slate-400" />
            <p className="mt-1.5 font-semibold text-slate-900">
              {activeStudent?.name || ''}
            </p>
          </div>
          <div>
            <p className="font-medium text-slate-700">Homeroom Teacher Signature</p>
            <div className="h-16" />
            <div className="w-48 mx-auto border-b border-slate-400" />
          </div>
        </div>
      </div>

      {/* Modal Preview A4 Portrait (Toolbar Ikon Tanpa Teks) */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl w-full max-w-[820px] max-h-[92vh] flex flex-col shadow-2xl overflow-hidden print-only-container print:max-h-none">
            {/* Icon-Only Toolbar */}
            <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-900">
                Classroom Assignment Tracker (A4 Portrait)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print (A4)"
                  aria-label="Print (A4)"
                  className="p-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => exportAssignmentTrackerToPDF(exportData)}
                  title="Export as PDF"
                  aria-label="Export as PDF"
                  className="p-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => exportAssignmentTrackerToDOCX(exportData)}
                  title="Export as Docs (.docx)"
                  aria-label="Export as Docs (.docx)"
                  className="p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => exportAssignmentTrackerToXLSX(exportData)}
                  title="Export as Excel (.xlsx)"
                  aria-label="Export as Excel (.xlsx)"
                  className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  title="Tutup"
                  aria-label="Tutup"
                  className="p-2.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* A4 Preview Body (No Classroom Links) */}
            <div className="p-6 sm:p-8 overflow-y-auto print:overflow-visible print:p-0 space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Classroom Assignment Tracker
                </h2>
                <p className="text-sm text-slate-700 mt-1">
                  <strong>Name:</strong> {activeStudent?.name}
                  {activeStudent?.className ? ` (${activeStudent.className})` : ''}
                </p>
              </div>

              <table className="w-full border-collapse border border-slate-400 text-xs print-repeat-header">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="border border-slate-400 py-2 px-2 text-left">Subject</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">Description</th>
                    <th className="border border-slate-400 py-2 px-2 text-center">Deadline Tanggal</th>
                    <th className="border border-slate-400 py-2 px-2 text-center">Deadline Waktu</th>
                    <th className="border border-slate-400 py-2 px-2 text-center">Assignment Status</th>
                    <th className="border border-slate-400 py-2 px-2 text-center">Paraf Guru Mata Pelajaran</th>
                    <th className="border border-slate-400 py-2 px-2 text-center">Paraf Orangtua</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedRows.map((row) => (
                    <tr key={row.id} className="align-top">
                      <td className="border border-slate-400 py-2 px-2 font-semibold text-slate-900">
                        {row.subject}
                      </td>
                      <td className="border border-slate-400 py-2 px-2">
                        <p className="font-semibold text-slate-900">{row.title}</p>
                        {row.description && (
                          <p className="text-[11px] text-slate-600 mt-0.5">{row.description}</p>
                        )}
                      </td>
                      <td className="border border-slate-400 py-2 px-2 text-center font-mono-tabular whitespace-nowrap">
                        {row.deadlineDate}
                      </td>
                      <td className="border border-slate-400 py-2 px-2 text-center font-mono-tabular whitespace-nowrap">
                        {row.deadlineTime}
                      </td>
                      <td className="border border-slate-400 py-2 px-2 text-center font-semibold">
                        {row.statusLabel}
                      </td>
                      <td className="border border-slate-400 py-2 px-2 h-10"></td>
                      <td className="border border-slate-400 py-2 px-2 h-10"></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs">
                <div>
                  <p className="font-medium text-slate-700">Student Signature</p>
                  <div className="h-14" />
                  <div className="w-44 mx-auto border-b border-slate-400" />
                  <p className="mt-1 font-semibold text-slate-900">
                    {activeStudent?.name}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-slate-700">Homeroom Teacher Signature</p>
                  <div className="h-14" />
                  <div className="w-44 mx-auto border-b border-slate-400" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
