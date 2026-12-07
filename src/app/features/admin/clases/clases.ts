import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { PantallaTabla } from '../../../shared/pantalla-tabla/pantalla-tabla';
import { ConfigPantallaTabla } from '../../../shared/pantalla-tabla/pantalla-tabla.logic';
import { filasDe } from '../tablas/tablas.logic';
import { ESTADO_CLASE, ESTADO_HORARIO, mapaDe, opcionesDe, textoHorario } from './clases.logic';

type Fila = Record<string, unknown>;

/** `/admin/clases` (admin-clases.controller.js): clases con sus horarios, horarios y horarios por clase. */
@Component({
  selector: 'app-clases',
  imports: [PageHeader, PantallaTabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Clases" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Clases' }]">
      <p descripcion class="mb-0">Clases del gimnasio con su instructor, cupo máximo y horarios.</p>
    </app-page-header>
    @if (cargando()) {
      <p role="status" aria-live="polite"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Cargando clases…</p>
    }
    @for (c of configs(); track c.tabla) { <app-pantalla-tabla [config]="c" /> }
  `,
})
export class Clases implements OnInit {
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  protected readonly configs = signal<ConfigPantallaTabla[]>([]);
  protected readonly cargando = signal(true);

  ngOnInit(): void {
    void this.iniciar();
  }

  private async filas(tabla: string): Promise<Fila[]> {
    try {
      return filasDe(await firstValueFrom(this.admin.tablaFilas(tabla, { limit: 200 })));
    } catch {
      // Igual que la referencia: sin la tabla auxiliar se muestran los códigos.
      return [];
    }
  }

  private async iniciar(): Promise<void> {
    // ENT no lee la tabla empleado: el instructor se muestra con su código.
    const [servicios, empleados, horarios, clases] = await Promise.all([this.filas('servicio'), this.permisos.puede('empleados') ? this.filas('empleado') : Promise.resolve([]), this.filas('horario'), this.filas('clase')]);
    const nombreEmpleado = (e: Fila): string => `${e['nombre'] || ''} ${e['apellido'] || ''}`.trim();
    const mServicios = mapaDe(servicios, (s) => String(s['nombre'] || ''));
    const mEmpleados = mapaDe(empleados, nombreEmpleado);
    const mHorarios = mapaDe(horarios, textoHorario);
    const mClases = mapaDe(clases, (c) => String(c['nombre'] || ''));
    const por = (m: Map<string, string>) => (v: unknown): string => m.get(String(v)) || String(v ?? '');
    this.configs.set([
      {
        tabla: 'clase',
        titulo: 'Clases',
        columnas: ['id', 'nombre', 'servicioId', 'empleadoId', 'lugar', 'cupoMax', 'estado'],
        etiquetas: { id: 'Código', empleadoId: 'Instructor', cupoMax: 'Cupo máximo', servicioId: 'Servicio' },
        defaults: { estado: 'A', cupoMax: 20 },
        opciones: { servicioId: opcionesDe(servicios.filter((s) => s['tipo'] === 'I'), (s) => String(s['nombre'] || '')), ...(empleados.length ? { empleadoId: opcionesDe(empleados, nombreEmpleado) } : {}) },
        opcionesFijas: { estado: ESTADO_CLASE },
        formato: { servicioId: por(mServicios), empleadoId: por(mEmpleados), estado: (v) => ESTADO_CLASE[String(v)] || String(v || 'vacío') },
        relaciones: [{ tabla: 'clase_horario', titulo: 'Horarios de la clase', idLocal: 'claseId', idRemoto: 'horarioId', opcionesTabla: 'horario', camposExtra: { estado: 'A' } }],
        mensajeExito: 'Clase guardada.',
      },
      { tabla: 'horario', titulo: 'Horarios', columnas: ['id', 'dia', 'horaInicio', 'horaFin'], etiquetas: { id: 'Código' }, mensajeExito: 'Horario guardado.' },
      {
        tabla: 'clase_horario',
        titulo: 'Horarios por clase',
        columnas: ['claseId', 'horarioId', 'estado'],
        etiquetas: { claseId: 'Clase', horarioId: 'Horario' },
        defaults: { estado: 'A' },
        opciones: { claseId: opcionesDe(clases, (c) => String(c['nombre'] || '')), horarioId: opcionesDe(horarios, textoHorario) },
        opcionesFijas: { estado: ESTADO_HORARIO },
        formato: { claseId: por(mClases), horarioId: por(mHorarios), estado: (v) => ESTADO_HORARIO[String(v)] || String(v || 'vacío') },
        mensajeExito: 'Asignación guardada.',
      },
    ]);
    this.cargando.set(false);
  }
}
