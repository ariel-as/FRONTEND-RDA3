import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ComprasApi } from '../../../core/api/fase2.api';
import { lista, mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { CampoDialogo, Valores } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { ERROR_COSTO_EMPAQUE, costoPorEmpaque, costoPorUnidad, cuerpoCatalogo } from './compras.logic';

type Fila = Record<string, unknown>;

export interface ProveedorRef {
  id: string;
  nombre: string;
}

const camposCatalogo = (it: Fila = {}): CampoDialogo[] => [
  { nombre: 'costoUnit', etiqueta: 'Costo pactado (sin IVA)', tipo: 'number', min: 0, paso: '0.0001', requerido: true, inputmode: 'decimal', valor: (it['costoUnit'] as number | undefined) ?? '' },
  {
    nombre: 'codigoProveedor',
    etiqueta: 'Código del proveedor (opcional)',
    maxlength: 30,
    valor: String(it['codigoProveedor'] ?? ''),
    ayuda: 'Código del producto en la lista del proveedor, solo si usa uno propio (por ejemplo MON-473). Si no lo sabes, déjalo vacío.',
  },
  { nombre: 'cantidadMinima', etiqueta: 'Cantidad mínima por pedido (opcional)', tipo: 'number', paso: '1', min: 1, inputmode: 'numeric', valor: (it['cantidadMinima'] as number | undefined) ?? '' },
];

const porEmpaque = (v: Valores): boolean => Number(v['unidadesEmpaque']) > 1;

/** Campos de compra por empaque; nombre, sueltas y costo del empaque aparecen con factor > 1. */
export function camposEmpaque(it: Fila = {}): CampoDialogo[] {
  const unidades = Number(it['unidadesEmpaque']) || 1;
  return [
    { nombre: 'unidadesEmpaque', etiqueta: 'Unidades por empaque', tipo: 'number', paso: '1', min: 1, max: 1000, patron: '^\\d*$', mensajePatron: 'Escribe un número entero.', inputmode: 'numeric', valor: unidades, ayuda: 'Déjalo en 1 si se compra por unidad. Ej.: 24 para un paquete de agua.' },
    { nombre: 'nombreEmpaque', etiqueta: 'Nombre del empaque', maxlength: 20, placeholder: 'Paquete, Caja', valor: String(it['nombreEmpaque'] ?? ''), visibleSi: porEmpaque },
    { nombre: 'permiteSueltas', etiqueta: 'Acepta unidades sueltas', tipo: 'checkbox', valor: it['permiteSueltas'] === 'S', visibleSi: porEmpaque },
    { nombre: 'costoEmpaque', etiqueta: 'Costo por empaque', tipo: 'number', paso: '0.01', min: 0, inputmode: 'decimal', valor: unidades > 1 ? costoPorEmpaque(Number(it['costoUnit']) || 0, unidades) : '', visibleSi: porEmpaque },
  ];
}

/** Mantiene a la par el costo por unidad y el costo por empaque; el que se escribe manda. */
export function enlazarCostos(): (v: Valores, form: FormGroup) => void {
  let anterior: { unit: unknown; unidades: unknown; empaque: unknown } | null = null;
  const validar = (c: AbstractControl): ValidationErrors | null => {
    const unidades = Number(c.parent?.get('unidadesEmpaque')?.value);
    if (!(unidades > 1) || c.value === '' || c.value === null) return null;
    return costoPorUnidad(Number(c.value), unidades) === null ? { patron: ERROR_COSTO_EMPAQUE } : null;
  };
  return (_v, form) => {
    const { costoUnit, unidadesEmpaque, costoEmpaque } = form.controls;
    const unidades = Number(unidadesEmpaque.value);
    const actual = { unit: costoUnit.value, unidades: unidadesEmpaque.value, empaque: costoEmpaque.value };
    const previo = anterior;
    anterior = actual;
    if (!previo) {
      costoEmpaque.addValidators(validar);
      costoEmpaque.updateValueAndValidity();
      return;
    }
    if (!(unidades > 1)) return;
    if (actual.unidades !== previo.unidades || actual.unit !== previo.unit) {
      if (actual.unit === '' || actual.unit === null) return;
      const empaque = costoPorEmpaque(Number(actual.unit), unidades);
      anterior = { ...actual, empaque };
      costoEmpaque.setValue(empaque);
    } else if (actual.empaque !== previo.empaque && actual.empaque !== '' && actual.empaque !== null) {
      const unit = costoPorUnidad(Number(actual.empaque), unidades);
      if (unit === null) {
        costoEmpaque.markAsTouched();
        return;
      }
      anterior = { ...actual, unit };
      costoUnit.setValue(unit);
    }
  };
}

/** Catálogo del proveedor (subpantalla de Compras, enlace profundo `?catalogo=ID`): productos que vende con su costo pactado. */
@Component({
  selector: 'app-catalogo-proveedor',
  imports: [RouterLink, Mensaje, TablaDatos, AccionesFila, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card card-body mb-4" aria-labelledby="titulo-catalogo" id="catalogo-proveedor">
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
        <h2 id="titulo-catalogo" class="h5 mb-0" tabindex="-1">Productos que vende {{ proveedor().nombre || proveedor().id }}</h2>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="cerrar.emit()">Cerrar catálogo</button>
      </div>
      <app-mensaje tipo="error" [texto]="error()" />
      <app-mensaje tipo="exito" [texto]="exito()" />
      @if (puedeGestionar()) {
        <div class="d-flex flex-wrap gap-2 mb-3">
          <button type="button" class="btn btn-outline-primary" (click)="agregar()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Agregar producto</button>
          @if (puedeCrearProducto()) {
            <a class="btn btn-outline-secondary" routerLink="/admin/productos" [queryParams]="{ nuevoDeProveedor: proveedor().id }"><i class="bi bi-box-seam" aria-hidden="true"></i> Crear producto nuevo</a>
          }
        </div>
      }
      <app-tabla-datos [columnas]="columnas" [filas]="items()" titulo="Catálogo del proveedor" [cargando]="cargando()" [buscable]="false" vacioTitulo="Este proveedor aún no tiene productos" vacioMensaje="Usa «Agregar producto» o «Crear producto nuevo» para armar su catálogo.">
        <ng-template #celda let-x let-c="columna">
          @switch (c.clave) {
            @case ('estado') {
              <app-insignia-estado tipo="catalogo" [codigo]="x.estado" />
            }
            @case ('acciones') {
              <app-acciones-fila [acciones]="acciones(x)" (hecho)="alHacer()" />
            }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class CatalogoProveedor implements OnInit {
  private readonly api = inject(ComprasApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);

  readonly proveedor = input.required<ProveedorRef>();
  readonly cerrar = output<void>();

  protected readonly items = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  private readonly productosActivos = signal<Fila[] | null>(null);
  protected readonly puedeGestionar = computed(() => this.permisos.puede('compras:gestionar'));
  protected readonly puedeCrearProducto = computed(() => this.permisos.puede('inventario:gestionar'));

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'nombre', titulo: 'Producto', valor: (x) => `${x['nombre'] ?? ''} (${x['codigo'] ?? x['productoId']})` },
    { clave: 'costoUnit', titulo: 'Costo pactado', clase: 'text-end', valor: (x) => formatearPrecio(x['costoUnit']) },
    { clave: 'codigoProveedor', titulo: 'Código del proveedor', valor: (x) => String(x['codigoProveedor'] ?? '') },
    { clave: 'cantidadMinima', titulo: 'Cantidad mínima', clase: 'text-end', valor: (x) => String(x['cantidadMinima'] ?? '') },
    { clave: 'stock', titulo: 'Stock', clase: 'text-end', valor: (x) => String(x['stock'] ?? '') },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.items.set(lista<Fila>((await firstValueFrom(this.api.catalogo(this.proveedor().id))) as never));
      this.error.set('');
    } catch (e) {
      this.items.set([]);
      this.error.set(mensajeDe(e, 'No se pudieron cargar los productos que vende el proveedor.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected alHacer(): void {
    void this.cargar();
  }

  protected acciones(x: Fila): AccionFila[] {
    if (!this.puedeGestionar()) return [];
    const nombre = String(x['nombre'] ?? x['productoId']);
    const id = String(x['productoId']);
    const activo = x['estado'] === 'A';
    return [
      {
        texto: 'Editar',
        etiqueta: `Editar ${nombre}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Editar ${nombre} en el catálogo`,
            campos: [
              ...camposCatalogo(x).slice(0, 1),
              ...camposEmpaque(x),
              ...camposCatalogo(x).slice(1),
              { nombre: 'estado', etiqueta: 'Estado', tipo: 'select', valor: String(x['estado'] ?? 'A'), opciones: [{ valor: 'A', texto: 'Activo' }, { valor: 'I', texto: 'Inactivo' }] },
            ],
            alConfirmar: (v) => firstValueFrom(this.api.guardarCatalogo(this.proveedor().id, id, cuerpoCatalogo(v, String(v['estado']), Number(x['unidadesEmpaque']) || 1))),
            alCambiar: enlazarCostos(),
            exito: 'Catálogo actualizado.',
          }),
      },
      ...(activo
        ? [
            {
              texto: 'Desactivar',
              etiqueta: `Desactivar ${nombre}`,
              confirmar: { titulo: `Desactivar ${nombre}`, mensaje: 'Ya no se podrá pedir a este proveedor hasta que lo actives de nuevo.', textoConfirmar: 'Desactivar' },
              ejecutar: async () => {
                await firstValueFrom(this.api.guardarCatalogo(this.proveedor().id, id, cuerpoCatalogo({ costoUnit: x['costoUnit'], codigoProveedor: x['codigoProveedor'], cantidadMinima: x['cantidadMinima'] }, 'I')));
                return 'Producto desactivado en el catálogo.';
              },
            } as AccionFila,
            {
              texto: 'Quitar',
              peligro: true,
              etiqueta: `Quitar ${nombre} del catálogo`,
              confirmar: { titulo: `Quitar ${nombre} del catálogo`, mensaje: 'Queda inactivo: ya no se podrá pedir a este proveedor. No se borra el producto.', textoConfirmar: 'Quitar' },
              ejecutar: async () => {
                await firstValueFrom(this.api.quitarCatalogo(this.proveedor().id, id));
                return 'Producto quitado del catálogo.';
              },
            } as AccionFila,
          ]
        : []),
    ];
  }

  protected async agregar(): Promise<void> {
    if (!this.productosActivos()) {
      try {
        this.productosActivos.set(lista<Fila>((await firstValueFrom(this.admin.productos({ estado: 'A', limit: 100 }))) as never));
      } catch (e) {
        this.error.set(mensajeDe(e, 'No se pudieron cargar los productos.'));
        return;
      }
    }
    const ya = new Set(this.items().filter((x) => x['estado'] === 'A').map((x) => String(x['productoId'])));
    const opciones = (this.productosActivos() ?? []).filter((p) => !ya.has(String(p['id']))).map((p) => ({ valor: String(p['id']), texto: `${p['nombre']} (${p['id']} · stock ${p['stock'] ?? 0})` }));
    const m = await this.formularios.formulario({
      titulo: `Agregar producto al catálogo de ${this.proveedor().nombre || this.proveedor().id}`,
      textoConfirmar: 'Agregar',
      campos: [
        { nombre: 'productoId', etiqueta: 'Producto', tipo: 'select', requerido: true, buscable: true, opciones },
        ...camposCatalogo().slice(0, 1),
        ...camposEmpaque(),
        ...camposCatalogo().slice(1),
      ],
      alCambiar: enlazarCostos(),
      alConfirmar: (v) => {
        const id = String(v['productoId']);
        // Un producto quitado puede volver a agregarse: si tenía empaque y ahora queda en 1, hay que borrarlo.
        const previas = Number(this.items().find((x) => String(x['productoId']) === id)?.['unidadesEmpaque']) || 1;
        return firstValueFrom(this.api.guardarCatalogo(this.proveedor().id, id, cuerpoCatalogo(v, 'A', previas)));
      },
      exito: 'Producto agregado al catálogo.',
    });
    if (m) {
      this.exito.set(m);
      await this.cargar();
    }
  }
}
