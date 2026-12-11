import React from 'react';
import { X, Printer, FileDown, FileText, FileSpreadsheet } from 'lucide-react';
import {
  ClearanceChecklistData,
  exportClearanceChecklistToDOCX,
  exportClearanceChecklistToPDF,
  exportClearanceChecklistToXLSX,
} from '../services/exporters';

interface ClearanceChecklistModalProps {
  data: ClearanceChecklistData;
  onClose: () => void;
}

export const ClearanceChecklistModal: React.FC<ClearanceChecklistModalProps> = ({
  data,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white rounded-2xl w-full max-w-[820px] max-h-[92vh] flex flex-col shadow-2xl overflow-hidden print-only-container print:max-h-none">
        {/* Top Action Bar: ICON-ONLY buttons (HANYA TOMBOL SAJA tanpa tulisan) */}
        <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-slate-900">Clearance Checklist</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              title="Print (A4)"
              aria-label="Print (A4)"
              className="p-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => exportClearanceChecklistToPDF(data)}
              title="Export to PDF"
              aria-label="Export to PDF"
              className="p-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => exportClearanceChecklistToDOCX(data)}
              title="Export to Docs (.docx)"
              aria-label="Export to Docs (.docx)"
              className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => exportClearanceChecklistToXLSX(data)}
              title="Export to Excel (.xlsx)"
              aria-label="Export to Excel (.xlsx)"
              className="p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Tutup"
              aria-label="Tutup"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Checklist */}
        <div className="p-6 sm:p-8 overflow-y-auto print:overflow-visible print:p-0">
          <div className="bg-[#FFC800] text-slate-950 rounded-xl px-6 py-4 text-center print:rounded-none">
            <h1 className="text-xl font-extrabold tracking-tight uppercase">
              Clearance Checklist
            </h1>
          </div>

          <div className="mt-5 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs sm:text-sm border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white print:border-slate-400">
            <div>
              <span className="text-slate-500 block text-[11px]">Nama Siswa</span>
              <span className="font-bold text-slate-900">{data.studentName}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Kelas</span>
              <span className="font-semibold text-slate-900">{data.className || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Bulan / Tahun</span>
              <span className="font-semibold text-slate-900">{data.monthLabel}</span>
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-400 text-xs sm:text-sm print-repeat-header">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="border border-slate-400 py-2.5 px-2.5 text-center w-11 font-semibold">
                  No.
                </th>
                <th className="border border-slate-400 py-2.5 px-3 text-left font-semibold w-44">
                  Mata Pelajaran
                </th>
                <th className="border border-slate-400 py-2.5 px-3 text-left font-semibold">
                  Deskripsi Tugas
                </th>
                <th className="border border-slate-400 py-2.5 px-3 text-center font-semibold w-32">
                  Deadline
                </th>
                <th className="border border-slate-400 py-2.5 px-3 text-center font-semibold w-28">
                  Paraf Guru
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="border border-slate-400 py-8 text-center text-slate-500"
                  >
                    Tidak ada daftar tugas pada bulan yang dipilih.
                  </td>
                </tr>
              ) : (
                data.rows.map((row) => (
                  <tr key={row.no} className="align-middle">
                    <td className="border border-slate-400 py-3 px-2.5 text-center font-mono-tabular">
                      {row.no}
                    </td>
                    <td className="border border-slate-400 py-3 px-3 font-semibold text-slate-900">
                      {row.subject}
                    </td>
                    <td className="border border-slate-400 py-3 px-3 text-slate-800">
                      {row.description}
                    </td>
                    <td className="border border-slate-400 py-3 px-3 text-center font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {row.deadline}
                    </td>
                    <td className="border border-slate-400 py-3 px-3 h-11">
                      {/* Kosong untuk tanda tangan fisik */}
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
