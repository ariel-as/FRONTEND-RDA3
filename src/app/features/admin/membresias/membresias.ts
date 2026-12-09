import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MembresiasAdminApi } from '../../../core/api/fase2.api';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { PantallaTabla } from '../../../shared/pantalla-tabla/pantalla-tabla';
import { ConfigPantallaTabla } from '../../../shared/pantalla-tabla/pantalla-tabla.logic';
import { ESTADO_PLAN, ESTADO_SERVICIO, SI_NO, TIPO_PLAN, duracionTexto, ingresosTexto, normalizarPlanes, porTiempo, precioTexto, servicioInterno, siNoTexto, tipoTexto } from './membresias.logic';

/** `/admin/membresias` (admin-membresias.controller.js): planes con servicios y promociones, servicios y promociones. */
@Component({
  selector: 'app-membresias',
  imports: [PageHeader, PantallaTabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Planes y promociones" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Planes y promociones' }]">
      <p descripcion class="mb-0">Planes que se venden en recepción y en la web, sus servicios incluidos y las promociones.</p>
    </app-page-header>
    @for (c of configs; track c.tabla) { <app-pantalla-tabla [config]="c" /> }
  `,
})
export class Membresias {
  private readonly api = inject(MembresiasAdminApi);

  protected readonly configs: ConfigPantallaTabla[] = [
    {
      tabla: 'membresia',
      titulo: 'Planes',
      cargarFilas: async () => normalizarPlanes(await firstValueFrom(this.api.listar())),
      columnas: ['id', 'nombre', 'tipo', 'duracion', 'numIngresos', 'numPersonas', 'precio', 'pagaIva', 'publicarWeb', 'estado'],
      etiquetas: { id: 'Código', numPersonas: 'Personas', numIngresos: 'Ingresos', pagaIva: 'Paga IVA', publicarWeb: 'En la web' },
      ayudas: { precio: 'Escribe el precio sin IVA. La tabla muestra el precio con IVA calculado.' },
      formato: { tipo: tipoTexto, duracion: duracionTexto, numIngresos: ingresosTexto, precio: precioTexto, pagaIva: siNoTexto, publicarWeb: siNoTexto },
      defaults: { tipo: 'T', pagaIva: 'S', incluyeRutina: 'S', esEstudiantil: 'N', publicarWeb: 'S', estado: 'A', numPersonas: 1 },
      opcionesFijas: { tipo: TIPO_PLAN, unidadDuracion: { D: 'Días', M: 'Meses calendario' }, pagaIva: SI_NO, incluyeRutina: SI_NO, esEstudiantil: SI_NO, publicarWeb: SI_NO, estado: ESTADO_PLAN },
      visibleSi: { duracion: porTiempo, unidadDuracion: porTiempo, numIngresos: (v) => !porTiempo(v) },
      relaciones: [
        { tabla: 'membresia_servicio', titulo: 'Servicios incluidos (solo servicios internos)', idLocal: 'membresiaId', idRemoto: 'servicioId', opcionesTabla: 'servicio', filtrar: servicioInterno },
        { tabla: 'membresia_promocion', titulo: 'Promociones que aplican al plan', idLocal: 'membresiaId', idRemoto: 'promocionId', opcionesTabla: 'promocion' },
      ],
      mensajeExito: 'Plan guardado.',
    },
    {
      tabla: 'servicio',
      titulo: 'Servicios',
      columnas: ['id', 'nombre', 'descripcion', 'tipo', 'estado'],
      etiquetas: { id: 'Código' },
      defaults: { tipo: 'I', estado: 'A' },
      opcionesFijas: { tipo: { I: 'Interno del gimnasio', A: 'Ofrecido por un profesional aliado' }, estado: ESTADO_SERVICIO },
      mensajeExito: 'Servicio guardado.',
    },
    {
      tabla: 'promocion',
      titulo: 'Promociones',
      columnas: ['id', 'descripcion', 'fechaIni', 'fechaFin', 'porcentaje', 'requiereAutoriz'],
      etiquetas: { id: 'Número', fechaIni: 'Inicio', fechaFin: 'Fin', requiereAutoriz: 'Requiere autorización' },
      defaults: { requiereAutoriz: 'N' },
      opcionesFijas: { requiereAutoriz: SI_NO },
      relaciones: [{ tabla: 'membresia_promocion', titulo: 'Planes a los que aplica', idLocal: 'promocionId', idRemoto: 'membresiaId', opcionesTabla: 'membresia' }],
      mensajeExito: 'Promoción guardada.',
    },
  ];
}
