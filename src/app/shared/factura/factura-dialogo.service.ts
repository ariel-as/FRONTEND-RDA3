import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FacturasApi, GimnasioAdminApi } from '../../core/api/fase2.api';
import { lista, mensajeDe } from '../../core/models/api.models';
import { Registro } from '../../core/models/dominio.models';
import { PermisosService } from '../../core/services/permisos.service';
import { FormularioDialogoService } from '../formulario-dialogo/formulario-dialogo.service';
import { idsDePendientes } from './factura.logic';

export interface VistaFactura {
  factura: Registro;
  gimnasio: Registro;
}

const datos = (r: unknown): Registro => ((r as { data?: Registro } | null)?.data ?? (r as Registro | null) ?? {}) as Registro;

/** factura.controller.js (versión simple): ofrecer la factura al cobrar y mostrar su detalle con «Imprimir». */
@Injectable({ providedIn: 'root' })
export class FacturaDialogoService {
  private readonly facturas = inject(FacturasApi);
  private readonly gimnasio = inject(GimnasioAdminApi);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly permisos = inject(PermisosService);

  readonly vista = signal<VistaFactura | null>(null);
  readonly errorVista = signal('');
  private resolver: (() => void) | null = null;

  /** Ventas e inscripciones que aún no tienen factura. */
  async idsSinFactura(): Promise<Set<string>> {
    try {
      return idsDePendientes(lista<Registro>((await firstValueFrom(this.facturas.pendientes({ limit: 500 }))) as never));
    } catch (e) {
      console.warn('No se pudo consultar lo pendiente de factura:', mensajeDe(e));
      return new Set();
    }
  }

  /** Al terminar un cobro: ofrece generar la factura (a nombre del cliente o de CONSUMIDOR FINAL) y la muestra. */
  async ofrecer(origen: { ventaId?: string | number; inscripcionId?: string | number; entradaId?: string | number }): Promise<string | null> {
    if (!this.permisos.puede('facturas:generar')) return null;
    const r = await this.formularios.abrir<Registro>({
      titulo: 'Generar factura',
      mensaje: 'El cobro quedó registrado. ¿Generar la factura ahora?',
      textoConfirmar: 'Generar factura',
      campos: [
        {
          nombre: 'aQuien',
          etiqueta: 'A nombre de',
          tipo: 'select',
          requerido: true,
          valor: 'cliente',
          opciones: [
            { valor: 'cliente', texto: 'El cliente de la operación' },
            { valor: '9999999999', texto: 'CONSUMIDOR FINAL' },
          ],
        },
      ],
      alConfirmar: async (v) => datos(await firstValueFrom(this.facturas.generar({ ...origen, ...(v['aQuien'] === '9999999999' ? { clienteId: '9999999999' } : {}) }))),
    });
    const generada = r?.resultado;
    if (!generada?.['id']) return null;
    await this.mostrar(generada['id'] as number | string);
    return 'Factura generada con número y clave del SRI (simulados).';
  }

  /** Abre el diálogo con el detalle de la factura. Si no se puede leer, lo dice en el mismo diálogo. */
  async mostrar(id: string | number): Promise<void> {
    this.errorVista.set('');
    let factura: Registro = {};
    let gim: Registro = {};
    try {
      const [f, g] = await Promise.all([
        firstValueFrom(this.facturas.detalle(id)),
        firstValueFrom(this.gimnasio.leer()).catch((e: unknown) => {
          console.warn('No se pudieron leer los datos del gimnasio:', mensajeDe(e));
          return {};
        }),
      ]);
      factura = datos(f);
      gim = datos(g);
    } catch (e) {
      this.errorVista.set(`La factura se generó, pero no se pudo mostrar; búscala en Facturas. (${mensajeDe(e, 'sin detalle')})`);
    }
    await new Promise<void>((resolve) => {
      this.resolver = resolve;
      this.vista.set({ factura, gimnasio: gim });
    });
  }

  cerrar(): void {
    this.vista.set(null);
    this.resolver?.();
    this.resolver = null;
  }
}
