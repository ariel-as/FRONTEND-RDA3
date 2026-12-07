import { ChangeDetectionStrategy, Component, OnChanges, SimpleChanges, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ComprasApi } from '../../../core/api/fase2.api';
import { mensajeDe } from '../../../core/models/api.models';
import { IMAGEN_GENERICA, imagenProducto, rutaImagen, urlImagenValida } from '../../../core/models/presentacion';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { AyudaInfo } from '../../../shared/components/ayuda-info/ayuda-info';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { ResumenErroresFormulario } from '../../../shared/components/resumen-errores-formulario/resumen-errores-formulario';
import { aplicarErroresServidor } from '../../../shared/errores-servidor';
import { ModoProducto, aplicarModo, crearFormProducto, cuerpoCatalogo, cuerpoProducto, faltaFechaCaducidad } from './producto-form';

export interface OpcionSelect {
  valor: string;
  texto: string;
}

/**
 * Formulario de producto (admin-productos.controller.js): crear, editar y crear desde el catálogo de un proveedor.
 * El padre pasa el modo, el producto a editar (con todos sus valores reales) y las listas de categorías y unidades.
 */
@Component({
  selector: 'app-producto-formulario',
  imports: [ReactiveFormsModule, RouterLink, CampoFormulario, BotonAccion, Mensaje, ResumenErroresFormulario, AyudaInfo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card card-body mb-4" [formGroup]="form" (ngSubmit)="guardar()" novalidate aria-labelledby="titulo-form">
      <h2 id="titulo-form" class="h5">{{ titulo() }}</h2>
      <p class="small text-body-secondary">Los campos con * son obligatorios.</p>
      @if (modo() === 'proveedor') {
        <div class="alert alert-info" role="status">
          Se crea con stock 0, sin publicar en la web y con precio de venta igual al costo pactado (temporal).
          <a [routerLink]="['/admin/compras']" [queryParams]="{ catalogo: proveedorId() }">Volver al catálogo del proveedor</a>
        </div>
      }
      <app-resumen-errores-formulario [form]="form" [intentos]="intentos()" [etiquetas]="etiquetas" [ids]="ids" />

      <fieldset class="mb-3">
        <legend class="fs-6"><i class="bi bi-box-seam" aria-hidden="true"></i> Datos básicos</legend>
        <div class="row g-2">
          <div class="col-12 col-md-4">
            <app-campo-formulario etiqueta="Código" idCampo="id" [control]="form.controls.id" ayuda="Déjalo vacío y se genera solo." info="Código del producto: identificador interno. Si lo dejas vacío, el sistema asigna el siguiente PF.">
              <input id="id" class="form-control" formControlName="id" maxlength="13" autocomplete="off" placeholder="Ej.: PF0112 (déjalo vacío y se genera solo)" />
            </app-campo-formulario>
          </div>
          <div class="col-12 col-md-8">
            <app-campo-formulario etiqueta="Nombre" idCampo="nombre" [obligatorio]="true" [control]="form.controls.nombre">
              <input id="nombre" class="form-control" formControlName="nombre" maxlength="100" autocomplete="off" placeholder="Ej.: Proteína Whey 2 lb" />
            </app-campo-formulario>
          </div>
          <div class="col-12 col-md-6">
            <app-campo-formulario etiqueta="Categoría" idCampo="categoriaId" [obligatorio]="true" [control]="form.controls.categoriaId" [errorServidor]="errorCategorias()">
              <select id="categoriaId" class="form-select" formControlName="categoriaId">
                <option value="">Selecciona</option>
                @for (c of categorias(); track c.valor) {
                  <option [value]="c.valor">{{ c.texto }}</option>
                }
              </select>
            </app-campo-formulario>
          </div>
          <div class="col-6 col-md-3">
            <app-campo-formulario etiqueta="Unidad" idCampo="unidadMedidaId" [control]="form.controls.unidadMedidaId">
              <select id="unidadMedidaId" class="form-select" formControlName="unidadMedidaId">
                @for (u of unidades(); track u.valor) {
                  <option [value]="u.valor">{{ u.texto }}</option>
                }
              </select>
            </app-campo-formulario>
          </div>
          <div class="col-6 col-md-3">
            <app-campo-formulario etiqueta="Contenido" idCampo="contenido" [control]="form.controls.contenido">
              <input id="contenido" class="form-control" type="number" step="0.01" min="0" inputmode="decimal" formControlName="contenido" placeholder="Ej.: 2 (lb)" />
            </app-campo-formulario>
          </div>
          <div class="col-6 col-md-3">
            <app-campo-formulario etiqueta="Talla" idCampo="talla" [control]="form.controls.talla">
              <input id="talla" class="form-control" formControlName="talla" maxlength="4" autocomplete="off" />
            </app-campo-formulario>
          </div>
        </div>
      </fieldset>

      <fieldset class="mb-3">
        <legend class="fs-6"><i class="bi bi-cash-coin" aria-hidden="true"></i> Precio y venta</legend>
        <div class="row g-2">
          @if (modo() !== 'proveedor') {
            <div class="col-6 col-md-3">
              <app-campo-formulario etiqueta="Precio sin IVA" idCampo="precio" [obligatorio]="true" [control]="form.controls.precio">
                <div class="input-group"><span class="input-group-text" aria-hidden="true">$</span><input id="precio" class="form-control" type="number" step="0.01" min="0.01" inputmode="decimal" formControlName="precio" /></div>
              </app-campo-formulario>
            </div>
          }
          <div class="col-6 col-md-3 d-flex align-items-center">
            <div class="form-check form-switch pf-interruptor mt-2">
              <input id="pagaIva" class="form-check-input" type="checkbox" role="switch" formControlName="pagaIva" />
              <label class="form-check-label" for="pagaIva">Grava IVA</label>
              <app-ayuda-info texto="Grava IVA: márcalo si al venderlo se cobra 15 % de IVA." etiqueta="Grava IVA" />
            </div>
          </div>
          @if (modo() !== 'proveedor') {
            <div class="col-6 col-md-3 d-flex align-items-center">
              <div class="form-check form-switch pf-interruptor mt-2">
                <input id="publicarWeb" class="form-check-input" type="checkbox" role="switch" formControlName="publicarWeb" />
                <label class="form-check-label" for="publicarWeb">Vender en web</label>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <app-campo-formulario etiqueta="Estado" idCampo="estado" [control]="form.controls.estado">
                <select id="estado" class="form-select" formControlName="estado">
                  <option value="A">A la venta</option>
                  <option value="P">Pendiente</option>
                  <option value="I">Inactivo</option>
                </select>
              </app-campo-formulario>
            </div>
          }
        </div>
      </fieldset>

      <fieldset class="mb-3">
        <legend class="fs-6"><i class="bi bi-boxes" aria-hidden="true"></i> Inventario</legend>
        <div class="row g-2">
          @if (modo() !== 'proveedor') {
            <div class="col-6 col-md-3">
              <app-campo-formulario etiqueta="Stock" idCampo="stock" [control]="form.controls.stock" [ayuda]="modo() === 'editar' ? 'Si lo subes, entra como un lote nuevo.' : 'Unidades con las que empieza.'">
                <div class="input-group"><input id="stock" class="form-control" type="number" step="1" min="0" inputmode="numeric" formControlName="stock" placeholder="Ej.: 24" /><span class="input-group-text" aria-hidden="true">u</span></div>
              </app-campo-formulario>
            </div>
          }
          <div class="col-6 col-md-3">
            <app-campo-formulario etiqueta="Stock mínimo" idCampo="stockMin" [control]="form.controls.stockMin" ayuda="Opcional: avisa cuando baje de aquí.">
              <div class="input-group"><input id="stockMin" class="form-control" type="number" step="1" min="0" inputmode="numeric" formControlName="stockMin" placeholder="Ej.: 5" /><span class="input-group-text" aria-hidden="true">u</span></div>
            </app-campo-formulario>
          </div>
          <div class="col-6 col-md-3">
            <app-campo-formulario [etiqueta]="modo() === 'proveedor' ? 'Costo pactado (sin IVA)' : 'Costo unitario'" idCampo="costoUnit" [obligatorio]="modo() === 'proveedor'" [control]="form.controls.costoUnit">
              <div class="input-group"><span class="input-group-text" aria-hidden="true">$</span><input id="costoUnit" class="form-control" type="number" step="0.01" min="0" inputmode="decimal" formControlName="costoUnit" /></div>
            </app-campo-formulario>
          </div>
          @if (modo() === 'proveedor') {
            <div class="col-6 col-md-3">
              <app-campo-formulario etiqueta="Código del proveedor" idCampo="codigoProveedor" [control]="form.controls.codigoProveedor" info="El código con el que el proveedor identifica este producto en sus facturas.">
                <input id="codigoProveedor" class="form-control" formControlName="codigoProveedor" maxlength="30" autocomplete="off" />
              </app-campo-formulario>
            </div>
            <div class="col-6 col-md-3">
              <app-campo-formulario etiqueta="Cantidad mínima" idCampo="cantidadMinima" [control]="form.controls.cantidadMinima">
                <div class="input-group"><input id="cantidadMinima" class="form-control" type="number" step="1" min="1" inputmode="numeric" formControlName="cantidadMinima" placeholder="Ej.: 6" /><span class="input-group-text" aria-hidden="true">u</span></div>
              </app-campo-formulario>
            </div>
          } @else {
            <div class="col-12 col-md-6">
              <app-campo-formulario etiqueta="Motivo del ajuste" idCampo="motivoAjuste" [control]="form.controls.motivoAjuste">
                <input id="motivoAjuste" class="form-control" formControlName="motivoAjuste" maxlength="200" autocomplete="off" />
              </app-campo-formulario>
            </div>
          }
          <div class="col-12">
            <div class="form-check form-switch pf-interruptor">
              <input id="controlaCaducidad" class="form-check-input" type="checkbox" role="switch" formControlName="controlaCaducidad" />
              <label class="form-check-label" for="controlaCaducidad">Caduca</label>
            </div>
          </div>
          @if (caduca()) {
            <div class="col-6 col-md-3">
              <app-campo-formulario etiqueta="Días de alerta" idCampo="diasAlertaCad" [control]="form.controls.diasAlertaCad" ayuda="Entre 1 y 365." info="Cuántos días antes de que caduque un lote aparece el aviso «Por caducar».">
                <div class="input-group"><input id="diasAlertaCad" class="form-control" type="number" min="1" max="365" inputmode="numeric" formControlName="diasAlertaCad" placeholder="Ej.: 30" /><span class="input-group-text" aria-hidden="true">días</span></div>
              </app-campo-formulario>
            </div>
            @if (modo() !== 'proveedor') {
              <div class="col-6 col-md-3">
                <app-campo-formulario etiqueta="Caducidad del lote" idCampo="fechaCaducidad" [control]="form.controls.fechaCaducidad">
                  <input id="fechaCaducidad" class="form-control" type="date" formControlName="fechaCaducidad" />
                </app-campo-formulario>
              </div>
            }
          }
        </div>
      </fieldset>

      <fieldset class="mb-3">
        <legend class="fs-6"><i class="bi bi-image" aria-hidden="true"></i> Descripción e imagen</legend>
        <app-campo-formulario etiqueta="Descripción" idCampo="descripcion" [control]="form.controls.descripcion">
          <textarea id="descripcion" class="form-control" rows="2" maxlength="300" formControlName="descripcion"></textarea>
        </app-campo-formulario>
        <div class="d-flex gap-3 align-items-start">
          <div class="flex-grow-1">
            <app-campo-formulario etiqueta="Enlace de la imagen (opcional)" idCampo="imagenUrl" [control]="form.controls.imagenUrl" ayuda="Pega el enlace directo de la imagen; debe empezar con https://" [errorServidor]="imagenFalla() ? 'No se pudo cargar la imagen con ese enlace.' : ''">
              <input id="imagenUrl" class="form-control" type="url" inputmode="url" maxlength="500" placeholder="https://" formControlName="imagenUrl" autocomplete="off" />
            </app-campo-formulario>
            <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="!form.controls.imagenUrl.value" (click)="quitarImagen()">Quitar imagen</button>
          </div>
          <img class="img-fluid rounded border" width="96" height="96" style="object-fit: cover" [src]="vista()" [alt]="form.controls.nombre.value || 'Vista previa de la imagen del producto'" (error)="alFallarImagen()" />
        </div>
      </fieldset>

      <app-mensaje [tipo]="resultado().tipo" [texto]="resultado().texto" />
      <div class="pf-acciones-fijas d-flex flex-wrap justify-content-end gap-2">
        <button type="button" class="btn btn-outline-secondary" [disabled]="guardando()" (click)="cancelado.emit()">Cancelar</button>

        <app-boton-accion type="submit" icono="check-lg" [cargando]="guardando()" textoCargando="Guardando…">{{ modo() === 'editar' ? 'Guardar cambios' : modo() === 'proveedor' ? 'Crear y agregar al catálogo' : 'Crear producto' }}</app-boton-accion>
      </div>
    </form>
  `,
})
export class ProductoFormulario implements OnChanges {
  private readonly admin = inject(AdminApi);
  private readonly compras = inject(ComprasApi);

  readonly modo = input<ModoProducto>('crear');
  /** Valores reales del producto a editar (de `GET /admin/productos/:id`). */
  readonly producto = input<Record<string, unknown> | null>(null);
  readonly categorias = input<OpcionSelect[]>([]);
  readonly unidades = input<OpcionSelect[]>([{ valor: 'UND', texto: 'Unidad' }]);
  readonly errorCategorias = input('');
  readonly proveedorId = input('');
  readonly guardado = output<string>();
  readonly cancelado = output<void>();

  protected readonly form = crearFormProducto();
  protected readonly intentos = signal(0);
  protected readonly guardando = signal(false);
  protected readonly imagenFalla = signal(false);
  protected readonly resultado = signal<{ tipo: 'exito' | 'error'; texto: string }>({ tipo: 'exito', texto: '' });
  private stockOriginal: string | number | null = null;

  protected readonly etiquetas = {
    nombre: 'Nombre', categoriaId: 'Categoría', precio: 'Precio sin IVA', costoUnit: 'Costo', id: 'Código', stockMin: 'Stock mínimo', stock: 'Stock',
    diasAlertaCad: 'Días de alerta', fechaCaducidad: 'Caducidad del lote', imagenUrl: 'Enlace de la imagen', descripcion: 'Descripción', talla: 'Talla',
    contenido: 'Contenido', cantidadMinima: 'Cantidad mínima', codigoProveedor: 'Código del proveedor', motivoAjuste: 'Motivo del ajuste',
  };
  protected readonly ids = Object.fromEntries(Object.keys(this.etiquetas).map((k) => [k, k]));

  private readonly valorImagen = toSignal(this.form.controls.imagenUrl.valueChanges, { initialValue: '' });
  private readonly valorCaduca = toSignal(this.form.controls.controlaCaducidad.valueChanges, { initialValue: false });
  protected readonly caduca = () => this.valorCaduca();
  protected readonly vista = () => {
    const url = urlImagenValida(this.valorImagen());
    return this.imagenFalla() || !url ? rutaImagen(imagenProducto(this.form.controls.id.value)) || IMAGEN_GENERICA : url;
  };

  constructor() {
    effect(() => {
      aplicarModo(this.form, this.modo());
      if (this.modo() === 'proveedor') this.resultado.set({ tipo: 'exito', texto: '' });
    });
    this.form.controls.imagenUrl.valueChanges.subscribe(() => this.imagenFalla.set(false));
  }

  ngOnChanges(cambios: SimpleChanges): void {
    // Solo el modo o el producto reinician el formulario: que lleguen las categorías o unidades no borra lo escrito.
    if (cambios['modo'] || cambios['producto']) this.precargar();
  }

  protected titulo(): string {
    const m = this.modo();
    if (m === 'proveedor') return `Producto nuevo del proveedor ${this.proveedorId()}`;
    if (m === 'editar') return `Editar ${this.producto()?.['nombre'] ?? this.producto()?.['id'] ?? 'producto'}`;
    return 'Agregar producto';
  }

  /** Editar precarga todos los valores reales del producto (no los de Tablas). */
  private precargar(): void {
    const p = this.producto();
    this.resultado.set({ tipo: 'exito', texto: '' });
    this.intentos.set(0);
    if (this.modo() === 'editar' && p) {
      this.stockOriginal = (p['stock'] as number | null | undefined) ?? null;
      const sn = (v: unknown): boolean => v === 'S' || v === true;
      this.form.reset({
        id: String(p['id'] ?? ''), nombre: String(p['nombre'] ?? ''), categoriaId: String(p['categoriaId'] ?? ''), unidadMedidaId: String(p['unidadMedidaId'] ?? 'UND'),
        contenido: (p['contenido'] as number | null) ?? null, talla: String(p['talla'] ?? ''), precio: (p['precio'] as number | null) ?? null,
        pagaIva: sn(p['pagaIva']), publicarWeb: sn(p['publicarWeb']), stock: (p['stock'] as number | null) ?? null, stockMin: (p['stockMin'] as number | null) ?? null,
        costoUnit: (p['costoUnit'] as number | null) ?? null, motivoAjuste: '', controlaCaducidad: sn(p['controlaCaducidad']),
        diasAlertaCad: (p['diasAlertaCad'] as number | null) ?? null, fechaCaducidad: '', estado: String(p['estado'] ?? 'A'),
        descripcion: String(p['descripcion'] ?? ''), imagenUrl: String(p['imagenUrl'] ?? ''),
      });
      aplicarModo(this.form, 'editar');
    } else if (this.modo() !== 'editar') {
      this.stockOriginal = null;
      this.form.reset();
      aplicarModo(this.form, this.modo());
    }
  }

  protected quitarImagen(): void {
    this.form.controls.imagenUrl.setValue('');
    document.getElementById('imagenUrl')?.focus();
  }
  protected alFallarImagen(): void {
    if (urlImagenValida(this.form.controls.imagenUrl.value)) this.imagenFalla.set(true);
  }

  protected async guardar(): Promise<void> {
    this.intentos.update((n) => n + 1);
    this.resultado.set({ tipo: 'exito', texto: '' });
    const v = this.form.getRawValue();
    if (this.modo() !== 'proveedor' && faltaFechaCaducidad(v, this.stockOriginal)) {
      this.form.controls.fechaCaducidad.setErrors({ servidor: 'Escribe la fecha de caducidad del lote que entra.' });
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    try {
      let mensaje: string;
      if (this.modo() === 'proveedor') {
        const creado = (await firstValueFrom(this.compras.productoNuevo(this.proveedorId(), cuerpoCatalogo(v)))) as { data?: { nombre?: string } } | null;
        const p = creado?.data ?? (creado as { nombre?: string } | null);
        mensaje = `Producto ${p?.nombre ?? ''} creado con stock 0 y agregado al catálogo del proveedor. Revisa su precio de venta antes de publicarlo.`.replace('  ', ' ');
      } else if (this.modo() === 'editar') {
        await firstValueFrom(this.admin.editarProducto(String(this.producto()?.['id'] ?? v.id), cuerpoProducto(v, 'editar')));
        mensaje = 'Producto actualizado.';
      } else {
        await firstValueFrom(this.admin.crearProducto(cuerpoProducto(v, 'crear')));
        mensaje = 'Producto creado.';
      }
      this.guardado.emit(mensaje);
      if (this.modo() !== 'editar') {
        this.form.reset();
        aplicarModo(this.form, this.modo());
        this.intentos.set(0);
        this.resultado.set({ tipo: 'exito', texto: mensaje });
      }
    } catch (error) {
      aplicarErroresServidor(this.form, error);
      this.resultado.set({ tipo: 'error', texto: mensajeDe(error, 'No se pudo guardar el producto.') });
    } finally {
      this.guardando.set(false);
    }
  }
}
