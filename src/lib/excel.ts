import * as XLSX from "xlsx";

/**
 * Exports an array of flat objects to a formatted .xlsx Excel workbook and triggers browser download.
 */
export function exportToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, unknown>[]
): void {
  const safeRows = rows.length > 0 ? rows : [{}];
  const ws = XLSX.utils.json_to_sheet(safeRows);

  // Auto-fit column widths based on header and cell content (clamped 12..42 chars)
  const headers = Object.keys(safeRows[0] || {});
  ws["!cols"] = headers.map((h) => {
    const maxLen = safeRows.reduce((max, r) => {
      const val = r[h] === null || r[h] === undefined ? "" : String(r[h]);
      return Math.max(max, val.length);
    }, h.length);
    return { wch: Math.min(42, Math.max(12, maxLen + 3)) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const outName = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, outName);
}

/**
 * Parses an uploaded .xlsx, .xls, or .csv file into an array of row objects using the first sheet.
 */
export async function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  if (!ws) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
}
