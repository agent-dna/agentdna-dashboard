/** Quotes a cell, and stops spreadsheets from running text like "=cmd()" as a formula. */
function toCell(value: string | number) {
  const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${String(text).replaceAll('"', '""')}"`;
}

export function toCsv(rows: readonly (readonly (string | number)[])[]) {
  return rows.map((row) => row.map(toCell).join(",")).join("\n");
}

export function downloadCsv(filename: string, csv: string) {
  // The BOM makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
