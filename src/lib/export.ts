type Row = Record<string, unknown>;

function cell(v: unknown) {
  if (v === null || v === undefined) return "";
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

function download(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportCSV(rows: Row[], name: string) {
  const first = rows[0];
  if (!first) return;
  const headers = Object.keys(first);
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => esc(cell(r[h]))).join(","))].join("\n");
  download("\ufeff" + csv, `${name}.csv`, "text/csv;charset=utf-8");
}

export function exportExcel(rows: Row[], name: string) {
  const first = rows[0];
  if (!first) return;
  const headers = Object.keys(first);
  const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const r = (vals: string[]) => `<Row>${vals.map((v) => `<Cell><Data ss:Type="String">${x(v)}</Data></Cell>`).join("")}</Row>`;
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Reportly"><Table>${r(headers)}${rows.map((row) => r(headers.map((h) => cell(row[h])))).join("")}</Table></Worksheet></Workbook>`;
  download(xml, `${name}.xls`, "application/vnd.ms-excel");
}
