import * as XLSX from "xlsx";

export interface ParsedPriceLine {
  material_name: string;
  price: number;
  unit: string;
}

/**
 * Parse an Excel (.xlsx, .xls) or CSV file into price lines.
 * Tries to auto-detect columns by header names.
 */
export async function parsePriceFile(file: File): Promise<ParsedPriceLine[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];

  const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  if (rows.length < 2) return [];

  // Find header row (first row with recognizable column names)
  let headerIdx = -1;
  let colName = -1;
  let colPrice = -1;
  let colUnit = -1;

  const namePatterns = /^(наименование|название|материал|товар|позиция|name|item|product|description)/i;
  const pricePatterns = /^(цена|стоимость|price|cost|розница|опт)/i;
  const unitPatterns = /^(ед\.?\s*изм|единица|unit|ед\.|е\/и)/i;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i].map((c: any) => String(c).trim());
    const nIdx = row.findIndex((c: string) => namePatterns.test(c));
    const pIdx = row.findIndex((c: string) => pricePatterns.test(c));
    if (nIdx !== -1 && pIdx !== -1) {
      headerIdx = i;
      colName = nIdx;
      colPrice = pIdx;
      colUnit = row.findIndex((c: string) => unitPatterns.test(c));
      break;
    }
  }

  // Fallback: if no header found, assume col 0=name, 1=price (or 1=unit, 2=price)
  if (headerIdx === -1) {
    headerIdx = 0;
    colName = 0;
    // Check if column 1 looks numeric (price) or text (unit)
    const sampleRow = rows.length > 1 ? rows[1] : [];
    if (sampleRow.length >= 3 && isNaN(Number(sampleRow[1]))) {
      colUnit = 1;
      colPrice = 2;
    } else {
      colPrice = 1;
      colUnit = rows[0].length > 2 ? 2 : -1;
    }
  }

  const results: ParsedPriceLine[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    const name = String(row[colName] ?? "").trim();
    if (!name || name.length < 2) continue;

    const rawPrice = row[colPrice];
    const price = parseFloat(String(rawPrice).replace(/[^\d.,]/g, "").replace(",", ".")) || 0;
    const unit = colUnit >= 0 ? String(row[colUnit] ?? "").trim() || "шт" : "шт";

    results.push({ material_name: name, price, unit });
  }

  return results;
}
