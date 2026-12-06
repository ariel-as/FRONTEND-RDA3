/** Etiquetas legibles de columnas y valores del panel (admin.view.js y admin-tablas.controller.js). */
const ETIQUETAS_CAMPO: Record<string, string> = {
  id: 'Código', nombre: 'Nombre', apellido: 'Apellido', descripcion: 'Descripción', estado: 'Estado', telefono: 'Teléfono', correo: 'Correo',
  direccion: 'Dirección', ruc: 'RUC', contacto: 'Contacto', tipo: 'Tipo', valor: 'Valor', precio: 'Precio', porcentaje: 'Porcentaje',
  servicioId: 'Servicio', cargoId: 'Cargo', turnoId: 'Turno', nivelId: 'Nivel', empleadoId: 'Empleado', clienteId: 'Cliente', claseId: 'Clase',
  horarioId: 'Horario', membresiaId: 'Plan', promocionId: 'Promoción', proveedorId: 'Proveedor', categoriaId: 'Categoría', usuarioId: 'Usuario',
  profesionalAliadoId: 'Aliado', metodoPagoId: 'Método de pago', unidadMedidaId: 'Unidad de medida', gimnasioId: 'Gimnasio',
  duracion: 'Duración', unidadDuracion: 'Unidad de duración', numIngresos: 'Número de ingresos', numPersonas: 'Personas', pagaIva: 'Paga IVA',
  incluyeRutina: 'Incluye rutina', esEstudiantil: 'Estudiantil', esEstudiante: 'Estudiante', publicarWeb: 'Publicar en la web',
  requiereAutoriz: 'Requiere autorización', horaInicio: 'Hora de inicio', horaFin: 'Hora de fin', horaApertura: 'Apertura', horaCierre: 'Cierre',
  dia: 'Día', abierto: 'Abierto', aforoMax: 'Aforo máximo', cupoMax: 'Cupo máximo', lugar: 'Lugar', especialidad: 'Especialidad',
  fechaIngreso: 'Fecha de ingreso', fechaInicio: 'Fecha de inicio', fechaFin: 'Fecha de fin', fechaRegistro: 'Fecha de registro',
  fechaNacimiento: 'Fecha de nacimiento', sector: 'Sector', propietaria: 'Propietaria', porcentajeIva: 'IVA (%)', establecimiento: 'Establecimiento',
  puntoEmision: 'Punto de emisión', stock: 'Stock', stockMinimo: 'Stock mínimo', precioVenta: 'Precio de venta', costo: 'Costo',
  controlaCaducidad: 'Controla caducidad', diasAlertaCad: 'Días de alerta de caducidad', esContable: 'Es contable', esTitular: 'Titular',
  canal: 'Canal', permisos: 'Permisos', login: 'Correo de acceso', ultimoAcceso: 'Último acceso', fechaCreacion: 'Fecha de creación',
};

const TILDES: Record<string, string> = {
  codigo: 'código', descripcion: 'descripción', telefono: 'teléfono', direccion: 'dirección', numero: 'número', categoria: 'categoría',
  minimo: 'mínimo', minima: 'mínima', maximo: 'máximo', maxima: 'máxima', razon: 'razón', observacion: 'observación', creacion: 'creación',
  actualizacion: 'actualización', duracion: 'duración', genero: 'género', dia: 'día', dias: 'días', calorias: 'calorías',
  electronico: 'electrónico', credito: 'crédito', metodo: 'método', comision: 'comisión', autorizacion: 'autorización', emision: 'emisión',
  recepcion: 'recepción', devolucion: 'devolución', inscripcion: 'inscripción', membresia: 'membresía', cedula: 'cédula', pais: 'país',
  publico: 'público', contrasena: 'contraseña', sesion: 'sesión', ultimo: 'último', ultima: 'última', informacion: 'información',
  medicion: 'medición', caracteristica: 'característica', categorias: 'categorías', anio: 'año', valoracion: 'valoración',
  notificacion: 'notificación', ubicacion: 'ubicación', clasificacion: 'clasificación', especificacion: 'especificación', titulo: 'título',
  musculo: 'músculo', tecnica: 'técnica', periodo: 'período', razonsocial: 'razón social',
};

export const ETIQUETAS_VALOR: Record<string, Record<string, string>> = {
  estado: { A: 'Activo', I: 'Inactivo', S: 'Suspendido', P: 'Pendiente de pago', V: 'Vencido', X: 'Anulado', R: 'Pago reportado' },
  canal: { W: 'Web', L: 'Local' },
  tipo: { T: 'Por tiempo', I: 'Por ingresos', A: 'Aliado' },
  metodoPago: { EF: 'Efectivo', TR: 'Transferencia' },
  pagaIva: { S: 'Sí', N: 'No' },
  incluyeRutina: { S: 'Sí', N: 'No' },
  esEstudiantil: { S: 'Sí', N: 'No' },
  publicarWeb: { S: 'Sí', N: 'No' },
  requiereAutoriz: { S: 'Sí', N: 'No' },
  esTitular: { S: 'Sí', N: 'No' },
  esEstudiante: { S: 'Sí', N: 'No' },
  controlaCaducidad: { S: 'Sí', N: 'No' },
  esContable: { S: 'Sí', N: 'No' },
};

/** `etiquetaCampo`: nombre del campo → texto legible. */
export function etiquetaCampo(nombre: string): string {
  if (ETIQUETAS_CAMPO[nombre]) return ETIQUETAS_CAMPO[nombre];
  const texto = String(nombre || '').replace(/Id$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Etiqueta de columna con tildes (`etiquetaColumna` de admin-tablas). */
export function etiquetaColumna(col: { nombre: string; etiqueta?: string }, tabla = ''): string {
  if (tabla === 'proveedor' && col.nombre === 'id') return 'Cédula o RUC';
  const base = col.etiqueta && col.etiqueta !== col.nombre ? col.etiqueta : etiquetaCampo(col.nombre);
  return String(base).replace(/[A-Za-zÁÉÍÓÚáéíóúñÑ]+/g, (p) => {
    const t = TILDES[p.toLowerCase()];
    if (!t) return p;
    return p[0] === p[0].toUpperCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  });
}

/** `valorConEtiqueta`: código → texto (S → Sí). Vacío se muestra como guion largo. */
export function valorConEtiqueta(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  return ETIQUETAS_VALOR[campo]?.[String(valor)] ?? String(valor);
}

export function fechaLocal(valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  const fecha = new Date(String(valor));
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
}
