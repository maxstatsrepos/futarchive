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

function valorCelda(v: unknown): unknown {
  if (v && typeof v === "object" && "result" in v) return (v as { result: unknown }).result;
  return v;
}

async function leerFilasYHeaders(ruta: string): Promise<{ headers: string[]; filas: Record<string, unknown>[] }> {
  if (!fs.existsSync(ruta)) return { headers: [], filas: [] };
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(ruta);
  const ws = wb.worksheets[0];
  if (!ws) return { headers: [], filas: [] };
  const headers: string[] = [];
  ws.getRow(1).eachCell((c) => headers.push(String(c.value ?? "")));
  const filas: Record<string, unknown>[] = [];
  ws.eachRow((row, idx) => {
    if (idx === 1) return;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => { obj[h] = valorCelda(row.getCell(i + 1).value); });
    filas.push(obj);
  });
  return { headers, filas };
}

/** Añade filas nuevas sin borrar las existentes. Deduplica por la clave indicada. */
export async function agregarFilas(
  nombre: string,
  columnas: Columna[],
  filasNuevas: Record<string, unknown>[],
  clave: string[],
) {
  const ruta = rutaLibro(nombre);
  const existentes = await leerFilasYHeaders(ruta);
  const headers = existentes.headers.length ? existentes.headers : columnas.map((c) => c.header);
  const claveDe = (f: Record<string, unknown>) => clave.map((k) => String(f[k] ?? "")).join("|");
  const vistas = new Set(existentes.filas.map(claveDe));

  const wb = new ExcelJS.Workbook();
  if (fs.existsSync(ruta)) {
    await wb.xlsx.readFile(ruta);
  }
  let ws = wb.worksheets[0];
  if (!ws) {
    ws = wb.addWorksheet("Datos");
    ws.columns = columnas.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F3B6E" } };
  }

  let añadidas = 0;
  for (const f of filasNuevas) {
    const k = claveDe(f);
    if (vistas.has(k)) continue;
    vistas.add(k);
    const rowData: Record<string, unknown> = {};
    for (const h of headers) rowData[h] = f[h] ?? null;
    ws.addRow(rowData);
    añadidas++;
  }

  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  await wb.xlsx.writeFile(ruta);
  return añadidas;
}

/** Compatibilidad: escribe/crea un libro desde cero (solo si no existe o quieres resetear). */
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
  const { filas } = await leerFilasYHeaders(rutaLibro(nombre));
  return filas;
}

export function existeDatos(): boolean {
  return fs.existsSync(rutaLibro("partidos")) && fs.existsSync(rutaLibro("equipos"));
}
