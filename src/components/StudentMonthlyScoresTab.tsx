import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileDown,
  FolderDown,
  Loader2,
} from 'lucide-react';
import {
  GoogleUserProfile,
  StudentAssignmentItem,
  StudentClearanceRecord,
} from '../types/classroom';
import {
  StudentProgressiveScoreReportData,
  exportBulkClassProgressiveScoresToZIP,
  exportStudentProgressiveScoreToPDF,
  inferSchoolLevel,
} from '../services/exporters';

interface StudentMonthlyScoresTabProps {
  user: GoogleUserProfile;
  records: StudentClearanceRecord[];
  isSyncing: boolean;
  isStudentAccount: boolean;
}

interface ProgressiveMonthCell {
  monthKey: string;
  progressiveAverage: number | null;
  cumulativeGradedCount: number;
  cumulativeTotalAssignments: number;
  cumulativeEarnedPoints: number;
  cumulativePossiblePoints: number;
  monthAssignments: StudentAssignmentItem[];
  monthGradedCount: number;
}

interface SubjectProgressiveRow {
  courseId: string;
  subjectName: string;
  section: string;
  className: string;
  primaryTeacherName: string;
  finalProgressiveAverage: number | null;
  totalGradedUpToTarget: number;
  totalAssignmentsUpToTarget: number;
  byMonth: Map<string, ProgressiveMonthCell>;
}

interface ComputedProgressiveSummary {
  subjectRows: SubjectProgressiveRow[];
  monthProgressiveAverages: Map<string, number | null>;
  targetMonthKey: string | null;
  targetOverallAvg: number | null;
  targetGraded: number;
  targetTotal: number;
}

function getMonthKey(ts: number | null): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthShort(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
}

function formatMonthNameOnly(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'short' });
}

function formatMonthLong(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function getScoreTextColor(score: number | null): string {
  if (score === null) return 'text-slate-400';
  if (score >= 85) return 'text-emerald-700';
  if (score >= 70) return 'text-slate-900';
  return 'text-red-600';
}

function computeProgressiveForStudent(
  studentRecs: StudentClearanceRecord[],
  monthsFromStart: string[],
  visibleMonths: string[],
  effectiveStartMonth: string
): ComputedProgressiveSummary {
  const targetMonthKey =
    visibleMonths.length > 0 ? visibleMonths[visibleMonths.length - 1] : null;

  const subjectRows: SubjectProgressiveRow[] = studentRecs.map((rec) => {
    const monthBuckets = new Map<string, StudentAssignmentItem[]>();

    for (const a of rec.assignments) {
      const mKey = getMonthKey(a.dueTimestamp ?? a.creationTimestamp);
      if (!mKey || (effectiveStartMonth && mKey < effectiveStartMonth)) continue;
      const arr = monthBuckets.get(mKey) || [];
      arr.push(a);
      monthBuckets.set(mKey, arr);
    }

    const byMonth = new Map<string, ProgressiveMonthCell>();
    let cumEarned = 0;
    let cumPossible = 0;
    let cumGraded = 0;
    let cumTotal = 0;

    for (const mKey of monthsFromStart) {
      const items = monthBuckets.get(mKey) || [];
      let monthGraded = 0;

      for (const item of items) {
        cumTotal += 1;
        if (
          item.assignedGrade !== null &&
          item.maxPoints !== null &&
          item.maxPoints > 0
        ) {
          cumEarned += item.assignedGrade;
          cumPossible += item.maxPoints;
          cumGraded += 1;
          monthGraded += 1;
        }
      }

      const sortedItems = items
        .slice()
        .sort(
          (a, b) =>
            (a.dueTimestamp ?? a.creationTimestamp ?? 0) -
            (b.dueTimestamp ?? b.creationTimestamp ?? 0)
        );

      byMonth.set(mKey, {
        monthKey: mKey,
        progressiveAverage:
          cumPossible > 0 ? Math.round((cumEarned / cumPossible) * 100) : null,
        cumulativeGradedCount: cumGraded,
        cumulativeTotalAssignments: cumTotal,
        cumulativeEarnedPoints: cumEarned,
        cumulativePossiblePoints: cumPossible,
        monthAssignments: sortedItems,
        monthGradedCount: monthGraded,
      });
    }

    const targetCell = targetMonthKey ? byMonth.get(targetMonthKey) : undefined;

    return {
      courseId: rec.courseId,
      subjectName: rec.subjectName,
      section: rec.section || rec.className,
      className: rec.className,
      primaryTeacherName: rec.primaryTeacherName,
      finalProgressiveAverage: targetCell?.progressiveAverage ?? null,
      totalGradedUpToTarget: targetCell?.cumulativeGradedCount ?? 0,
      totalAssignmentsUpToTarget: targetCell?.cumulativeTotalAssignments ?? 0,
      byMonth,
    };
  });

  const monthProgressiveAverages = new Map<string, number | null>();
  for (const mKey of monthsFromStart) {
    let mCumEarned = 0;
    let mCumPossible = 0;
    for (const row of subjectRows) {
      const cell = row.byMonth.get(mKey);
      if (!cell) continue;
      mCumEarned += cell.cumulativeEarnedPoints;
      mCumPossible += cell.cumulativePossiblePoints;
    }
    monthProgressiveAverages.set(
      mKey,
      mCumPossible > 0 ? Math.round((mCumEarned / mCumPossible) * 100) : null
    );
  }

  const targetOverallAvg = targetMonthKey
    ? monthProgressiveAverages.get(targetMonthKey) ?? null
    : null;

  let targetGraded = 0;
  let targetTotal = 0;
  if (targetMonthKey) {
    for (const row of subjectRows) {
      const cell = row.byMonth.get(targetMonthKey);
      if (cell) {
        targetGraded += cell.cumulativeGradedCount;
        targetTotal += cell.cumulativeTotalAssignments;
      }
    }
  }

  return {
    subjectRows,
    monthProgressiveAverages,
    targetMonthKey,
    targetOverallAvg,
    targetGraded,
    targetTotal,
  };
}

function buildStudentReportPayload(
  studentInfo: { name: string; email: string },
  studentRecs: StudentClearanceRecord[],
  selectedClass: string,
  monthsFromStart: string[],
  visibleMonths: string[],
  effectiveStartMonth: string
): StudentProgressiveScoreReportData {
  const computed = computeProgressiveForStudent(
    studentRecs,
    monthsFromStart,
    visibleMonths,
    effectiveStartMonth
  );

  const uniqueClasses = Array.from(
    new Set(studentRecs.map((r) => r.className).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));
  const classLabel =
    selectedClass !== 'ALL' ? selectedClass : uniqueClasses.join(', ');

  const startShort = effectiveStartMonth
    ? formatMonthNameOnly(effectiveStartMonth)
    : '';

  const columns = visibleMonths.map((mKey) => {
    const mShort = formatMonthNameOnly(mKey);
    return {
      monthKey: mKey,
      headerLabel: formatMonthShort(mKey),
      rangeHint: mKey === effectiveStartMonth ? mShort : `${startShort}–${mShort}`,
    };
  });

  const rows = computed.subjectRows.map((row, idx) => ({
    no: idx + 1,
    subjectName: row.subjectName,
    teacherName: row.primaryTeacherName,
    monthScores: visibleMonths.map(
      (mKey) => row.byMonth.get(mKey)?.progressiveAverage ?? null
    ),
    monthCounts: visibleMonths.map((mKey) => {
      const c = row.byMonth.get(mKey);
      return c ? `${c.cumulativeGradedCount}/${c.cumulativeTotalAssignments}` : '0/0';
    }),
    finalAverage: row.finalProgressiveAverage,
    finalCounts: `${row.totalGradedUpToTarget}/${row.totalAssignmentsUpToTarget}`,
  }));

  const periodLabel =
    effectiveStartMonth && computed.targetMonthKey
      ? effectiveStartMonth === computed.targetMonthKey
        ? formatMonthLong(effectiveStartMonth)
        : `${formatMonthShort(effectiveStartMonth)} – ${formatMonthShort(
            computed.targetMonthKey
          )}`
      : 'Semua Periode';

  return {
    schoolLevel: inferSchoolLevel(classLabel || studentRecs[0]?.courseName || ''),
    studentName: studentInfo.name,
    studentEmail: studentInfo.email,
    className: classLabel,
    startMonthLabel: effectiveStartMonth ? formatMonthLong(effectiveStartMonth) : '—',
    periodLabel,
    columns,
    rows,
    overallMonthAverages: visibleMonths.map(
      (mKey) => computed.monthProgressiveAverages.get(mKey) ?? null
    ),
    overallFinalAverage: computed.targetOverallAvg,
    totalGraded: computed.targetGraded,
    totalAssignments: computed.targetTotal,
  };
}

export const StudentMonthlyScoresTab: React.FC<StudentMonthlyScoresTabProps> = ({
  user,
  records,
  isSyncing,
  isStudentAccount,
}) => {
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [startMonthOverride, setStartMonthOverride] = useState<string>('');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('ALL');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [isBulkExporting, setIsBulkExporting] = useState<boolean>(false);

  // Base records accessible for class/month discovery
  const baseScopeRecords = useMemo(() => {
    if (isStudentAccount) {
      const emailLower = user.email.trim().toLowerCase();
      const matched = records.filter(
        (r) => r.studentEmail.trim().toLowerCase() === emailLower
      );
      return matched.length > 0 ? matched : records;
    }
    return records;
  }, [isStudentAccount, user.email, records]);

  // Distinct class options sorted alphabetically
  const classOptions = useMemo(() => {
    const counts = new Map<string, Set<string>>();
    for (const r of baseScopeRecords) {
      if (!r.className) continue;
      if (!counts.has(r.className)) {
        counts.set(r.className, new Set());
      }
      counts.get(r.className)!.add(r.studentId);
    }
    return Array.from(counts.entries())
      .map(([name, studentSet]) => ({
        name,
        studentCount: studentSet.size,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [baseScopeRecords]);

  // Records filtered by selectedClass
  const classFilteredRecords = useMemo(() => {
    if (selectedClass === 'ALL') return baseScopeRecords;
    return baseScopeRecords.filter((r) => r.className === selectedClass);
  }, [baseScopeRecords, selectedClass]);

  // Student options inside selectedClass (for teachers)
  const studentOptions = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; email: string; photoUrl?: string }
    >();
    for (const r of classFilteredRecords) {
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
  }, [classFilteredRecords]);

  const effectiveStudentId = useMemo(() => {
    if (isStudentAccount) return '';
    if (selectedStudentId && studentOptions.some((s) => s.id === selectedStudentId)) {
      return selectedStudentId;
    }
    return studentOptions[0]?.id || '';
  }, [isStudentAccount, selectedStudentId, studentOptions]);

  // Active student's ALL enrolled records across all subjects/courses
  const studentRecords = useMemo(() => {
    if (isStudentAccount) {
      return baseScopeRecords
        .slice()
        .sort((a, b) => a.subjectName.localeCompare(b.subjectName));
    }

    if (!effectiveStudentId) return [];
    const selectedStudentObj = studentOptions.find(
      (s) => s.id === effectiveStudentId
    );
    const targetEmail = selectedStudentObj?.email.trim().toLowerCase() || '';

    return baseScopeRecords
      .filter(
        (r) =>
          r.studentId === effectiveStudentId ||
          (targetEmail && r.studentEmail.trim().toLowerCase() === targetEmail)
      )
      .slice()
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  }, [isStudentAccount, baseScopeRecords, effectiveStudentId, studentOptions]);

  const activeStudentInfo = useMemo(() => {
    if (isStudentAccount) {
      return { name: user.displayName, email: user.email };
    }
    const found = studentOptions.find((s) => s.id === effectiveStudentId);
    return {
      name: found?.name || 'Pilih Siswa',
      email: found?.email || '—',
    };
  }, [isStudentAccount, user, studentOptions, effectiveStudentId]);

  // All distinct YYYY-MM keys across all accessible records so every subject month appears
  const allMonths = useMemo(() => {
    const set = new Set<string>();
    for (const rec of baseScopeRecords) {
      for (const a of rec.assignments) {
        const key = getMonthKey(a.dueTimestamp ?? a.creationTimestamp);
        if (key) set.add(key);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [baseScopeRecords]);

  // Default start month: prefer July (-07) if present, otherwise earliest available month
  const defaultStartMonth = useMemo(() => {
    if (allMonths.length === 0) return '';
    const julyMonths = allMonths.filter((m) => m.endsWith('-07'));
    if (julyMonths.length > 0) {
      return julyMonths[julyMonths.length - 1];
    }
    return allMonths[0];
  }, [allMonths]);

  const effectiveStartMonth = useMemo(() => {
    if (startMonthOverride && allMonths.includes(startMonthOverride)) {
      return startMonthOverride;
    }
    return defaultStartMonth;
  }, [startMonthOverride, allMonths, defaultStartMonth]);

  // Chronological months starting from effectiveStartMonth
  const monthsFromStart = useMemo(() => {
    if (!effectiveStartMonth) return [];
    return allMonths.filter((m) => m >= effectiveStartMonth);
  }, [allMonths, effectiveStartMonth]);

  // Filter months up to selectedMonthFilter ("s/d Bulan")
  const visibleMonths = useMemo(() => {
    if (selectedMonthFilter === 'ALL') return monthsFromStart;
    return monthsFromStart.filter((m) => m <= selectedMonthFilter);
  }, [monthsFromStart, selectedMonthFilter]);

  const summaryStats = useMemo(
    () =>
      computeProgressiveForStudent(
        studentRecords,
        monthsFromStart,
        visibleMonths,
        effectiveStartMonth
      ),
    [studentRecords, monthsFromStart, visibleMonths, effectiveStartMonth]
  );

  const handleExportCurrentStudentPDF = () => {
    if (studentRecords.length === 0 || visibleMonths.length === 0) return;
    const payload = buildStudentReportPayload(
      activeStudentInfo,
      studentRecords,
      selectedClass,
      monthsFromStart,
      visibleMonths,
      effectiveStartMonth
    );
    exportStudentProgressiveScoreToPDF(payload);
  };

  const handleBulkDownloadClassZIP = async () => {
    if (studentOptions.length === 0 || visibleMonths.length === 0 || isBulkExporting) {
      return;
    }
    setIsBulkExporting(true);
    try {
      const payloads: StudentProgressiveScoreReportData[] = studentOptions.map((stu) => {
        const stuEmail = stu.email.trim().toLowerCase();
        const stuRecs = baseScopeRecords
          .filter(
            (r) =>
              r.studentId === stu.id ||
              (stuEmail && r.studentEmail.trim().toLowerCase() === stuEmail)
          )
          .slice()
          .sort((a, b) => a.subjectName.localeCompare(b.subjectName));
        return buildStudentReportPayload(
          { name: stu.name, email: stu.email },
          stuRecs,
          selectedClass,
          monthsFromStart,
          visibleMonths,
          effectiveStartMonth
        );
      });

      const classLabel =
        selectedClass !== 'ALL' ? selectedClass : 'Semua_Kelas';
      await exportBulkClassProgressiveScoresToZIP(payloads, classLabel);
    } finally {
      setIsBulkExporting(false);
    }
  };

  if (!isSyncing && records.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada data Average Score
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Klik tombol <strong>Sinkronkan Data</strong> di atas untuk memuat nilai tiap mata pelajaran.
        </p>
      </div>
    );
  }

  const startShortLabel = effectiveStartMonth
    ? formatMonthNameOnly(effectiveStartMonth)
    : '';

  const canExportSingle = studentRecords.length > 0 && visibleMonths.length > 0;
  const canExportBulk =
    !isStudentAccount && studentOptions.length > 0 && visibleMonths.length > 0;

  return (
    <div className="space-y-5">
      {/* Header & Controls Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Average Score Progresif per Mata Pelajaran
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeStudentInfo.name} · {activeStudentInfo.email}
              {selectedClass !== 'ALL' ? ` · Kelas ${selectedClass}` : ''}
              {` · ${summaryStats.subjectRows.length} Mata Pelajaran`}
            </p>
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCurrentStudentPDF}
              disabled={!canExportSingle}
              title="Download PDF Report Siswa Ini"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>PDF Siswa</span>
            </button>

            {!isStudentAccount && (
              <button
                type="button"
                onClick={handleBulkDownloadClassZIP}
                disabled={!canExportBulk || isBulkExporting}
                title="Bulk download PDF perorangan untuk semua siswa di kelas terpilih (ZIP)"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isBulkExporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FolderDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {isBulkExporting
                    ? 'Menyiapkan ZIP...'
                    : `Bulk PDF per Siswa (${studentOptions.length})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
          {/* Class Filter */}
          {(!isStudentAccount || classOptions.length > 1) && (
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedStudentId('');
                setExpandedKey(null);
              }}
              aria-label="Filter Kelas"
              className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-slate-400 min-w-[160px]"
            >
              <option value="ALL">Semua Kelas ({classOptions.length})</option>
              {classOptions.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                  {!isStudentAccount ? ` (${c.studentCount} siswa)` : ''}
                </option>
              ))}
            </select>
          )}

          {/* Student Selector (Teachers) */}
          {!isStudentAccount && studentOptions.length > 0 && (
            <select
              value={effectiveStudentId}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                setExpandedKey(null);
              }}
              aria-label="Pilih Siswa"
              className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-slate-400 min-w-[220px] flex-1 sm:flex-initial"
            >
              {studentOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.email})
                </option>
              ))}
            </select>
          )}

          {/* Bulan Awal Selector */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="start-month-select"
              className="text-xs font-semibold text-slate-600 whitespace-nowrap"
            >
              Bulan Awal:
            </label>
            <select
              id="start-month-select"
              value={effectiveStartMonth}
              onChange={(e) => {
                const nextStart = e.target.value;
                setStartMonthOverride(nextStart);
                if (selectedMonthFilter !== 'ALL' && selectedMonthFilter < nextStart) {
                  setSelectedMonthFilter('ALL');
                }
                setExpandedKey(null);
              }}
              className="px-3 py-2 text-xs font-semibold bg-amber-50 border border-amber-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-amber-400"
            >
              {allMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLong(m)}
                </option>
              ))}
            </select>
          </div>

          {/* Tampilkan s/d Bulan */}
          <select
            value={selectedMonthFilter}
            onChange={(e) => {
              setSelectedMonthFilter(e.target.value);
              setExpandedKey(null);
            }}
            aria-label="Filter Bulan"
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:bg-white focus:border-slate-400"
          >
            <option value="ALL">Semua Bulan ({monthsFromStart.length})</option>
            {monthsFromStart
              .slice()
              .reverse()
              .map((m) => (
                <option key={m} value={m}>
                  s/d {formatMonthLong(m)}
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* 3-Metric Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Rata-rata Progresif Keseluruhan</p>
          <p
            className={`text-3xl font-bold font-mono-tabular mt-1.5 ${getScoreTextColor(
              summaryStats.targetOverallAvg
            )}`}
          >
            {summaryStats.targetOverallAvg !== null
              ? `${summaryStats.targetOverallAvg}%`
              : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {effectiveStartMonth && summaryStats.targetMonthKey
              ? `${formatMonthShort(effectiveStartMonth)} – ${formatMonthShort(
                  summaryStats.targetMonthKey
                )}`
              : 'Akumulasi nilai dari bulan awal'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Bulan Awal Perhitungan</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5 truncate">
            {effectiveStartMonth ? formatMonthLong(effectiveStartMonth) : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Setiap bulan mengakumulasi nilai sejak bulan ini
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Tugas Sudah Dinilai (Akumulatif)</p>
          <p className="text-3xl font-bold text-slate-900 font-mono-tabular mt-1.5">
            {summaryStats.targetGraded}{' '}
            <span className="text-base font-normal text-slate-400">
              / {summaryStats.targetTotal}
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total tugas berpoin sejak bulan awal
          </p>
        </div>
      </div>

      {/* Progressive Monthly Average Score Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {summaryStats.subjectRows.length === 0 || visibleMonths.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Belum ada tugas bertanggal mulai dari bulan awal yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4 w-8"></th>
                  <th className="py-3.5 px-4 min-w-[210px]">Mata Pelajaran</th>
                  {visibleMonths.map((mKey) => {
                    const mShort = formatMonthNameOnly(mKey);
                    const rangeHint =
                      mKey === effectiveStartMonth
                        ? mShort
                        : `${startShortLabel}–${mShort}`;
                    return (
                      <th
                        key={mKey}
                        className="py-3 px-4 text-center whitespace-nowrap"
                      >
                        <span className="block font-mono-tabular text-slate-800">
                          {formatMonthShort(mKey)}
                        </span>
                        <span className="block text-[10px] font-normal text-slate-400 mt-0.5">
                          ({rangeHint})
                        </span>
                      </th>
                    );
                  })}
                  <th className="py-3.5 px-4 text-right whitespace-nowrap bg-amber-50/60 text-slate-800">
                    Akhir
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {summaryStats.subjectRows.map((row) => {
                  const isExpanded = expandedKey === row.courseId;

                  const detailMonths = visibleMonths
                    .map((mKey) => ({
                      monthKey: mKey,
                      cell: row.byMonth.get(mKey),
                    }))
                    .filter(
                      (entry): entry is { monthKey: string; cell: ProgressiveMonthCell } =>
                        Boolean(entry.cell && entry.cell.monthAssignments.length > 0)
                    );

                  return (
                    <React.Fragment key={row.courseId}>
                      <tr
                        onClick={() =>
                          setExpandedKey(isExpanded ? null : row.courseId)
                        }
                        className={`transition-colors cursor-pointer ${
                          isExpanded ? 'bg-amber-50/40' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3.5 px-4 text-slate-400">
                          {detailMonths.length > 0 ? (
                            isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-amber-600" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )
                          ) : null}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900">
                            {row.subjectName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.primaryTeacherName}
                            {row.className &&
                            row.className !== row.subjectName &&
                            (selectedClass === 'ALL' || row.className !== selectedClass)
                              ? ` · ${row.className}`
                              : ''}
                          </p>
                        </td>

                        {visibleMonths.map((mKey) => {
                          const cell = row.byMonth.get(mKey);
                          if (!cell || cell.cumulativeTotalAssignments === 0) {
                            return (
                              <td
                                key={mKey}
                                className="py-3.5 px-4 text-center font-mono-tabular text-xs text-slate-300"
                              >
                                —
                              </td>
                            );
                          }

                          return (
                            <td key={mKey} className="py-3.5 px-4 text-center">
                              <p
                                className={`font-mono-tabular font-bold text-sm ${getScoreTextColor(
                                  cell.progressiveAverage
                                )}`}
                              >
                                {cell.progressiveAverage !== null
                                  ? `${cell.progressiveAverage}%`
                                  : '—'}
                              </p>
                              <p className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                                {cell.cumulativeGradedCount}/
                                {cell.cumulativeTotalAssignments} dinilai
                              </p>
                            </td>
                          );
                        })}

                        <td className="py-3.5 px-4 text-right bg-amber-50/40">
                          <p
                            className={`font-mono-tabular font-extrabold text-sm ${getScoreTextColor(
                              row.finalProgressiveAverage
                            )}`}
                          >
                            {row.finalProgressiveAverage !== null
                              ? `${row.finalProgressiveAverage}%`
                              : '—'}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                            {row.totalGradedUpToTarget}/{row.totalAssignmentsUpToTarget}{' '}
                            dinilai
                          </p>
                        </td>
                      </tr>

                      {/* Expanded Progressive Monthly Breakdown per Subject */}
                      {isExpanded && detailMonths.length > 0 && (
                        <tr className="bg-slate-50/90">
                          <td
                            colSpan={visibleMonths.length + 3}
                            className="px-6 py-4 border-t border-slate-200/80"
                          >
                            <div className="space-y-4">
                              {detailMonths
                                .slice()
                                .reverse()
                                .map(({ monthKey, cell }) => {
                                  const mShort = formatMonthNameOnly(monthKey);
                                  const rangeLabel =
                                    monthKey === effectiveStartMonth
                                      ? formatMonthLong(monthKey)
                                      : `${startShortLabel}–${mShort}`;
                                  return (
                                    <div
                                      key={monthKey}
                                      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                                    >
                                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span className="font-bold text-slate-900">
                                          Tugas Bulan {formatMonthLong(monthKey)}
                                        </span>
                                        <span className="font-mono-tabular font-semibold text-slate-700">
                                          Average Progresif ({rangeLabel}):{' '}
                                          <span
                                            className={getScoreTextColor(
                                              cell.progressiveAverage
                                            )}
                                          >
                                            {cell.progressiveAverage !== null
                                              ? `${cell.progressiveAverage}%`
                                              : '—'}
                                          </span>{' '}
                                          · {cell.cumulativeGradedCount}/
                                          {cell.cumulativeTotalAssignments} tugas dinilai
                                        </span>
                                      </div>

                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse text-xs">
                                          <thead>
                                            <tr className="border-b border-slate-100 text-slate-500 font-medium">
                                              <th className="py-2 px-4">Nama Tugas</th>
                                              <th className="py-2 px-4 whitespace-nowrap">
                                                Deadline
                                              </th>
                                              <th className="py-2 px-4 text-right whitespace-nowrap">
                                                Poin
                                              </th>
                                              <th className="py-2 px-4 text-right whitespace-nowrap">
                                                Skor (%)
                                              </th>
                                              <th className="py-2 px-4 text-right">Status</th>
                                              <th className="py-2 px-4 text-right">
                                                Classroom
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100">
                                            {cell.monthAssignments.map((a) => (
                                              <tr
                                                key={a.courseWorkId}
                                                className="hover:bg-slate-50/70"
                                              >
                                                <td className="py-2 px-4 font-medium text-slate-900">
                                                  {a.title}
                                                </td>
                                                <td className="py-2 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                                                  {a.dueDateText}
                                                </td>
                                                <td className="py-2 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                                                  {a.assignedGrade !== null
                                                    ? `${a.assignedGrade}${
                                                        a.maxPoints !== null
                                                          ? `/${a.maxPoints}`
                                                          : ''
                                                      }`
                                                    : '—'}
                                                </td>
                                                <td
                                                  className={`py-2 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap ${getScoreTextColor(
                                                    a.scorePercent
                                                  )}`}
                                                >
                                                  {a.scorePercent !== null
                                                    ? `${a.scorePercent}%`
                                                    : '—'}
                                                </td>
                                                <td className="py-2 px-4 text-right whitespace-nowrap text-slate-600">
                                                  {a.statusLabel}
                                                </td>
                                                <td className="py-2 px-4 text-right whitespace-nowrap">
                                                  {a.alternateLink ? (
                                                    <a
                                                      href={a.alternateLink}
                                                      target="_blank"
                                                      rel="noopener noreferrer"
                                                      onClick={(e) => e.stopPropagation()}
                                                      className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:text-amber-950"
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
                                    </div>
                                  );
                                })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>

              {/* Overall Progressive Average Footer Row */}
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50/90 text-xs font-bold text-slate-800">
                  <td className="py-3.5 px-4"></td>
                  <td className="py-3.5 px-4">
                    Rata-rata Progresif Semua Mata Pelajaran
                  </td>
                  {visibleMonths.map((mKey) => {
                    const mAvg =
                      summaryStats.monthProgressiveAverages.get(mKey) ?? null;
                    return (
                      <td
                        key={mKey}
                        className={`py-3.5 px-4 text-center font-mono-tabular text-sm ${getScoreTextColor(
                          mAvg
                        )}`}
                      >
                        {mAvg !== null ? `${mAvg}%` : '—'}
                      </td>
                    );
                  })}
                  <td
                    className={`py-3.5 px-4 text-right font-mono-tabular text-sm bg-amber-100/70 ${getScoreTextColor(
                      summaryStats.targetOverallAvg
                    )}`}
                  >
                    {summaryStats.targetOverallAvg !== null
                      ? `${summaryStats.targetOverallAvg}%`
                      : '—'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
