import type { FinSightQueryLog } from "./admin-store";

function escapeCsvCell(val: string | number | undefined): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(val: string | number | undefined): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportLogsAsCsv(logs: FinSightQueryLog[]) {
  const headers = [
    "Timestamp (ISO)",
    "Local Time",
    "Query",
    "Category",
    "Region",
    "Search Provider",
    "AI Model",
    "Sources Count",
    "Duration (ms)",
    "Status",
    "Error Message",
  ];

  const rows = logs.map((l) => [
    escapeCsvCell(l.timestamp),
    escapeCsvCell(new Date(l.timestamp).toLocaleString()),
    escapeCsvCell(l.query),
    escapeCsvCell(l.category),
    escapeCsvCell(l.region || "IN"),
    escapeCsvCell(l.provider),
    escapeCsvCell(l.model || ""),
    escapeCsvCell(l.sourcesCount),
    escapeCsvCell(l.durationMs ?? ""),
    escapeCsvCell(l.status),
    escapeCsvCell(l.errorMessage || ""),
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const dateStr = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `finsight-logs-${dateStr}.csv`);
}

export function exportLogsAsExcel(logs: FinSightQueryLog[]) {
  const rowsHtml = logs
    .map(
      (l) => `
      <tr>
        <td>${escapeHtml(new Date(l.timestamp).toLocaleString())}</td>
        <td>${escapeHtml(l.timestamp)}</td>
        <td>${escapeHtml(l.query)}</td>
        <td>${escapeHtml(l.category)}</td>
        <td>${escapeHtml(l.region || "IN")}</td>
        <td>${escapeHtml(l.provider)}</td>
        <td>${escapeHtml(l.model || "")}</td>
        <td>${escapeHtml(l.sourcesCount)}</td>
        <td>${escapeHtml(l.durationMs ?? "")}</td>
        <td>${escapeHtml(l.status)}</td>
        <td>${escapeHtml(l.errorMessage || "")}</td>
      </tr>`
    )
    .join("");

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background:#14213A;color:#ffffff;font-weight:bold;">
              <th>Local Time</th>
              <th>Timestamp (ISO)</th>
              <th>Query</th>
              <th>Category</th>
              <th>Region</th>
              <th>Search Provider</th>
              <th>AI Model</th>
              <th>Sources Count</th>
              <th>Duration (ms)</th>
              <th>Status</th>
              <th>Error Message</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
    </html>`;

  const blob = new Blob(["\uFEFF" + html], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const dateStr = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `finsight-logs-${dateStr}.xls`);
}

export function exportLogsAsPdf(logs: FinSightQueryLog[]) {
  const win = window.open("", "_blank", "width=1024,height=768");
  if (!win) return;

  const rowsHtml = logs
    .map(
      (l) => `
      <tr>
        <td>${escapeHtml(new Date(l.timestamp).toLocaleString())}</td>
        <td>${escapeHtml(l.query)}</td>
        <td>${escapeHtml(l.category)}</td>
        <td>${escapeHtml(l.provider)} / ${escapeHtml(l.model || "-")}</td>
        <td>${escapeHtml(l.sourcesCount)}</td>
        <td>${l.durationMs ? `${(l.durationMs / 1000).toFixed(1)}s` : "-"}</td>
        <td>${escapeHtml(l.status.toUpperCase())}${
        l.errorMessage ? `<br/><small>${escapeHtml(l.errorMessage)}</small>` : ""
      }</td>
      </tr>`
    )
    .join("");

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>FinSight Research Activity Logs</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #14213A; }
          h1 { font-size: 20px; margin: 0 0 4px; }
          p { font-size: 12px; color: #555; margin: 0 0 16px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #d9d4c7; padding: 8px; text-align: left; vertical-align: top; }
          th { background: #14213A; color: #fff; }
          tr:nth-child(even) { background: #fafaf8; }
        </style>
      </head>
      <body>
        <h1>FinSight AI — Research Activity Logs</h1>
        <p>Exported on ${escapeHtml(new Date().toLocaleString())} · Total entries: ${logs.length}</p>
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Query</th>
              <th>Category</th>
              <th>Engine (Search / AI)</th>
              <th>Sources</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}

