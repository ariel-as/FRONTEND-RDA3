/** Gráfico del dashboard: ventas de los últimos 7 días a partir de GET /admin/reportes/ventas (porDia). */

export interface DiaVentas {
  fecha: string;
  etiqueta: string;
  total: number;
  ventas: number;
  pct: number;
}
export interface VentasSemana {
  dias: DiaVentas[];
  total: number;
  ventas: number;
}

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const iso = (d: Date): string => d.toLocaleDateString('en-CA');

/** Rango de 7 días que termina hoy (mismo formato de fechas que la pantalla Reportes). */
export function rangoSemana(hoy = new Date()): { desde: string; hasta: string } {
  const desde = new Date(hoy);
  desde.setDate(hoy.getDate() - 6);
  return { desde: iso(desde), hasta: iso(hoy) };
}

/** Suma local y web por día, completa con 0 los días sin ventas y calcula el largo de cada barra. */
export function ventasSemana(datos: unknown, hoy = new Date()): VentasSemana {
  const filas = ((datos as { porDia?: unknown } | null)?.porDia ?? []) as Record<string, unknown>[];
  const porFecha = new Map<string, { total: number; ventas: number }>();
  for (const f of Array.isArray(filas) ? filas : []) {
    const fecha = String(f['fecha'] ?? '').slice(0, 10);
    if (!fecha) continue;
    const previo = porFecha.get(fecha) ?? { total: 0, ventas: 0 };
    porFecha.set(fecha, { total: previo.total + (Number(f['total']) || 0), ventas: previo.ventas + (Number(f['ventas']) || 0) });
  }
  const dias: DiaVentas[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(hoy);
    d.setDate(hoy.getDate() - i);
    const fecha = iso(d);
    const v = porFecha.get(fecha) ?? { total: 0, ventas: 0 };
    dias.push({ fecha, etiqueta: `${DIAS[d.getDay()]} ${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`, total: Math.round(v.total * 100) / 100, ventas: v.ventas, pct: 0 });
  }
  const max = Math.max(...dias.map((d) => d.total), 0);
  dias.forEach((d) => (d.pct = max > 0 ? Math.round((d.total / max) * 100) : 0));
  return {
    dias,
    total: Math.round(dias.reduce((t, d) => t + d.total, 0) * 100) / 100,
    ventas: dias.reduce((t, d) => t + d.ventas, 0),
  };
}
