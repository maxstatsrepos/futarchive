"use client";

import { useState } from "react";
import type { EquipoMini } from "@/lib/types";

/**
 * Escudo del equipo. Si existe logo local lo muestra; si falta (o falla)
 * usa un escudo con las iniciales del equipo.
 */
export function Logo({ equipo, size = 20 }: { equipo: Pick<EquipoMini, "nombre" | "siglas" | "color" | "logo">; size?: number }) {
  const [fallo, setFallo] = useState(false);
  if (equipo.logo && !fallo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={equipo.logo} alt={equipo.nombre} width={size} height={size} onError={() => setFallo(true)} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" role="img" aria-label={equipo.nombre}>
      <path d="M3 3h18v10c0 5-4 7.5-9 9-5-1.5-9-4-9-9V3z" fill={equipo.color} />
      <path d="M3 3h18v3.2H3z" fill="rgba(255,255,255,.22)" />
      <text x="12" y="15.2" textAnchor="middle" fontSize={equipo.siglas.length > 2 ? 7.2 : 9} fontWeight="700" fill="#fff" fontFamily="Segoe UI, Roboto, sans-serif">
        {equipo.siglas.slice(0, 3)}
      </text>
    </svg>
  );
}
