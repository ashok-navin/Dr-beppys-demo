"use client";

import React, { useRef, useState } from "react";
import { Upload, Download, X, FileSpreadsheet, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { parseExcelFile } from "@/lib/excel";

export interface ImportSummary {
  imported: number;
  updated: number;
  skipped: number;
  errors: string[];
}

interface ExcelImportModalProps {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  onDownloadTemplate: () => void;
  onImportRows: (rows: Record<string, unknown>[]) => Promise<ImportSummary>;
  onImportFile?: (file: File) => Promise<ImportSummary>;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  open,
  title,
  description,
  onClose,
  onDownloadTemplate,
  onImportRows,
  onImportFile,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [parseError, setParseError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportSummary | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    if (busy) return;
    setSelectedFile(null);
    setFileName("");
    setRows([]);
    setParseError("");
    setResult(null);
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError("");
    setResult(null);
    setSelectedFile(file);
    setFileName(file.name);
    try {
      const parsed = await parseExcelFile(file);
      if (parsed.length === 0) {
        setParseError("The selected sheet has no data rows.");
        setRows([]);
      } else if (parsed.length > 500) {
        setParseError(`Found ${parsed.length} rows. Please split imports into batches of 500 or fewer.`);
        setRows([]);
      } else {
        setRows(parsed);
      }
    } catch {
      setParseError("Could not read this file. Please upload a valid .xlsx, .xls, or .csv file.");
      setRows([]);
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    if (rows.length === 0 || busy) return;
    setBusy(true);
    setParseError("");
    try {
      const useRawFile =
        Boolean(onImportFile && selectedFile && selectedFile.name.toLowerCase().endsWith(".xlsx"));
      const summary = useRawFile
        ? await onImportFile!(selectedFile!)
        : await onImportRows(rows);
      setResult(summary);
    } catch (err: any) {
      setParseError(err?.message || "Import failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FBF7EA] border border-[#C59B27]/40 text-[#9E7B1B] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-[#1E1916] text-base">{title}</h2>
              <p className="text-xs text-stone-500 mt-0.5">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Template download */}
        <div className="flex items-center justify-between gap-3 bg-[#FAF8F4] border border-[#E8E1D3] rounded-2xl p-3.5">
          <span className="text-xs text-stone-600">Need the exact column format?</span>
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B81D24] hover:underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download Sample (.xlsx)
          </button>
        </div>

        {/* File picker */}
        <div>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
            id="excel-import-input"
          />
          <label
            htmlFor="excel-import-input"
            className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-stone-300 hover:border-[#B81D24] rounded-2xl p-6 text-center cursor-pointer transition bg-stone-50/60"
          >
            <Upload className="w-6 h-6 text-[#B81D24]" />
            <span className="text-sm font-semibold text-[#1E1916]">
              {fileName ? fileName : "Choose Excel (.xlsx, .xls) or CSV file"}
            </span>
            <span className="text-xs text-stone-500">
              {rows.length > 0 ? `${rows.length} rows ready to import` : "Max 500 rows per upload"}
            </span>
          </label>
        </div>

        {parseError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{parseError}</span>
          </div>
        )}

        {result && (
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#E8E1D3] p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#1E1916]">
              <CheckCircle2 className="w-4 h-4 text-[#2E6B34]" />
              <span>
                Import complete: {result.imported} added, {result.updated} updated, {result.skipped} skipped
              </span>
            </div>
            {result.errors.length > 0 && (
              <ul className="max-h-32 overflow-y-auto space-y-1 text-red-700 pl-6 list-disc">
                {result.errors.slice(0, 15).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
                {result.errors.length > 15 && (
                  <li>...and {result.errors.length - 15} more row errors.</li>
                )}
              </ul>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={resetAndClose}
            disabled={busy}
            className="px-4 py-2.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            {result ? "Done" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={rows.length === 0 || busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B81D24] hover:bg-[#96141A] disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {busy ? "Importing..." : `Import ${rows.length || ""} Rows`}
          </button>
        </div>
      </div>
    </div>
  );
};
