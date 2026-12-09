import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { InventarioApi } from '../../../core/api/fase2.api';
import { Registro } from '../../../core/models/dominio.models';
import { Respuesta, lista, mensajeDe } from '../../../core/models/api.models';
import { MensajesService } from '../../../core/services/mensajes.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { ComboboxBusqueda, OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';

const texto = (v: unknown): string => (v === null || v === undefined || v === '' ? '—' : String(v));

/** Opciones `{ valor, texto }` de `/admin/tablas/:tabla/opciones` (acepta los nombres de la referencia). */
export function opcionesDe(respuesta: unknown): OpcionCombo[] {
  return lista(respuesta as Respuesta<Record<string, unknown>>).map((o) => {
    const valor = String(o['valor'] ?? o['value'] ?? o['id'] ?? '');
    return { valor, texto: String(o['texto'] ?? o['label'] ?? o['descripcion'] ?? o['nombre'] ?? valor) };
  });
}

/** Costo pactado de la fila (`costoUnit` en la API): vacío, 0 o inválido cuenta como $0. */
export const costoPactado = (p: Registro): number => Number(p['costoUnit'] ?? p['costo'] ?? p['costoPactado']) || 0;

/** Proveedores recién asignados cuyo costo pactado sigue en $0 (hay que fijarlo en el catálogo del proveedor). */
export function recienSinCosto(antes: string[], filas: Registro[], codigo: (p: Registro) => string, nombre: (p: Registro) => string): { id: string; nombre: string }[] {
  return filas.filter((p) => !antes.includes(codigo(p)) && costoPactado(p) <= 0).map((p) => ({ id: codigo(p), nombre: nombre(p) }));
}

/** Proveedores del producto: lista y asigna con casillas (`GET` y `PUT /admin/productos/:id/proveedores`). */
@Component({
  selector: 'app-proveedores-producto',
  imports: [ComboboxBusqueda, EstadoVacio, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card card-body" aria-labelledby="titulo-proveedores-producto">
      <h2 id="titulo-proveedores-producto" class="h5">Proveedores del producto</h2>
      <div class="row g-2 align-items-start mb-3">
        <div class="col-12 col-md-8">
          <app-combobox-busqueda etiqueta="Producto" [opciones]="productos()" (elegido)="elegir($event)" ayuda="Elige un producto para ver sus proveedores." />
        </div>
        @if (puedeGestionar()) {
          <div class="col-12 col-md-4 pf-accion-campo">
            <button type="button" class="btn btn-outline-primary w-100" [disabled]="!elegido()" (click)="asignar()">Asignar proveedores</button>
          </div>
        }
      </div>
      @if (sinCosto().length) {
        <div class="alert alert-warning" role="alert">
          <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
          Pon el costo pactado en el catálogo del proveedor (Compras → Proveedores):
          @for (p of sinCosto(); track p.id; let ultimo = $last) {
            <a class="alert-link" [routerLink]="['/admin/compras']" [queryParams]="{ catalogo: p.id }">{{ p.nombre }}</a>{{ ultimo ? '.' : ', ' }}
          }
        </div>
      }
      <div aria-live="polite">
        @if (!elegido()) {
          <app-estado-vacio titulo="Elige un producto" mensaje="Aquí verás los proveedores que lo venden." icono="truck" />
        } @else if (cargando()) {
          <span class="pf-skeleton"></span>
        } @else if (error()) {
          <div class="alert alert-danger" role="alert">{{ error() }}</div>
        } @else if (!filas().length) {
          <app-estado-vacio titulo="Sin proveedores" mensaje="Este producto aún no tiene proveedores asignados." icono="truck" />
        } @else {
          <div class="table-responsive">
            <table class="table align-middle mb-0">
              <caption class="visually-hidden">Proveedores del producto</caption>
              <thead><tr><th scope="col">Código</th><th scope="col">Proveedor</th><th scope="col">Teléfono</th></tr></thead>
              <tbody>
                @for (p of filas(); track $index) {
                  <tr>
                    <th scope="row">{{ codigo(p) }}</th>
                    <td>{{ nombre(p) }}</td>
                    <td>{{ telefono(p) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </section>
  `,
})
export class ProveedoresProducto {
  private readonly admin = inject(AdminApi);
  private readonly inventario = inject(InventarioApi);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly mensajes = inject(MensajesService);
  private readonly permisos = inject(PermisosService);

  /** Productos del listado, para el selector (si la API de opciones falla). */
  readonly productos = input<OpcionCombo[]>([]);
  protected readonly elegido = signal('');
  protected readonly filas = signal<Registro[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly sinCosto = signal<{ id: string; nombre: string }[]>([]);
  protected readonly puedeGestionar = () => this.permisos.puede('inventario:gestionar');

  protected readonly codigo = (p: Registro): string => texto(p['proveedorId'] ?? p['id']);
  protected readonly nombre = (p: Registro): string => texto((p['proveedor'] as Registro | undefined)?.['nombre'] ?? p['nombre'] ?? p['razonSocial']);
  protected readonly telefono = (p: Registro): string => texto((p['proveedor'] as Registro | undefined)?.['telefono'] ?? p['telefono']);

  protected elegir(o: OpcionCombo | null): void {
    this.elegido.set(o?.valor ?? '');
    this.sinCosto.set([]);
    void this.cargar();
  }

  /** Se llama desde la fila del producto («Proveedores»). */
  seleccionar(id: string): void {
    this.elegido.set(id);
    this.sinCosto.set([]);
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    const id = this.elegido();
    if (!id) return;
    this.cargando.set(true);
    this.error.set('');
    try {
      this.filas.set(lista<Registro>((await firstValueFrom(this.inventario.proveedores(id))) as never));
    } catch (e) {
      this.filas.set([]);
      this.error.set(mensajeDe(e, 'No se pudieron cargar los proveedores.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected async asignar(): Promise<void> {
    const id = this.elegido();
    if (!id) return;
    let opciones: OpcionCombo[];
    try {
      opciones = opcionesDe(await firstValueFrom(this.admin.tablaOpciones('proveedor')));
    } catch {
      this.mensajes.advertencia('No se pudo cargar la lista de proveedores; intenta de nuevo.');
      return;
    }
    const marcados = this.filas().map((p) => this.codigo(p));
    const m = await this.formularios.formulario({
      titulo: 'Asignar proveedores',
      mensaje: 'Marca los proveedores que venden este producto.',
      campos: [{ nombre: 'proveedores', etiqueta: 'Proveedores', tipo: 'checkboxes', opciones, valor: marcados }],
      alConfirmar: (v) => firstValueFrom(this.inventario.guardarProveedores(id, (v['proveedores'] as string[]) ?? [])),
      exito: 'Proveedores actualizados.',
    });
    if (m) {
      this.mensajes.exito(m);
      await this.cargar();
      this.sinCosto.set(recienSinCosto(marcados, this.filas(), this.codigo, this.nombre));
    }
  }
}
