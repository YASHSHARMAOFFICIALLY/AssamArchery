/** Quotes a value. A leading = + - or @ would run as a formula in Excel, so it gets an apostrophe. */
function toCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function toCsv(rows: string[][]) {
  return rows.map((row) => row.map(toCell).join(",")).join("\r\n");
}

/** Saves a table that opens in Excel. */
export function downloadCsv(name: string, rows: string[][]) {
  // The first character tells Excel the text is UTF-8, so Assamese names stay readable.
  const file = new Blob(["\uFEFF", toCsv(rows)], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
