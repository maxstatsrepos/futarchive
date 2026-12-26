interface Props {
  mensaje: string | null;
  ingestando: boolean;
  totalGlobal: number;
}

export function StatusBar({ mensaje, ingestando, totalGlobal }: Props) {
  return (
    <footer className="h-6 shrink-0 border-t border-line bg-panel text-[10.5px] text-muted flex items-center px-3 gap-4 relative overflow-hidden">
      <span className="flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-win" /> Base de datos local conectada
      </span>
      <span className="truncate flex-1">{mensaje}</span>
      <span>{totalGlobal.toLocaleString("es")} partidos almacenados</span>
      <span>Modo offline · datos de demostración</span>
      {ingestando && (
        <div className="absolute left-0 bottom-0 h-[2px] w-full bg-brand/15">
          <div className="h-full w-1/4 bg-brand-2" style={{ animation: "indeterminado 1.1s linear infinite" }} />
        </div>
      )}
    </footer>
  );
}
