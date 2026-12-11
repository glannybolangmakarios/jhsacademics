import React from 'react';
import { X, Printer, FileDown, FileText } from 'lucide-react';
import {
  MonthlyReportData,
  exportMonthlyReportToDOCX,
  exportMonthlyReportToPDF,
} from '../services/exporters';

interface StudentMonthlyReportModalProps {
  data: MonthlyReportData;
  onClose: () => void;
}

export const StudentMonthlyReportModal: React.FC<StudentMonthlyReportModalProps> = ({
  data,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white rounded-2xl w-full max-w-[820px] max-h-[92vh] flex flex-col shadow-2xl overflow-hidden print-only-container print:max-h-none">
        {/* Top Action Bar (Hidden on Print) */}
        <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-slate-900">
            Pratinjau Rapor Bulanan (A4 Portrait)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak A4</span>
            </button>
            <button
              type="button"
              onClick={() => exportMonthlyReportToPDF(data)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={() => exportMonthlyReportToDOCX(data)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export .docx</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Content */}
        <div className="p-6 sm:p-8 overflow-y-auto print:overflow-visible print:p-0">
          {/* Golden Yellow Banner */}
          <div className="bg-[#FFC800] text-slate-950 rounded-xl px-6 py-5 text-center print:rounded-none">
            <h1 className="text-xl font-extrabold tracking-tight">
              {data.schoolLevel}
            </h1>
            <p className="text-sm font-semibold mt-0.5">
              Student Monthly Learning Progress Report
            </p>
          </div>

          {/* Large Bold Blue Uppercase Student Name + Month */}
          <div className="mt-6 mb-5 text-center">
            <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-blue-700">
              {data.studentName}
            </h2>
            <p className="text-sm font-medium text-slate-600 mt-1">
              {data.monthLabel}
              {data.className ? ` · ${data.className}` : ''}
            </p>
          </div>

          {/* Crisp Bordered Table with Repeating Header */}
          <table className="w-full border-collapse border border-slate-400 text-xs sm:text-sm print-repeat-header">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="border border-slate-400 py-2.5 px-3 text-center w-12 font-semibold">
                  No.
                </th>
                <th className="border border-slate-400 py-2.5 px-3 text-left font-semibold w-48">
                  Subject
                </th>
                <th className="border border-slate-400 py-2.5 px-3 text-center font-semibold w-28">
                  Overall Score
                </th>
                <th className="border border-slate-400 py-2.5 px-3 text-left font-semibold">
                  Missing Assignments
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="border border-slate-400 py-6 text-center text-slate-500"
                  >
                    Tidak ada mata pelajaran pada periode ini.
                  </td>
                </tr>
              ) : (
                data.rows.map((row) => (
                  <tr key={row.no} className="align-top">
                    <td className="border border-slate-400 py-2.5 px-3 text-center font-mono-tabular">
                      {row.no}
                    </td>
                    <td className="border border-slate-400 py-2.5 px-3 font-semibold text-slate-900">
                      {row.subject}
                    </td>
                    <td className="border border-slate-400 py-2.5 px-3 text-center font-mono-tabular font-semibold text-slate-900">
                      {row.overallScore}
                    </td>
                    <td className="border border-slate-400 py-2.5 px-3 text-slate-800">
                      {row.missingAssignments.length === 0 ? (
                        <span className="text-emerald-700 font-medium">— (Clear)</span>
                      ) : (
                        <ol className="list-decimal list-inside space-y-1">
                          {row.missingAssignments.map((item, idx) => (
                            <li key={idx} className="leading-snug">
                              {item}
                            </li>
                          ))}
                        </ol>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
