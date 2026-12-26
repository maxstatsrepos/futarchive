import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";

export function carpetaDatos(): string {
  const base = process.env.APP_DATA_DIR
    ? process.env.APP_DATA_DIR
    : process.env.NODE_ENV === "production"
      ? process.env.APP_ROOT || process.cwd()
      : process.cwd();
  const dir = path.join(base, "datos");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function rutaLibro(nombre: string): string {
  return path.join(carpetaDatos(), `${nombre}.xlsx`);
}

export type Columna = { header: string; key: string; width?: number };

export async function escribirLibro(
  nombre: string,
  hojas: { nombre: string; columnas: Columna[]; filas: Record<string, unknown>[] }[],
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Buscador de Fútbol";
  wb.created = new Date();
  for (const h of hojas) {
    const ws = wb.addWorksheet(h.nombre);
    ws.columns = h.columnas.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F3B6E" } };
    for (const f of h.filas) ws.addRow(f);
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: h.columnas.length } };
    ws.views = [{ state: "frozen", ySplit: 1 }];
  }
  const ruta = rutaLibro(nombre);
  await wb.xlsx.writeFile(ruta);
  return ruta;
}

export async function leerLibro(nombre: string): Promise<Record<string, unknown>[]> {
  const ruta = rutaLibro(nombre);
  if (!fs.existsSync(ruta)) return [];
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(ruta);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const headers: string[] = [];
  ws.getRow(1).eachCell((c) => headers.push(String(c.value ?? "")));
  const filas: Record<string, unknown>[] = [];
  ws.eachRow((row, idx) => {
    if (idx === 1) return;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      const v = row.getCell(i + 1).value;
      obj[h] = v && typeof v === "object" && "result" in v ? (v as { result: unknown }).result : v;
    });
    filas.push(obj);
  });
  return filas;
}

export function existeDatos(): boolean {
  return fs.existsSync(rutaLibro("partidos")) && fs.existsSync(rutaLibro("equipos"));
}
