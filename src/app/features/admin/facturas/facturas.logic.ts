type Reg = Record<string, unknown>;

export const numeroPendiente = (p: Reg): string => String(p['numero'] ?? p['numeroOperacion'] ?? p['id'] ?? '');

export function tipoPendiente(p: Reg): string {
  const t = String(p['tipo'] ?? '').toLowerCase();
  if (t.includes('inscrip')) return 'Inscripción';
  if (t.includes('venta')) return 'Venta';
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Operación';
}

export function clientePendiente(p: Reg): string {
  const c = p['cliente'];
  if (typeof c === 'string') return c;
  const o = (c ?? {}) as Reg;
  return String(o['nombre'] ?? o['razonSocial'] ?? p['clienteId'] ?? '');
}

/** Cuerpo de `POST /admin/facturas` para una operación pendiente. */
export function origenPendiente(p: Reg): Record<string, string> {
  const n = numeroPendiente(p);
  return String(p['tipo'] ?? '').toLowerCase().includes('inscrip') ? { inscripcionId: n } : { ventaId: n };
}

/** Estado legible de una factura (E registrada, A anulada, sin número = pendiente). */
export function estadoFacturaTexto(f: Reg): string {
  if (f['estadoNombre']) return String(f['estadoNombre']);
  if (f['estado'] === 'A') return 'Anulada';
  if (f['numeroSri'] || f['numSri'] || (f['numComprobante'] && f['claveAcceso'])) return 'Emitida';
  return 'Pendiente de número';
}

export const PATRON_NUM_COMPROBANTE = '^\\d{3}-\\d{3}-\\d{9}$';
export const PATRON_CLAVE_ACCESO = '^\\d{49}$';
