import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

export interface MonthlyReportSubjectRow {
  no: number;
  subject: string;
  overallScore: string;
  missingAssignments: string[];
}

export interface MonthlyReportData {
  schoolLevel: string;
  studentName: string;
  studentEmail: string;
  className: string;
  monthLabel: string;
  rows: MonthlyReportSubjectRow[];
}

export interface ChecklistItemRow {
  no: number;
  subject: string;
  description: string;
  deadline: string;
}

export interface ClearanceChecklistData {
  studentName: string;
  className: string;
  monthLabel: string;
  rows: ChecklistItemRow[];
}

export interface ClearanceTableExportRow {
  studentName: string;
  studentEmail: string;
  className: string;
  subjectName: string;
  assignmentTitle: string;
  deadline: string;
  status: string;
  overallScore: string;
}

export function inferSchoolLevel(classOrCourseName: string): string {
  const lower = classOrCourseName.toLowerCase();
  if (
    /\b(10|11|12|x|xi|xii|sma|senior|shs)\b/.test(lower) ||
    lower.includes('grade 10') ||
    lower.includes('grade 11') ||
    lower.includes('grade 12')
  ) {
    return 'Makarios Senior High School';
  }
  if (
    /\b(7|8|9|vii|viii|ix|smp|junior|jhs)\b/.test(lower) ||
    lower.includes('grade 7') ||
    lower.includes('grade 8') ||
    lower.includes('grade 9')
  ) {
    return 'Makarios Junior High School';
  }
  if (
    /\b(1|2|3|4|5|6|sd|elementary|primary)\b/.test(lower) ||
    lower.includes('grade 1') ||
    lower.includes('grade 2') ||
    lower.includes('grade 3') ||
    lower.includes('grade 4') ||
    lower.includes('grade 5') ||
    lower.includes('grade 6')
  ) {
    return 'Makarios Elementary School';
  }
  return 'Makarios School';
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

export function exportMonthlyReportToPDF(data: MonthlyReportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Golden yellow banner (#FFC800)
  doc.setFillColor(255, 200, 0);
  doc.rect(14, 14, pageWidth - 28, 24, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(data.schoolLevel, pageWidth / 2, 24, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Student Monthly Learning Progress Report', pageWidth / 2, 32, {
    align: 'center',
  });

  // Large bold blue uppercase Student Name
  doc.setTextColor(29, 78, 216);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(data.studentName.toUpperCase(), pageWidth / 2, 48, { align: 'center' });

  // Report month below
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `${data.monthLabel}${data.className ? ` · ${data.className}` : ''}`,
    pageWidth / 2,
    54,
    { align: 'center' }
  );

  autoTable(doc, {
    startY: 60,
    margin: { left: 14, right: 14 },
    showHead: 'everyPage',
    head: [['No.', 'Subject', 'Overall Score', 'Missing Assignments']],
    body: data.rows.map((r) => [
      String(r.no),
      r.subject,
      r.overallScore,
      r.missingAssignments.length > 0
        ? r.missingAssignments.map((m, idx) => `${idx + 1}. ${m}`).join('\n')
        : '— (Clear)',
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'left',
    },
    styles: {
      fontSize: 9,
      cellPadding: 3,
      lineColor: [148, 163, 184],
      lineWidth: 0.3,
      valign: 'top',
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 46, fontStyle: 'bold' },
      2: { cellWidth: 28, halign: 'center' },
      3: { cellWidth: 'auto' },
    },
  });

  doc.save(
    `Rapor_${safeFileName(data.studentName)}_${safeFileName(data.monthLabel)}.pdf`
  );
}

export async function exportMonthlyReportToDOCX(
  data: MonthlyReportData
): Promise<void> {
  const borderStyle = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: '94A3B8',
  };

  const cellBorders = {
    top: borderStyle,
    bottom: borderStyle,
    left: borderStyle,
    right: borderStyle,
  };

  const headerBanner = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: 'FFC800', type: ShadingType.CLEAR },
            margins: { top: 180, bottom: 180, left: 200, right: 200 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: data.schoolLevel,
                    bold: true,
                    size: 28,
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 60 },
                children: [
                  new TextRun({
                    text: 'Student Monthly Learning Progress Report',
                    size: 22,
                    color: '0F172A',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: ['No.', 'Subject', 'Overall Score', 'Missing Assignments'].map(
        (headerText) =>
          new TableCell({
            shading: { fill: '1E293B', type: ShadingType.CLEAR },
            borders: cellBorders,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: headerText,
                    bold: true,
                    size: 20,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          })
      ),
    }),
    ...data.rows.map(
      (r) =>
        new TableRow({
          children: [
            new TableCell({
              borders: cellBorders,
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: String(r.no), size: 19 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: r.subject, bold: true, size: 19 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: r.overallScore, size: 19 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children:
                r.missingAssignments.length > 0
                  ? r.missingAssignments.map(
                      (m, idx) =>
                        new Paragraph({
                          children: [
                            new TextRun({ text: `${idx + 1}. ${m}`, size: 18 }),
                          ],
                        })
                    )
                  : [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: '— (Clear)',
                            size: 18,
                            color: '15803D',
                          }),
                        ],
                      }),
                    ],
            }),
          ],
        })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          headerBanner,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 260, after: 60 },
            children: [
              new TextRun({
                text: data.studentName.toUpperCase(),
                bold: true,
                size: 32,
                color: '1D4ED8',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 220 },
            children: [
              new TextRun({
                text: `${data.monthLabel}${data.className ? ` · ${data.className}` : ''}`,
                size: 20,
                color: '475569',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(
    blob,
    `Rapor_${safeFileName(data.studentName)}_${safeFileName(data.monthLabel)}.docx`
  );
}

export function exportClearanceChecklistToPDF(data: ClearanceChecklistData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(255, 200, 0);
  doc.rect(14, 14, pageWidth - 28, 16, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('CLEARANCE CHECKLIST', pageWidth / 2, 24, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Nama Siswa : ${data.studentName}`, 14, 38);
  doc.setFont('helvetica', 'normal');
  doc.text(`Kelas            : ${data.className || '-'}`, 14, 44);
  doc.text(`Bulan/Tahun  : ${data.monthLabel}`, 14, 50);

  autoTable(doc, {
    startY: 56,
    margin: { left: 14, right: 14 },
    showHead: 'everyPage',
    head: [['No.', 'Mata Pelajaran', 'Deskripsi Tugas', 'Deadline', 'Paraf Guru']],
    body: data.rows.map((r) => [
      String(r.no),
      r.subject,
      r.description,
      r.deadline,
      '',
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      minCellHeight: 10,
      lineColor: [148, 163, 184],
      lineWidth: 0.3,
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 38, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 30, halign: 'center' },
      4: { cellWidth: 26, halign: 'center' },
    },
  });

  doc.save(
    `Clearance_Checklist_${safeFileName(data.studentName)}_${safeFileName(data.monthLabel)}.pdf`
  );
}

export async function exportClearanceChecklistToDOCX(
  data: ClearanceChecklistData
): Promise<void> {
  const borderStyle = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: '94A3B8',
  };
  const cellBorders = {
    top: borderStyle,
    bottom: borderStyle,
    left: borderStyle,
    right: borderStyle,
  };

  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: ['No.', 'Mata Pelajaran', 'Deskripsi Tugas', 'Deadline', 'Paraf Guru'].map(
        (h) =>
          new TableCell({
            shading: { fill: '1E293B', type: ShadingType.CLEAR },
            borders: cellBorders,
            margins: { top: 90, bottom: 90, left: 100, right: 100 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: h, bold: true, size: 19, color: 'FFFFFF' }),
                ],
              }),
            ],
          })
      ),
    }),
    ...data.rows.map(
      (r) =>
        new TableRow({
          children: [
            new TableCell({
              borders: cellBorders,
              margins: { top: 100, bottom: 100, left: 80, right: 80 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: String(r.no), size: 18 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 100, bottom: 100, left: 80, right: 80 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: r.subject, bold: true, size: 18 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 100, bottom: 100, left: 80, right: 80 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: r.description, size: 18 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 100, bottom: 100, left: 80, right: 80 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: r.deadline, size: 18 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 100, bottom: 100, left: 80, right: 80 },
              children: [new Paragraph({ children: [new TextRun({ text: '', size: 18 })] })],
            }),
          ],
        })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: 'CLEARANCE CHECKLIST',
                bold: true,
                size: 30,
                color: '0F172A',
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Nama Siswa: ', bold: true, size: 20 }),
              new TextRun({ text: data.studentName, size: 20 }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Kelas: ', bold: true, size: 20 }),
              new TextRun({ text: data.className || '-', size: 20 }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({ text: 'Bulan/Tahun: ', bold: true, size: 20 }),
              new TextRun({ text: data.monthLabel, size: 20 }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(
    blob,
    `Clearance_Checklist_${safeFileName(data.studentName)}_${safeFileName(data.monthLabel)}.docx`
  );
}

export function exportClearanceChecklistToXLSX(data: ClearanceChecklistData): void {
  const sheetData = [
    ['CLEARANCE CHECKLIST'],
    ['Nama Siswa', data.studentName],
    ['Kelas', data.className || '-'],
    ['Bulan/Tahun', data.monthLabel],
    [],
    ['No.', 'Mata Pelajaran', 'Deskripsi Tugas', 'Deadline', 'Paraf Guru'],
    ...data.rows.map((r) => [r.no, r.subject, r.description, r.deadline, '']),
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 46 },
    { wch: 20 },
    { wch: 16 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Clearance Checklist');
  XLSX.writeFile(
    wb,
    `Clearance_Checklist_${safeFileName(data.studentName)}_${safeFileName(data.monthLabel)}.xlsx`
  );
}

export function exportStudentClearanceToXLSX(
  rows: ClearanceTableExportRow[],
  label: string
): void {
  const sheetData = [
    [
      'Nama Siswa',
      'Email',
      'Kelas',
      'Mata Pelajaran',
      'Tugas',
      'Deadline',
      'Status',
      'Overall Score',
    ],
    ...rows.map((r) => [
      r.studentName,
      r.studentEmail,
      r.className,
      r.subjectName,
      r.assignmentTitle,
      r.deadline,
      r.status,
      r.overallScore,
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 26 },
    { wch: 30 },
    { wch: 18 },
    { wch: 26 },
    { wch: 38 },
    { wch: 20 },
    { wch: 16 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Student Clearance');
  XLSX.writeFile(wb, `Student_Clearance_${safeFileName(label)}.xlsx`);
}

export interface AssignmentTrackerRow {
  subject: string;
  title: string;
  description: string;
  deadlineDate: string;
  deadlineTime: string;
  statusText: string;
}

export interface AssignmentTrackerExportData {
  studentName: string;
  className: string;
  rows: AssignmentTrackerRow[];
}

export function exportAssignmentTrackerToPDF(data: AssignmentTrackerExportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Classroom Assignment Tracker', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Name: ${data.studentName}${data.className ? ` (${data.className})` : ''}`, 14, 25);

  autoTable(doc, {
    startY: 31,
    margin: { left: 14, right: 14 },
    showHead: 'everyPage',
    head: [
      [
        'Subject',
        'Description',
        'Deadline Tanggal',
        'Deadline Waktu',
        'Assignment Status',
        'Paraf Guru Mata Pelajaran',
        'Paraf Orangtua',
      ],
    ],
    body: data.rows.map((r) => [
      r.subject,
      r.description ? `${r.title}\n${r.description}` : r.title,
      r.deadlineDate,
      r.deadlineTime,
      r.statusText,
      '',
      '',
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      valign: 'middle',
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      minCellHeight: 9,
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
      valign: 'top',
    },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: 'bold' },
      1: { cellWidth: 52 },
      2: { cellWidth: 22, halign: 'center' },
      3: { cellWidth: 18, halign: 'center' },
      4: { cellWidth: 24, halign: 'center' },
      5: { cellWidth: 20, halign: 'center' },
      6: { cellWidth: 20, halign: 'center' },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 220;
  const sigY = finalY + 18;
  const pageHeight = doc.internal.pageSize.getHeight();
  const actualSigY = sigY > pageHeight - 30 ? (doc.addPage(), 30) : sigY;

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Student Signature', 45, actualSigY, { align: 'center' });
  doc.text('Homeroom Teacher Signature', pageWidth - 45, actualSigY, { align: 'center' });

  doc.setDrawColor(100, 116, 139);
  doc.line(20, actualSigY + 18, 70, actualSigY + 18);
  doc.line(pageWidth - 70, actualSigY + 18, pageWidth - 20, actualSigY + 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(data.studentName, 45, actualSigY + 23, { align: 'center' });

  doc.save(`Classroom_Assignment_Tracker_${safeFileName(data.studentName)}.pdf`);
}

export async function exportAssignmentTrackerToDOCX(
  data: AssignmentTrackerExportData
): Promise<void> {
  const borderStyle = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: '94A3B8',
  };
  const cellBorders = {
    top: borderStyle,
    bottom: borderStyle,
    left: borderStyle,
    right: borderStyle,
  };

  const headers = [
    'Subject',
    'Description',
    'Deadline Tanggal',
    'Deadline Waktu',
    'Assignment Status',
    'Paraf Guru Mata Pelajaran',
    'Paraf Orangtua',
  ];

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: headers.map(
        (h) =>
          new TableCell({
            shading: { fill: '1E293B', type: ShadingType.CLEAR },
            borders: cellBorders,
            margins: { top: 80, bottom: 80, left: 70, right: 70 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: h, bold: true, size: 16, color: 'FFFFFF' }),
                ],
              }),
            ],
          })
      ),
    }),
    ...data.rows.map(
      (r) =>
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              borders: cellBorders,
              margins: { top: 70, bottom: 70, left: 70, right: 70 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: r.subject, bold: true, size: 16 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 70, bottom: 70, left: 70, right: 70 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: r.title, bold: true, size: 16 })],
                }),
                ...(r.description
                  ? [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: r.description,
                            size: 15,
                            color: '475569',
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 70, bottom: 70, left: 60, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: r.deadlineDate, size: 16 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 70, bottom: 70, left: 60, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: r.deadlineTime, size: 16 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 70, bottom: 70, left: 60, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: r.statusText, size: 16 })],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 70, bottom: 70, left: 60, right: 60 },
              children: [new Paragraph({ children: [new TextRun({ text: '', size: 16 })] })],
            }),
            new TableCell({
              borders: cellBorders,
              margins: { top: 70, bottom: 70, left: 60, right: 60 },
              children: [new Paragraph({ children: [new TextRun({ text: '', size: 16 })] })],
            }),
          ],
        })
    ),
  ];

  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: noBorder,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 300, after: 500 },
                children: [new TextRun({ text: 'Student Signature', size: 18 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: '____________________________', size: 18 }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 60 },
                children: [
                  new TextRun({ text: data.studentName, bold: true, size: 17 }),
                ],
              }),
            ],
          }),
          new TableCell({
            borders: noBorder,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 300, after: 500 },
                children: [new TextRun({ text: 'Homeroom Teacher Signature', size: 18 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: '____________________________', size: 18 }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
            },
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children: [
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'Classroom Assignment Tracker',
                bold: true,
                size: 30,
                color: '0F172A',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({ text: 'Name: ', bold: true, size: 20 }),
              new TextRun({
                text: `${data.studentName}${data.className ? ` (${data.className})` : ''}`,
                size: 20,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
          signatureTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(
    blob,
    `Classroom_Assignment_Tracker_${safeFileName(data.studentName)}.docx`
  );
}

export function exportAssignmentTrackerToXLSX(
  data: AssignmentTrackerExportData
): void {
  const sheetData = [
    ['Classroom Assignment Tracker'],
    ['Name', `${data.studentName}${data.className ? ` (${data.className})` : ''}`],
    [],
    [
      'Subject',
      'Description',
      'Deadline Tanggal',
      'Deadline Waktu',
      'Assignment Status',
      'Paraf Guru Mata Pelajaran',
      'Paraf Orangtua',
    ],
    ...data.rows.map((r) => [
      r.subject,
      r.description ? `${r.title} - ${r.description}` : r.title,
      r.deadlineDate,
      r.deadlineTime,
      r.statusText,
      '',
      '',
    ]),
    [],
    [],
    ['Student Signature', '', '', '', 'Homeroom Teacher Signature'],
    ['____________________', '', '', '', '____________________'],
    [data.studentName],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 44 },
    { wch: 16 },
    { wch: 14 },
    { wch: 20 },
    { wch: 22 },
    { wch: 18 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Assignment Tracker');
  XLSX.writeFile(
    wb,
    `Classroom_Assignment_Tracker_${safeFileName(data.studentName)}.xlsx`
  );
}

export interface TeacherUngradedAssignmentRow {
  courseName: string;
  section: string;
  assignmentTitle: string;
  dueDateText: string;
  turnedInCount: number;
  totalStudents: number;
  ungradedCount: number;
}

export interface TeacherUngradedReportData {
  teacherName: string;
  teacherEmail: string;
  overallGradingRate: number;
  totalUngraded: number;
  rows: TeacherUngradedAssignmentRow[];
}

export function exportTeacherUngradedToPDF(data: TeacherUngradedReportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const printedAt = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // 1. Golden-yellow header banner (#FFC800)
  doc.setFillColor(255, 200, 0);
  doc.rect(14, 14, pageWidth - 28, 22, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('MAKARIOS JUNIOR HIGH SCHOOL', pageWidth / 2, 23, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Laporan Tugas Belum Dinilai — Teacher Grading Hub', pageWidth / 2, 30.5, {
    align: 'center',
  });

  // 2. Teacher Identity & Summary Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 41, pageWidth - 28, 24, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(data.teacherName, 18, 49);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(data.teacherEmail, 18, 54.5);
  doc.text(`Tanggal Cetak: ${printedAt}`, 18, 60);

  // Right summary metrics inside box
  doc.setTextColor(180, 83, 9);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${data.totalUngraded} Siswa Belum Dinilai`, pageWidth - 18, 49, {
    align: 'right',
  });

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `${data.rows.length} Tugas · Kelengkapan Penilaian: ${data.overallGradingRate}%`,
    pageWidth - 18,
    55,
    { align: 'right' }
  );

  // 3. Ungraded Assignments Table
  autoTable(doc, {
    startY: 71,
    margin: { left: 14, right: 14, bottom: 20 },
    showHead: 'everyPage',
    head: [
      [
        'No.',
        'Kelas / Mata Pelajaran',
        'Nama Tugas',
        'Deadline',
        'Terkumpul',
        'Belum Dinilai',
        'Cek',
      ],
    ],
    body: [
      ...data.rows.map((r, idx) => [
        String(idx + 1),
        r.section ? `${r.courseName}\n(${r.section})` : r.courseName,
        r.assignmentTitle,
        r.dueDateText,
        `${r.turnedInCount}/${r.totalStudents}`,
        `${r.ungradedCount} siswa`,
        '',
      ]),
      [
        '',
        '',
        'TOTAL SISWA BELUM DINILAI',
        '',
        '',
        `${data.totalUngraded} siswa`,
        '',
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
      valign: 'middle',
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.8,
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
      valign: 'middle',
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 44, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 28, halign: 'center' },
      4: { cellWidth: 19, halign: 'center' },
      5: { cellWidth: 24, halign: 'center', fontStyle: 'bold', textColor: [180, 83, 9] },
      6: { cellWidth: 14, halign: 'center' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.row.index === data.rows.length) {
        hookData.cell.styles.fillColor = [254, 243, 199];
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.textColor = [15, 23, 42];
      }
    },
    didDrawPage: () => {
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      const totalPages = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Makarios Junior High School · Teacher Grading Hub (${printedAt})`,
        14,
        pageHeight - 10
      );
      doc.text(`Halaman ${currentPage} dari ${totalPages}`, pageWidth - 14, pageHeight - 10, {
        align: 'right',
      });
    },
  });

  doc.save(`Belum_Dinilai_${safeFileName(data.teacherName)}.pdf`);
}

export interface ProgressiveScoreMonthColumn {
  monthKey: string;
  headerLabel: string;
  rangeHint: string;
}

export interface ProgressiveScoreSubjectExportRow {
  no: number;
  subjectName: string;
  teacherName: string;
  monthScores: (number | null)[];
  monthCounts: string[];
  finalAverage: number | null;
  finalCounts: string;
}

export interface StudentProgressiveScoreReportData {
  schoolLevel: string;
  studentName: string;
  studentEmail: string;
  className: string;
  startMonthLabel: string;
  periodLabel: string;
  columns: ProgressiveScoreMonthColumn[];
  rows: ProgressiveScoreSubjectExportRow[];
  overallMonthAverages: (number | null)[];
  overallFinalAverage: number | null;
  totalGraded: number;
  totalAssignments: number;
}

function buildStudentProgressiveScorePDFDoc(
  data: StudentProgressiveScoreReportData
): jsPDF {
  const isLandscape = data.columns.length > 5;
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  const printedAt = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // 1. Golden-yellow header banner (#FFC800)
  doc.setFillColor(255, 200, 0);
  doc.rect(marginX, 12, pageWidth - marginX * 2, 20, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(data.schoolLevel.toUpperCase(), pageWidth / 2, 20.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Laporan Average Score Progresif per Mata Pelajaran', pageWidth / 2, 27.5, {
    align: 'center',
  });

  // 2. Student Identity & Summary Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(marginX, 36, pageWidth - marginX * 2, 23, 2, 2, 'FD');

  doc.setTextColor(29, 78, 216);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(data.studentName.toUpperCase(), marginX + 4, 43.5);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `${data.studentEmail}${data.className ? ` · Kelas: ${data.className}` : ''}`,
    marginX + 4,
    49.2
  );
  doc.text(
    `Bulan Awal: ${data.startMonthLabel} · Periode: ${data.periodLabel}`,
    marginX + 4,
    54.5
  );

  // Right-side cumulative overall summary
  const overallText =
    data.overallFinalAverage !== null ? `${data.overallFinalAverage}%` : '—';
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Rata-rata Akhir: ${overallText}`, pageWidth - marginX - 4, 44, {
    align: 'right',
  });

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Tugas Dinilai: ${data.totalGraded}/${data.totalAssignments}`,
    pageWidth - marginX - 4,
    50,
    { align: 'right' }
  );
  doc.text(`Tanggal Cetak: ${printedAt}`, pageWidth - marginX - 4, 55, {
    align: 'right',
  });

  // 3. Progressive Score Matrix Table
  const headRow = [
    'No.',
    'Mata Pelajaran',
    ...data.columns.map((c) => `${c.headerLabel}\n(${c.rangeHint})`),
    'Akhir',
  ];

  const bodyRows = data.rows.map((r) => [
    String(r.no),
    r.teacherName ? `${r.subjectName}\n${r.teacherName}` : r.subjectName,
    ...r.monthScores.map((score, idx) =>
      score !== null ? `${score}%\n(${r.monthCounts[idx]})` : '—'
    ),
    r.finalAverage !== null ? `${r.finalAverage}%\n(${r.finalCounts})` : '—',
  ]);

  const summaryRow = [
    '',
    'Rata-rata Progresif Semua Mata Pelajaran',
    ...data.overallMonthAverages.map((avg) => (avg !== null ? `${avg}%` : '—')),
    overallText,
  ];

  const subjectWidth = isLandscape ? 62 : 46;
  const noWidth = 9;
  const finalWidth = 20;
  const colCount = data.columns.length;
  const availableForMonths =
    pageWidth - marginX * 2 - noWidth - subjectWidth - finalWidth;
  const monthColWidth =
    colCount > 0 ? Math.max(15, Math.min(28, availableForMonths / colCount)) : 20;

  const columnStyles: Record<number, Record<string, unknown>> = {
    0: { cellWidth: noWidth, halign: 'center' },
    1: { cellWidth: subjectWidth, fontStyle: 'bold' },
  };
  for (let i = 0; i < colCount; i += 1) {
    columnStyles[2 + i] = { cellWidth: monthColWidth, halign: 'center' };
  }
  columnStyles[2 + colCount] = {
    cellWidth: finalWidth,
    halign: 'center',
    fontStyle: 'bold',
    fillColor: [255, 251, 235],
  };

  autoTable(doc, {
    startY: 64,
    margin: { left: marginX, right: marginX, bottom: 18 },
    showHead: 'everyPage',
    head: [headRow],
    body: [...bodyRows, summaryRow],
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: colCount > 4 ? 7.5 : 8,
      halign: 'center',
      valign: 'middle',
    },
    styles: {
      fontSize: colCount > 4 ? 7.5 : 8,
      cellPadding: 2.3,
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
      valign: 'middle',
      textColor: [15, 23, 42],
    },
    columnStyles,
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.row.index === bodyRows.length) {
        hookData.cell.styles.fillColor = [254, 243, 199];
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.textColor = [15, 23, 42];
      }
    },
    didDrawPage: () => {
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      const totalPages = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${data.schoolLevel} · Progressive Monthly Average (${printedAt})`,
        marginX,
        pageHeight - 9
      );
      doc.text(
        `Halaman ${currentPage} dari ${totalPages}`,
        pageWidth - marginX,
        pageHeight - 9,
        { align: 'right' }
      );
    },
  });

  return doc;
}

export function exportStudentProgressiveScoreToPDF(
  data: StudentProgressiveScoreReportData
): void {
  const doc = buildStudentProgressiveScorePDFDoc(data);
  const classTag = data.className ? `_${safeFileName(data.className)}` : '';
  doc.save(`Average_Score_Progresif_${safeFileName(data.studentName)}${classTag}.pdf`);
}

export async function exportBulkClassProgressiveScoresToZIP(
  studentsData: StudentProgressiveScoreReportData[],
  classLabel: string
): Promise<void> {
  const zip = new JSZip();
  const folderName = safeFileName(classLabel || 'Semua_Kelas') || 'Kelas';
  const usedNames = new Map<string, number>();

  for (const studentData of studentsData) {
    const doc = buildStudentProgressiveScorePDFDoc(studentData);
    const pdfArrayBuffer = doc.output('arraybuffer');

    const baseName = `Average_Score_${safeFileName(studentData.studentName) || 'Siswa'}`;
    const prevCount = usedNames.get(baseName) || 0;
    usedNames.set(baseName, prevCount + 1);
    const fileName =
      prevCount === 0 ? `${baseName}.pdf` : `${baseName}_${prevCount + 1}.pdf`;

    zip.file(`${folderName}/${fileName}`, pdfArrayBuffer);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, `Average_Score_Progresif_${folderName}.zip`);
}

