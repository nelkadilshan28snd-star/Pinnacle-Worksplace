import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Upload,
} from 'lucide-react';
import { GpsActivity } from '../types/gps';
import { getAllMembers } from '../utils/compliance';
import {
  exportDeptComplianceCSV,
  exportDeptComplianceExcel,
  exportGPSReportCSV,
  exportGPSReportExcel,
  exportMemberExcel,
  exportMemberPDF,
  importGPSCSVFile,
} from '../utils/csv';

interface ReportsCenterViewProps {
  activities: GpsActivity[];
  customEmployees: string[];
  managerNotes: Record<string, string>;
  onImportActivities: (nextActivities: GpsActivity[]) => void;
}

export const ReportsCenterView: React.FC<ReportsCenterViewProps> = ({
  activities,
  customEmployees,
  managerNotes,
  onImportActivities,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const members = useMemo(
    () => getAllMembers(activities, customEmployees),
    [activities, customEmployees]
  );
  const [selectedMember, setSelectedMember] = useState<string>('ALL');
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = await importGPSCSVFile(file, activities);
      if (result.updatedCount === 0) {
        setImportStatus({
          type: 'error',
          message: `No matching Ref Nos found in "${file.name}". Please upload a CSV exported from Report #1.`,
        });
      } else {
        onImportActivities(result.updatedActivities);
        setImportStatus({
          type: 'success',
          message: `Successfully updated ${result.updatedCount} activities from "${file.name}"${
            result.skippedCount > 0
              ? ` (${result.skippedCount} unmatched rows skipped)`
              : ''
          }.`,
        });
      }
    } catch {
      setImportStatus({
        type: 'error',
        message: `Unable to read "${file.name}". Please ensure it is a valid CSV file.`,
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Export Center (Member Workplan Report removed; Member PDF & Excel added) */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5">
        <div>
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Reports Export Center (PDF, Excel &amp; CSV)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Download executive-ready PDFs or Excel/CSV workbooks with Target, Dec 31 – Mar Actuals, Achieved %, and Risk levels.
            </p>
          </div>

          <div className="mt-4 divide-y divide-slate-200">
            {/* 1. Master 1414 GPS Report */}
            <div className="py-4 first:pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileSpreadsheet className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                  <span>1. Finance 1414 GPS Master Report</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Full activity register with Targets, monthly actuals (Dec 31, Jan, Feb, Mar), Achieved %, Remaining Gap, Risk Level, and Status.
                </p>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                  {activities.length} activities · Excel (.xlsx) &amp; CSV
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => exportGPSReportExcel(activities)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-md hover:bg-[#172e6e] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => exportGPSReportCSV(activities)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  CSV
                </button>
              </div>
            </div>

            {/* 2. Member-wise PDF & Excel Export */}
            <div className="py-4 space-y-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileText className="w-4 h-4 text-rose-700 shrink-0" />
                  <span>2. Member-Wise Performance Report (PDF &amp; Excel)</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Select any employee (or All Employees) to generate a formatted corporate PDF report or multi-sheet Excel workbook showing their targets, monthly figures, and risk status.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Select employee for PDF or Excel export"
                  value={selectedMember}
                  onChange={(e) => setSelectedMember(e.target.value)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-md bg-white text-slate-900 min-w-[210px]"
                >
                  <option value="ALL">
                    All Active Employees ({members.length})
                  </option>
                  {members.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    exportMemberPDF(activities, selectedMember, customEmployees)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-rose-700 rounded-md hover:bg-rose-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download PDF
                </button>

                <button
                  type="button"
                  onClick={() =>
                    exportMemberExcel(
                      activities,
                      selectedMember,
                      customEmployees
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] rounded-md hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Excel
                </button>
              </div>
            </div>

            {/* 3. Dept Strategy Compliance Summary */}
            <div className="py-4 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    3. Dept Strategy Compliance &amp; Risk Summary
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Summary across all {members.length} active employees with workload, GPS achievement, evidence rate, weighted compliance score, strategy rating, and manager review notes.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    exportDeptComplianceExcel(
                      activities,
                      customEmployees,
                      managerNotes
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportDeptComplianceCSV(
                      activities,
                      customEmployees,
                      managerNotes
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right: Bulk CSV Import with Clear Purpose Guide */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5">
        <div>
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Bulk Update via CSV Import
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Optional shortcut to update multiple rows at once from an exported CSV file.
            </p>
          </div>

          <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
              <Info className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" />
              <span>What is this Import used for?</span>
            </div>
            <p className="leading-relaxed">
              Since you can enter achievements manually in the{' '}
              <strong>Finance 1414 GPS</strong> tab, you only need Import when
              you download <strong>Report #1 (Excel/CSV)</strong>, update
              figures offline (or collect monthly numbers from team members),
              and want to upload all updates in one step.
            </p>
            <div className="text-[11px] text-slate-600 pt-1">
              <strong>Columns updated automatically by Ref No:</strong>{' '}
              <span className="font-mono">
                Target, Dec 31 Actual, Jan Actual, Feb Actual, Mar Actual, Status
              </span>
            </div>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className="mt-4 border border-dashed border-slate-300 rounded-lg p-6 text-center bg-slate-50/70"
          >
            <Upload className="w-6 h-6 text-slate-400 mx-auto" />
            <div className="mt-2 text-xs font-semibold text-slate-800">
              Select your updated CSV file
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Matches rows using <span className="font-mono">Ref No</span> (e.g.
              1.1.1) and updates the dashboard instantly.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => handleFile(e.target.files?.[0])}
              className="hidden"
              id="gps-csv-import-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F2942] bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose CSV File
            </button>
          </div>

          {importStatus && (
            <div
              role="status"
              className={`mt-4 px-3.5 py-2.5 rounded-md border text-xs font-medium ${
                importStatus.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {importStatus.message}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
