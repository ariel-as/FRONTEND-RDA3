import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Cuerpo } from '../../../core/models/api.models';
import { urlImagenValida } from '../../../core/models/presentacion';

/** `crear`, `editar` y `proveedor` (`?nuevoDeProveedor=ID`: sin precio de venta ni stock, con el costo pactado). */
export type ModoProducto = 'crear' | 'editar' | 'proveedor';

type Vacio = string | number | null | undefined;

/** Campos que no existen al crear un producto desde el catálogo del proveedor (FUERA_DE_CATALOGO). */
export const FUERA_DE_CATALOGO = ['precio', 'stock', 'motivoAjuste', 'fechaCaducidad', 'publicarWeb', 'estado'] as const;
/** Campos propios del modo proveedor. */
export const SOLO_CATALOGO = ['codigoProveedor', 'cantidadMinima'] as const;

const nc = <T>(valor: T, validadores: import('@angular/forms').ValidatorFn[] = []) => new FormControl<T>(valor, { nonNullable: true, validators: validadores });
const nuloOpcional = (validadores: import('@angular/forms').ValidatorFn[] = []) => new FormControl<number | string | null>(null, validadores);

export function crearFormProducto() {
  return new FormGroup({
    id: nc('', [Validators.maxLength(13)]),
    nombre: nc('', [Validators.required, Validators.maxLength(100)]),
    categoriaId: nc('', [Validators.required]),
    unidadMedidaId: nc('UND'),
    contenido: nuloOpcional([Validators.min(0)]),
    talla: nc('', [Validators.maxLength(4)]),
    precio: nuloOpcional([Validators.required, Validators.min(0.01)]),
    pagaIva: nc(true),
    publicarWeb: nc(true),
    stock: nuloOpcional([Validators.min(0)]),
    // Stock mínimo opcional en todos los modos: vacío se envía como 0.
    stockMin: nuloOpcional([Validators.min(0)]),
    costoUnit: nuloOpcional([Validators.min(0)]),
    codigoProveedor: nc('', [Validators.maxLength(30)]),
    cantidadMinima: nuloOpcional([Validators.min(1)]),
    motivoAjuste: nc('', [Validators.maxLength(200)]),
    controlaCaducidad: nc(false),
    diasAlertaCad: nuloOpcional([Validators.min(1), Validators.max(365)]),
    fechaCaducidad: nc(''),
    estado: nc('A'),
    descripcion: nc('', [Validators.maxLength(300)]),
    imagenUrl: nc('', [Validators.maxLength(500), Validators.pattern(/^$|^https:\/\/\S+$/i)]),
  });
}

export type FormProducto = ReturnType<typeof crearFormProducto>;

/** `aplicarModoCatalogo`: activa o desactiva campos y reglas según el modo. */
export function aplicarModo(form: FormProducto, modo: ModoProducto): void {
  const catalogo = modo === 'proveedor';
  for (const nombre of FUERA_DE_CATALOGO) {
    const c = form.controls[nombre];
    if (catalogo) c.disable({ emitEvent: false });
    else c.enable({ emitEvent: false });
  }
  for (const nombre of SOLO_CATALOGO) {
    const c = form.controls[nombre];
    if (catalogo) c.enable({ emitEvent: false });
    else c.disable({ emitEvent: false });
  }
  const costo = form.controls.costoUnit;
  costo.setValidators(catalogo ? [Validators.required, Validators.min(0)] : [Validators.min(0)]);
  form.controls.id.enable({ emitEvent: false });
  if (modo === 'editar') form.controls.id.disable({ emitEvent: false });
  costo.updateValueAndValidity({ emitEvent: false });
  form.updateValueAndValidity();
}

const vacio = (v: unknown): boolean => v === '' || v === null || v === undefined;
const texto = (v: Vacio): string | undefined => (vacio(v) ? undefined : String(v).trim());
const numero = (v: Vacio): number | undefined => (vacio(v) ? undefined : Number(v));
const sn = (v: boolean): 'S' | 'N' => (v ? 'S' : 'N');

function sinIndefinidos(cuerpo: Cuerpo): Cuerpo {
  Object.keys(cuerpo).forEach((k) => cuerpo[k] === undefined && delete cuerpo[k]);
  return cuerpo;
}

/** Cuerpo de `POST /productos` o `PUT /productos/:id` (mismo contrato que la referencia). */
export function cuerpoProducto(v: ReturnType<FormProducto['getRawValue']>, modo: 'crear' | 'editar'): Cuerpo {
  return sinIndefinidos({
    id: texto(v.id),
    nombre: texto(v.nombre),
    categoriaId: texto(v.categoriaId),
    unidadMedidaId: texto(v.unidadMedidaId) || 'UND',
    contenido: texto(v.contenido),
    talla: texto(v.talla),
    precio: numero(v.precio),
    pagaIva: sn(v.pagaIva),
    stock: numero(v.stock),
    // La base exige stock mínimo (Int obligatorio) y el backend no pone valor por defecto: vacío se envía como 0.
    stockMin: numero(v.stockMin) ?? 0,
    costoUnit: numero(v.costoUnit),
    motivoAjuste: texto(v.motivoAjuste),
    controlaCaducidad: sn(v.controlaCaducidad),
    diasAlertaCad: numero(v.diasAlertaCad),
    fechaCaducidad: texto(v.fechaCaducidad),
    publicarWeb: sn(v.publicarWeb),
    estado: texto(v.estado),
    descripcion: texto(v.descripcion),
    // Al editar, vaciar el enlace lo quita (null); al crear simplemente no se envía.
    imagenUrl: urlImagenValida(v.imagenUrl) ?? (modo === 'editar' ? null : undefined),
  });
}

/** Cuerpo de `POST /admin/proveedores/:id/productos/nuevo` (`productoNuevo`). */
export function cuerpoCatalogo(v: ReturnType<FormProducto['getRawValue']>): Cuerpo {
  return sinIndefinidos({
    id: texto(v.id),
    nombre: texto(v.nombre),
    categoriaId: texto(v.categoriaId),
    unidadMedidaId: texto(v.unidadMedidaId) || 'UND',
    contenido: texto(v.contenido),
    talla: texto(v.talla),
    descripcion: texto(v.descripcion),
    // La base exige stock mínimo (Int obligatorio) y el backend no pone valor por defecto: vacío se envía como 0.
    stockMin: numero(v.stockMin) ?? 0,
    pagaIva: sn(v.pagaIva),
    controlaCaducidad: sn(v.controlaCaducidad),
    diasAlertaCad: numero(v.diasAlertaCad),
    imagenUrl: urlImagenValida(v.imagenUrl) ?? undefined,
    costoUnit: numero(v.costoUnit),
    codigoProveedor: texto(v.codigoProveedor),
    cantidadMinima: numero(v.cantidadMinima),
  });
}

/** Con «Caduca» y stock que sube, el lote que entra necesita su fecha de caducidad. */
export function faltaFechaCaducidad(v: ReturnType<FormProducto['getRawValue']>, stockOriginal: string | number | null | undefined): boolean {
  const stock = numero(v.stock);
  const aumenta = stock !== undefined && (stockOriginal === null || stockOriginal === undefined || stockOriginal === '' || stock > Number(stockOriginal));
  return v.controlaCaducidad && aumenta && !texto(v.fechaCaducidad);
}

/** Estado del stock de un producto del listado (`stockTexto`). */
export function estadoStock(p: Record<string, unknown>): { stock: number; vendible: number | null; minimo: number; nivel: 'sin' | 'minimo' | 'caducadas' | 'normal' } {
  const stock = Number(p['stock'] ?? p['cantidadDisponible'] ?? 0);
  const minimo = Number(p['stockMin'] ?? p['stock_min'] ?? 0);
  const v = p['stockVendible'];
  const vendible = v === undefined || v === null || v === '' ? null : Number(v);
  if (vendible !== null && vendible !== stock) return { stock, vendible, minimo, nivel: 'caducadas' };
  if (stock <= 0) return { stock, vendible, minimo, nivel: 'sin' };
  if (minimo > 0 && stock <= minimo) return { stock, vendible, minimo, nivel: 'minimo' };
  return { stock, vendible, minimo, nivel: 'normal' };
}

/** «Caduca en 3 días», «Caducó hace 1 día» (`situacionConDias`). */
export function situacionCaducidad(proxima: unknown, dias: unknown): string {
  if (!proxima) return 'No caduca';
  const n = Number(dias);
  if (dias === null || dias === undefined || dias === '' || !Number.isFinite(n)) return 'Con fecha de caducidad';
  if (n < 0) return `Caducó hace ${Math.abs(n)} ${Math.abs(n) === 1 ? 'día' : 'días'}`;
  if (n === 0) return 'Caduca hoy';
  return n === 1 ? 'Caduca en 1 día' : `Caduca en ${n} días`;
}
