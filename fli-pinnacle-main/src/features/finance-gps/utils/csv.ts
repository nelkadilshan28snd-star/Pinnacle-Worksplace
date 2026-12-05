import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  DEPARTMENT_GOAL,
  PRIORITIES,
  STATUS_OPTIONS,
} from '../data/defaultGpsData';
import { ActivityStatus, GpsActivity } from '../types/gps';
import {
  analyzeActivity,
  calcEmployeeAnalysis,
  formatFigure,
  splitOwners,
} from './compliance';
import { calculateStrategyComplianceRatings } from './strategyCompliance.js';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, rows: unknown[][]): void {
  const bom = '\uFEFF';
  const csv = rows
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\r\n');
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function downloadExcelSheet(
  filename: string,
  sheets: Array<{ name: string; rows: unknown[][] }>
): void {
  const wb = XLSX.utils.book_new();
  sheets.forEach((s) => {
    const ws = XLSX.utils.aoa_to_sheet(s.rows);
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  });
  XLSX.writeFile(wb, filename);
}

function buildMasterRows(activities: GpsActivity[]): unknown[][] {
  const header = [
    'Ref No',
    'Priority',
    'Strategy',
    'Activity Description',
    'Person Responsible',
    'Owner Detail',
    'Frequency',
    'Date of Completion',
    'Measure / Target (KPI)',
    'Target',
    'Unit',
    'Dec 31 Actual',
    'Jan Actual',
    'Feb Actual',
    'Mar Actual',
    'Achieved',
    'Achievement %',
    'Remaining Gap',
    'Risk Level',
    'Status',
    'Evidence Verified',
  ];

  return [
    header,
    ...activities.map((a) => {
      const an = analyzeActivity(a);
      return [
        a.ref,
        PRIORITIES[a.p].fullTitle,
        a.strategy,
        a.activity,
        a.owner,
        a.ownerDetail ?? '',
        a.freq,
        a.due,
        a.kpi,
        a.target,
        a.unit,
        a.dec ?? '',
        a.jan ?? '',
        a.feb ?? '',
        a.mar ?? '',
        an.achieved,
        `${an.achievementPct}%`,
        an.remaining,
        an.riskLevel,
        a.status,
        a.verified === true ? 'Yes' : 'No',
      ];
    }),
  ];
}

export function exportGPSReportCSV(activities: GpsActivity[]): void {
  downloadCsv(
    'Finance_Department_1414_GPS_2026-27_Master.csv',
    buildMasterRows(activities)
  );
}

export function exportGPSReportExcel(activities: GpsActivity[]): void {
  downloadExcelSheet('Finance_Department_1414_GPS_2026-27_Master.xlsx', [
    { name: 'Finance 1414 GPS', rows: buildMasterRows(activities) },
  ]);
}

function buildDeptComplianceRows(
  activities: GpsActivity[],
  customEmployees: string[],
  managerNotes: Record<string, string>
): unknown[][] {
  const list = calcEmployeeAnalysis(activities, customEmployees);
  const ratings = calculateStrategyComplianceRatings(
    activities,
    list.map((employee) => employee.member),
    (activity) => analyzeActivity(activity).clampedPct
  );
  const ratingsByMember = new Map(
    ratings.map((rating) => [rating.member, rating])
  );
  const header = [
    'Employee',
    'Assigned Activities',
    'Daily',
    'Weekly',
    'Monthly',
    'One-off / LRA',
    'Achieved Count',
    'Target Achievement %',
    'Remaining Gap %',
    'Risk Level',
    'Evidence Verified %',
    'Compliance Score',
    'Strategy Rating',
    'Manager Review Note',
  ];
  return [
    header,
    ...list.map((employee) => {
      const rating = ratingsByMember.get(employee.member);
      return [
        employee.member,
        employee.total,
        employee.daily,
        employee.weekly,
        employee.monthly,
        employee.oneoff,
        employee.achievedCount,
        `${employee.avgAchievementPct}%`,
        `${employee.riskPct}%`,
        employee.riskLevel,
        `${rating?.evidenceRate ?? 0}%`,
        `${rating?.score ?? 0}%`,
        rating ? `${rating.grade} — ${rating.label}` : 'C — Action Required',
        managerNotes[employee.member] ?? '',
      ];
    }),
  ];
}

export function exportDeptComplianceExcel(
  activities: GpsActivity[],
  customEmployees: string[],
  managerNotes: Record<string, string> = {}
): void {
  const rows = buildDeptComplianceRows(activities, customEmployees, managerNotes);
  downloadExcelSheet('Finance_Dept_Strategy_Compliance_Summary_2026-27.xlsx', [
    { name: 'Dept Compliance Summary', rows },
  ]);
}

export function exportDeptComplianceCSV(
  activities: GpsActivity[],
  customEmployees: string[],
  managerNotes: Record<string, string> = {}
): void {
  downloadCsv(
    'Finance_Dept_Strategy_Compliance_Summary_2026-27.csv',
    buildDeptComplianceRows(activities, customEmployees, managerNotes)
  );
}

export function exportMemberExcel(
  activities: GpsActivity[],
  member: string,
  customEmployees: string[]
): void {
  if (member === 'ALL') {
    const allEmp = calcEmployeeAnalysis(activities, customEmployees);
    const sheets = [
      {
        name: 'All Members Summary',
        rows: [
          [
            'Employee',
            'Total Tasks',
            'Achieved',
            'Avg Achievement %',
            'Target Gap %',
            'Risk Level',
          ],
          ...allEmp.map((e) => [
            e.member,
            e.total,
            e.achievedCount,
            `${e.avgAchievementPct}%`,
            `${e.riskPct}%`,
            e.riskLevel,
          ]),
        ],
      },
      ...allEmp.map((e) => ({
        name: e.member,
        rows: buildMasterRows(e.rows),
      })),
    ];
    downloadExcelSheet('Finance_1414_GPS_All_Members_2026-27.xlsx', sheets);
    return;
  }

  const mine = activities.filter((a) => splitOwners(a.owner).includes(member));
  downloadExcelSheet(
    `Finance_1414_GPS_${member.replace(/\s+/g, '_')}_2026-27.xlsx`,
    [{ name: member, rows: buildMasterRows(mine) }]
  );
}

export function exportMemberPDF(
  activities: GpsActivity[],
  member: string,
  customEmployees: string[]
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  const targets =
    member === 'ALL'
      ? calcEmployeeAnalysis(activities, customEmployees)
      : calcEmployeeAnalysis(activities, customEmployees).filter(
          (e) => e.member === member
        );

  targets.forEach((emp, idx) => {
    if (idx > 0) doc.addPage();

    // Corporate Header Banner
    doc.setFillColor(15, 41, 66);
    doc.rect(0, 0, pageWidth, 72, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(
      `Finance Department 1414 GPS — Member Performance Report`,
      36,
      28
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(
      `${DEPARTMENT_GOAL.period}  |  Target Date: ${DEPARTMENT_GOAL.targetDate}`,
      36,
      46
    );
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(DEPARTMENT_GOAL.title, 36, 60, { maxWidth: pageWidth - 72 });

    // Employee Summary Strip
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(36, 86, pageWidth - 72, 48, 4, 4, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(emp.member, 50, 108);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Assigned Tasks: ${emp.total}  (${emp.daily} Daily · ${emp.weekly} Weekly · ${emp.monthly} Monthly · ${emp.oneoff} One-off/LRA)`,
      50,
      124
    );

    // Right KPI metrics inside strip
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 138);
    doc.text(
      `Target Achieved: ${emp.avgAchievementPct}%`,
      pageWidth - 320,
      108
    );
    doc.setTextColor(180, 83, 9);
    doc.text(`Target Gap: ${emp.riskPct}%`, pageWidth - 180, 108);

    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Achieved Count: ${emp.achievedCount}/${emp.total}   |   Risk Rating: ${emp.riskLevel}`,
      pageWidth - 320,
      124
    );

    // Table of Member Activities
    const tableBody = emp.rows.map((a) => {
      const an = analyzeActivity(a);
      return [
        a.ref,
        `${a.p}\n${a.strategy}`,
        a.activity,
        `${a.freq}\n${a.due}`,
        formatFigure(a.target, a.unit),
        a.dec !== null ? String(a.dec) : '—',
        a.jan !== null ? String(a.jan) : '—',
        a.feb !== null ? String(a.feb) : '—',
        a.mar !== null ? String(a.mar) : '—',
        `${formatFigure(an.achieved, a.unit)} (${an.achievementPct}%)`,
        an.riskLevel,
        a.status,
      ];
    });

    autoTable(doc, {
      startY: 148,
      margin: { left: 36, right: 36 },
      head: [
        [
          'Ref',
          'Priority & Strategy',
          'Activity',
          'Freq / Due',
          'Target',
          'Dec 31',
          'Jan',
          'Feb',
          'Mar',
          'Achieved',
          'Risk',
          'Status',
        ],
      ],
      body:
        tableBody.length > 0
          ? tableBody
          : [
              [
                '—',
                '—',
                'No activities assigned yet.',
                '—',
                '—',
                '—',
                '—',
                '—',
                '—',
                '0%',
                '—',
                '—',
              ],
            ],
      styles: {
        fontSize: 7.5,
        cellPadding: 4,
        valign: 'top',
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [15, 41, 66],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 34, fontStyle: 'bold' },
        1: { cellWidth: 115 },
        2: { cellWidth: 165 },
        3: { cellWidth: 55 },
        4: { cellWidth: 52, halign: 'right' },
        5: { cellWidth: 36, halign: 'right' },
        6: { cellWidth: 36, halign: 'right' },
        7: { cellWidth: 36, halign: 'right' },
        8: { cellWidth: 36, halign: 'right' },
        9: { cellWidth: 68, halign: 'right', fontStyle: 'bold' },
        10: { cellWidth: 60 },
        11: { cellWidth: 54 },
      },
    });
  });

  const fileLabel =
    member === 'ALL' ? 'All_Members' : member.replace(/\s+/g, '_');
  doc.save(`Finance_1414_GPS_${fileLabel}_Report_2026-27.pdf`);
}

function parseNullableNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (s === '' || s === '—' || s === '-') return null;
  const n = Number(s.replace(/,/g, '').replace(/%/g, ''));
  return Number.isNaN(n) ? null : Math.max(0, n);
}

function parseNullableBoolean(raw: unknown): boolean | null {
  const value = String(raw ?? '').trim().toLowerCase();
  if (['true', 'yes', 'y', '1', 'verified'].includes(value)) return true;
  if (['false', 'no', 'n', '0', 'unverified'].includes(value)) return false;
  return null;
}

function normalizeStatus(
  raw: unknown,
  fallback: ActivityStatus
): ActivityStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  const found = STATUS_OPTIONS.find((opt) => opt.toLowerCase() === s);
  return found ?? fallback;
}

export interface ImportResult {
  updatedActivities: GpsActivity[];
  updatedCount: number;
  skippedCount: number;
}

export function parseCsvRows(csvText: string): string[][] {
  const text = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      inQuotes = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      row.push(cell);
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = '';
      if (character === '\r' && text[index + 1] === '\n') index++;
    } else {
      cell += character;
    }
  }

  if (inQuotes) throw new Error('CSV contains an unterminated quoted field.');
  row.push(cell);
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

export async function importGPSCSVFile(
  file: File,
  currentActivities: GpsActivity[]
): Promise<ImportResult> {
  const rows = parseCsvRows(await file.text());
  if (rows.length < 2) {
    return { updatedActivities: currentActivities, updatedCount: 0, skippedCount: 0 };
  }

  const header = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
  const colIdx = {
    ref: header.findIndex((h) => h === 'ref no' || h === 'ref' || h === 'no'),
    target: header.findIndex((h) => h === 'target'),
    dec: header.findIndex((h) => h.startsWith('dec')),
    jan: header.findIndex((h) => h.startsWith('jan')),
    feb: header.findIndex((h) => h.startsWith('feb')),
    mar: header.findIndex((h) => h.startsWith('mar')),
    status: header.findIndex((h) => h === 'status' || h.includes('status')),
    verified: header.findIndex(
      (h) => h === 'evidence verified' || h === 'verified'
    ),
  };

  if (colIdx.ref === -1) colIdx.ref = 0;

  const nextActivities = currentActivities.map((a) => ({ ...a }));
  let updatedCount = 0;
  let skippedCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    if (!cols || cols.length === 0) continue;

    const ref = String(cols[colIdx.ref] ?? '').trim();
    if (!ref) {
      skippedCount++;
      continue;
    }

    const targetItem = nextActivities.find((a) => a.ref === ref);
    if (!targetItem) {
      skippedCount++;
      continue;
    }

    if (colIdx.target !== -1) {
      const tVal = parseNullableNumber(cols[colIdx.target]);
      if (tVal !== null) targetItem.target = tVal;
    }
    if (colIdx.dec !== -1) {
      targetItem.dec = parseNullableNumber(cols[colIdx.dec]);
    }
    if (colIdx.jan !== -1) {
      targetItem.jan = parseNullableNumber(cols[colIdx.jan]);
    }
    if (colIdx.feb !== -1) {
      targetItem.feb = parseNullableNumber(cols[colIdx.feb]);
    }
    if (colIdx.mar !== -1) {
      targetItem.mar = parseNullableNumber(cols[colIdx.mar]);
    }
    if (colIdx.status !== -1) {
      targetItem.status = normalizeStatus(cols[colIdx.status], targetItem.status);
    }
    if (colIdx.verified !== -1) {
      const verified = parseNullableBoolean(cols[colIdx.verified]);
      if (verified !== null) targetItem.verified = verified;
    }

    updatedCount++;
  }

  return { updatedActivities: nextActivities, updatedCount, skippedCount };
}
