/** Lógica pura de admin-rutinas.controller.js: formato del detalle, validación y ficha del cliente. */
type Obj = Record<string, unknown>;

export const NIVELES = [{ valor: 'PRI', texto: 'Principiante' }, { valor: 'INT', texto: 'Intermedio' }, { valor: 'AVA', texto: 'Avanzado' }];
export const OBJETIVOS = ['Bajar de peso', 'Ganar masa muscular', 'Resistencia', 'Tonificar', 'Salud general'];
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const LIMITES = { dias: 7, ejercicios: 10, repeticiones: 100, tiempo: 3600 };

export interface EjercicioEditor { nombre: string; grupo: string; series: string; modo: 'reps' | 'seg'; cantidad: string; descanso: string; nota: string }
export interface DiaEditor { nombre: string; ejercicios: EjercicioEditor[] }
export interface ErrorRutina { campo: string; mensaje: string }

export const hoyISO = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
export const sumarDias = (iso: string, cantidad: number): string => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + cantidad); return d.toLocaleDateString('en-CA'); };
export const menorFecha = (a: string, b: string): string => (!a ? b : !b ? a : a < b ? a : b);
export const fechaTexto = (v: unknown): string => { const t = String(v || '').slice(0, 10); const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t); return m ? `${m[3]}/${m[2]}/${m[1]}` : t || '-'; };
export const textoNivel = (valor: string): string => NIVELES.find((n) => n.valor === valor)?.texto || valor;
export const nivelValor = (r: Obj | null | undefined): string => String(r?.['nivelId'] || NIVELES.find((n) => n.valor === r?.['nivel'] || n.texto === r?.['nivel'])?.valor || '');
export function nombreEntrenador(r: Obj | null | undefined): string {
  const e = r?.['entrenador'];
  if (typeof e === 'string') return e;
  return String((e as Obj | undefined)?.['nombre'] || (r?.['empleado'] as Obj | undefined)?.['nombre'] || '');
}
const entero = (v: unknown): string => String(v ?? '').match(/\d+/)?.[0] || '';
const enteroEntre = (v: unknown, min: number, max: number): boolean => /^\d+$/.test(String(v ?? '').trim()) && Number(v) >= min && Number(v) <= max;
export const rutaDia = (i: number): string => `detalle.dias[${i}]`;
export const rutaEjercicio = (i: number, j: number): string => `${rutaDia(i)}.ejercicios[${j}]`;

export const ejercicioVacio = (): EjercicioEditor => ({ nombre: '', grupo: '', series: '3', modo: 'reps', cantidad: '12', descanso: '60s', nota: '' });
export const diaVacio = (indice: number): DiaEditor => ({ nombre: `Día ${indice + 1}`, ejercicios: [ejercicioVacio()] });

function leerDetalle(detalle: unknown): unknown {
  if (typeof detalle !== 'string') return detalle;
  try { return JSON.parse(detalle); } catch { return detalle; }
}

export function notaGeneral(detalle: unknown): string {
  const datos = leerDetalle(detalle);
  return datos && typeof datos === 'object' && !Array.isArray(datos) ? String((datos as Obj)['nota'] || '') : '';
}

function leerEjercicio(e: unknown): EjercicioEditor {
  if (typeof e === 'string') return { ...ejercicioVacio(), nombre: e.replace(/^[-•]\s*/, '') };
  const x = (e ?? {}) as Obj;
  const vacio = (v: unknown): boolean => v === null || v === undefined || v === '';
  let modo: 'reps' | 'seg' = 'reps';
  let cantidad: string;
  if (!vacio(x['tiempo']) && vacio(x['repeticiones'])) { modo = 'seg'; cantidad = entero(x['tiempo']); } else {
    const texto = String(x['repeticiones'] ?? '');
    cantidad = entero(texto);
    if (/min/i.test(texto) && cantidad) { modo = 'seg'; cantidad = String(Number(cantidad) * 60); } else if (/\d\s*(s|seg|segundos)\b/i.test(texto)) modo = 'seg';
  }
  return { nombre: String(x['nombre'] ?? x['ejercicio'] ?? x['descripcion'] ?? ''), grupo: String(x['grupo'] ?? x['grupoMuscular'] ?? ''), series: entero(x['series']), modo, cantidad, descanso: String(x['descanso'] ?? '').replace(/\s+/g, ''), nota: String(x['nota'] ?? '') };
}

/** Lee el formato del backend ({ dias: [{ nombre, ejercicios }] }) y también las rutinas viejas (filas o texto). */
export function normalizarDias(detalle: unknown): DiaEditor[] {
  const datos = leerDetalle(detalle);
  if (typeof datos === 'string') {
    return datos.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((linea, i) => ({ nombre: DIAS[i] || `Día ${i + 1}`, ejercicios: [leerEjercicio(linea)] }));
  }
  const d = (datos ?? {}) as Obj;
  const entregados = ([] as unknown[]).concat(d['dias'] || d['rutinaDias'] || (Array.isArray(datos) ? datos : []));
  return entregados
    .map((dia, i) => {
      const x = (dia ?? {}) as Obj;
      const lista = ([] as unknown[]).concat(x['ejercicios'] || x['filas'] || []).map(leerEjercicio);
      if (!lista.length) String(x['detalle'] || x['descripcion'] || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l) => lista.push(leerEjercicio(l)));
      return { nombre: String(x['nombre'] || x['dia'] || x['diaSemana'] || `Día ${i + 1}`), ejercicios: lista };
    })
    .filter((dia) => dia.ejercicios.length);
}

/** Arma exactamente el formato que acepta el backend, con números enteros. */
export function diasParaDetalle(dias: DiaEditor[], nota = ''): Obj {
  const detalle: Obj = {
    editable: true,
    dias: dias.map((dia) => ({
      nombre: dia.nombre.trim(),
      ejercicios: dia.ejercicios.map((e) => ({
        nombre: e.nombre.trim(),
        grupo: e.grupo.trim() || null,
        series: Number.parseInt(e.series, 10),
        repeticiones: e.modo === 'seg' ? null : Number.parseInt(e.cantidad, 10),
        tiempo: e.modo === 'seg' ? Number.parseInt(e.cantidad, 10) : null,
        descanso: e.descanso.trim(),
        nota: e.nota.trim(),
      })),
    })),
  };
  if (String(nota || '').trim()) detalle['nota'] = String(nota).trim();
  return detalle;
}

/** Mismas reglas que el backend; cada error apunta al campo exacto del editor. */
export function validarRutina(dias: DiaEditor[]): ErrorRutina[] {
  const errores: ErrorRutina[] = [];
  const agregar = (campo: string, mensaje: string): number => errores.push({ campo, mensaje });
  if (!dias.length) agregar('nivelId', 'La rutina necesita al menos un día. Elige un nivel para cargar su plantilla.');
  if (dias.length > LIMITES.dias) agregar(`${rutaDia(LIMITES.dias)}.nombre`, `La rutina admite hasta ${LIMITES.dias} días.`);
  dias.forEach((dia, i) => {
    const nombre = dia.nombre.trim();
    if (nombre.length < 3 || nombre.length > 30) agregar(`${rutaDia(i)}.nombre`, 'El nombre del día tiene entre 3 y 30 caracteres.');
    if (!dia.ejercicios.length || dia.ejercicios.length > LIMITES.ejercicios) agregar(`${rutaDia(i)}.nombre`, `Cada día lleva entre 1 y ${LIMITES.ejercicios} ejercicios.`);
    dia.ejercicios.forEach((e, j) => {
      const q = rutaEjercicio(i, j);
      const n = e.nombre.trim();
      if (n.length < 2 || n.length > 60) agregar(`${q}.nombre`, 'El ejercicio tiene entre 2 y 60 caracteres.');
      if (!enteroEntre(e.series, 1, 10)) agregar(`${q}.series`, 'Las series son un número entero de 1 a 10.');
      if (e.modo === 'seg' ? !enteroEntre(e.cantidad, 1, LIMITES.tiempo) : !enteroEntre(e.cantidad, 1, LIMITES.repeticiones))
        agregar(`${q}.repeticiones`, e.modo === 'seg' ? 'El tiempo es un número entero de 1 a 3600 segundos.' : 'Las repeticiones son un número entero de 1 a 100.');
      const descanso = e.descanso.trim();
      if (descanso.length < 1 || descanso.length > 15) agregar(`${q}.descanso`, 'El descanso tiene entre 1 y 15 caracteres, por ejemplo 90s.');
      if (e.nota.trim().length > 120) agregar(`${q}.nota`, 'La nota tiene hasta 120 caracteres.');
    });
  });
  return errores;
}

/** Traduce rutas del servidor (detalle.dias[1].ejercicios[3].tiempo) al campo del editor. */
export function ubicarCampo(ruta: string): string {
  let nombre = String(ruta || '').replace(/^body\./, '');
  if (nombre === 'observaciones' || nombre === 'nota') nombre = 'detalle.nota';
  if (nombre === 'detalle' || nombre === 'detalle.dias') nombre = `${rutaDia(0)}.nombre`;
  nombre = nombre.replace(/\.tiempo$/, '.repeticiones').replace(/(dias\[\d+\])\.ejercicios$/, '$1.nombre');
  if (/\]$/.test(nombre)) nombre += '.nombre';
  return nombre;
}

export const textoCantidad = (e: EjercicioEditor): string => (!e.cantidad ? '' : e.modo === 'seg' ? `${e.cantidad} s` : `${e.cantidad} repeticiones`);
export const partesEjercicio = (e: EjercicioEditor): string[] => [e.grupo, e.series && `${e.series} series`, textoCantidad(e), e.descanso && `Descanso: ${e.descanso}`, e.nota].filter((x): x is string => !!x);

export function resumenRutina(rutina: Obj | null | undefined): string {
  return normalizarDias(rutina?.['detalle'])
    .map((dia) => `${dia.nombre}: ${dia.ejercicios.map((e) => [e.nombre, e.series && `${e.series} series`, textoCantidad(e), e.descanso && `descanso ${e.descanso}`, e.nota].filter(Boolean).join(' · ')).join(' | ')}`)
    .join('\n');
}

export function estadoRutina(rutina: Obj | null | undefined, hoy = hoyISO()): string {
  const fin = new Date(`${String(rutina?.['fechaFin'] || '').slice(0, 10)}T12:00:00`);
  if (Number.isNaN(fin.getTime())) return 'Vigente';
  const dias = Math.round((fin.getTime() - new Date(`${hoy}T12:00:00`).getTime()) / 86400000);
  if (dias < 0) return 'Vencida';
  if (dias <= 7) return 'Por vencer en 7 días';
  return 'Vigente';
}

export interface RutinaFicha { id: unknown; objetivo: string; detalle: unknown; fechaInicio: unknown; fechaFin: unknown; nivel: string; nivelId: string; entrenador: string; empleadoId: unknown }
export interface Ficha { cedula: string; nombre: string; correo: string; nivel: string; nivelId: string; tienePlan: boolean; incluyeRutina: boolean; planId: unknown; plan: string; fechaFin: string; rutina: RutinaFicha | null }

export function normalizarFicha(respuesta: unknown): Ficha {
  const r = (respuesta || {}) as Obj;
  const plan = (r['planActivo'] || null) as Obj | null;
  const rv = (r['rutinaVigente'] || null) as Obj | null;
  return {
    cedula: String(r['cedula'] || r['clienteId'] || ''),
    nombre: String(r['nombre'] || ''),
    correo: String(r['correo'] || ''),
    nivel: String(r['nivel'] || ''),
    nivelId: String(r['nivelId'] || 'PRI'),
    tienePlan: Boolean(plan),
    incluyeRutina: plan?.['incluyeRutina'] === true,
    planId: plan?.['id'] ?? null,
    plan: String(plan?.['nombre'] || ''),
    fechaFin: String(plan?.['fechaFin'] || '').slice(0, 10),
    rutina: rv ? { id: rv['id'], objetivo: String(rv['objetivo'] || ''), detalle: rv['detalle'], fechaInicio: rv['fechaInicio'], fechaFin: rv['fechaFin'], nivel: String(rv['nivel'] || ''), nivelId: String(rv['nivelId'] || ''), entrenador: String(rv['entrenador'] || ''), empleadoId: rv['empleadoId'] ?? null } : null,
  };
}

/** ADM edita todo; ENT solo las rutinas que él creó. */
export function puedeEditarRutina(rutina: Obj | RutinaFicha | null | undefined, esAdm: boolean, esEnt: boolean, empleadoPropio: unknown): boolean {
  if (esAdm) return true;
  if (!rutina || !esEnt) return false;
  return empleadoPropio !== undefined && empleadoPropio !== null && empleadoPropio !== '' && String((rutina as Obj)['empleadoId'] ?? '') === String(empleadoPropio);
}

/** Motivo por el que no se puede asignar o editar (texto de la ficha). */
export function motivoFicha(f: Ficha, gestiona: boolean, editaVigente: boolean): string {
  if (!f.tienePlan) return 'El cliente no tiene una membresía activa';
  if (!f.incluyeRutina) return 'Su plan no incluye rutina';
  if (!gestiona) return 'Tu rol solo puede ver rutinas.';
  if (f.rutina && !editaVigente) return 'La rutina vigente pertenece a otro entrenador.';
  return '';
}

export function textoPlanFicha(f: Ficha): string {
  return f.tienePlan ? `${f.plan || 'Plan activo'}${f.fechaFin ? ` · hasta ${fechaTexto(f.fechaFin)}` : ''} · ${f.incluyeRutina ? 'Incluye rutina' : 'No incluye rutina'}` : 'Sin plan activo';
}
export function textoRutinaFicha(f: Ficha): string {
  return f.rutina ? `${f.rutina.objetivo || 'Rutina'} · ${fechaTexto(f.rutina.fechaInicio)} a ${fechaTexto(f.rutina.fechaFin)}${f.rutina.entrenador ? ` · ${f.rutina.entrenador}` : ''}` : 'Sin rutina vigente';
}

/** Mueve un elemento de la lista (subir/bajar) sin mutar la original. */
export function mover<T>(lista: T[], i: number, delta: number): T[] {
  const j = i + delta;
  if (j < 0 || j >= lista.length) return lista;
  const copia = lista.slice();
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}

/** Validación de fechas del encabezado del editor. */
export function erroresFechas(inicio: string, fin: string, finMax: string): ErrorRutina[] {
  const errores: ErrorRutina[] = [];
  if (inicio && fin && inicio > fin) errores.push({ campo: 'fechaFin', mensaje: 'La fecha final debe ser posterior a la inicial.' });
  if (finMax && fin > finMax) errores.push({ campo: 'fechaFin', mensaje: `La fecha de fin no puede pasar del ${fechaTexto(finMax)}.` });
  return errores;
}
