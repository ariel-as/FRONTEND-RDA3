import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AdminApi } from '../../core/api/admin.api';
import { MembresiasAdminApi } from '../../core/api/fase2.api';
import { PermisosService } from '../../core/services/permisos.service';
import { Membresias } from '../../features/admin/membresias/membresias';
import { FormularioDialogoService } from '../formulario-dialogo/formulario-dialogo.service';
import { PantallaTabla } from './pantalla-tabla';

type Fila = Record<string, unknown>;
const col = (nombre: string, extra: Fila = {}): Fila => ({ nombre, ...extra });

const METAS: Record<string, Fila> = {
  membresia: {
    idCampos: ['id'],
    columnas: [col('id', { esId: true }), col('nombre'), col('tipo'), col('duracion', { tipo: 'int' }), col('unidadDuracion'), col('numIngresos', { tipo: 'int' }), col('numPersonas', { tipo: 'int' }), col('precio', { tipo: 'decimal' }), col('pagaIva'), col('incluyeRutina'), col('esEstudiantil'), col('publicarWeb'), col('estado')],
  },
  servicio: { idCampos: ['id'], columnas: [col('id', { esId: true }), col('nombre'), col('tipo'), col('estado')] },
  promocion: { idCampos: ['id'], columnas: [col('id', { esId: true }), col('descripcion'), col('porcentaje'), col('requiereAutoriz')] },
  membresia_servicio: { idCampos: ['membresiaId', 'servicioId'], columnas: [col('membresiaId'), col('servicioId')] },
  membresia_promocion: { idCampos: ['membresiaId', 'promocionId'], columnas: [col('membresiaId'), col('promocionId')] },
};

/** Registro crudo de la tabla: los nombres de la meta. */
const PLAN_CRUDO = { id: 'M01', nombre: 'Mensual', tipo: 'T', duracion: 1, unidadDuracion: 'M', numIngresos: null, numPersonas: 2, precio: 30, pagaIva: 'S', incluyeRutina: 'S', esEstudiantil: 'N', publicarWeb: 'S', estado: 'A' };
/** Fila de `/admin/membresias`: otros nombres y tipos. */
const PLAN_LISTA = { id: 'M01', nombre: 'Mensual', tipo: 'T', duracion: 1, unidadDuracion: 'M', personas: 2, precio: 30, precioConIva: 34.5, porcentajeIva: 15, publicarWeb: true, estado: 'A' };

const FILAS: Record<string, Fila[]> = {
  servicio: [{ id: 'S1', nombre: 'Sauna', tipo: 'I' }, { id: 'S2', nombre: 'Nutrición', tipo: 'A' }, { id: 'S3', nombre: 'Piscina', tipo: 'I' }],
  promocion: [{ id: 7, descripcion: 'Navidad' }, { id: 8, descripcion: 'Verano' }],
  membresia: [{ id: 'M01', nombre: 'Mensual' }, { id: 'M02', nombre: 'Anual' }],
};

describe('pantalla de tabla: editar', () => {
  let admin: Record<string, jest.Mock>;
  let formularios: FormularioDialogoService;
  let pantallas: PantallaTabla[];

  beforeEach(async () => {
    admin = {
      tablaMeta: jest.fn((t: string) => of(METAS[t])),
      tablaOpciones: jest.fn(() => of([])),
      tablaFilas: jest.fn((t: string, p?: Fila) => {
        if (t === 'membresia_servicio') return of({ data: p?.['membresiaId'] === 'M01' ? [{ membresiaId: 'M01', servicioId: 'S3' }] : [] });
        if (t === 'membresia_promocion') return of({ data: p?.['membresiaId'] === 'M01' || p?.['promocionId'] === '7' ? [{ membresiaId: 'M01', promocionId: 7 }] : [] });
        return of({ data: FILAS[t] ?? [] });
      }),
      tablaFila: jest.fn((t: string) => of({ data: t === 'membresia' ? PLAN_CRUDO : { id: 7, descripcion: 'Navidad', porcentaje: 10, requiereAutoriz: 'N' } })),
      tablaEditar: jest.fn(() => of({})),
      tablaCrear: jest.fn(() => of({})),
      tablaEliminar: jest.fn(() => of({})),
    };
    await TestBed.configureTestingModule({
      imports: [Membresias],
      providers: [
        provideRouter([]),
        { provide: AdminApi, useValue: admin },
        { provide: MembresiasAdminApi, useValue: { listar: () => of({ data: [PLAN_LISTA] }) } },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Membresias);
    formularios = TestBed.inject(FormularioDialogoService);
    fixture.detectChanges();
    await fixture.whenStable();
    pantallas = fixture.debugElement.queryAll(By.directive(PantallaTabla)).map((d) => d.componentInstance as PantallaTabla);
  });

  const abrir = async (p: PantallaTabla, fila: Fila): Promise<void> => {
    void (p as unknown as { formulario(m: string, f: Fila): Promise<void> }).formulario('editar', fila);
    for (let i = 0; i < 20 && !formularios.solicitud(); i++) await new Promise((r) => setTimeout(r, 0));
  };
  const campos = (): { nombre: string; etiqueta: string; opciones?: { valor: string }[] }[] => (formularios.solicitud() as unknown as { campos: { nombre: string; etiqueta: string; opciones?: { valor: string }[] }[] }).campos;

  it('las filas de planes se normalizan a los nombres de la tabla', () => {
    const fila = (pantallas[0] as unknown as { filas(): Fila[] }).filas()[0];
    expect(fila).toMatchObject({ numPersonas: 2, pagaIva: 'S', publicarWeb: 'S' });
  });

  it('editar un plan conserva todos los valores del registro', async () => {
    const fila = (pantallas[0] as unknown as { filas(): Fila[] }).filas()[0];
    await abrir(pantallas[0], fila);
    expect(admin['tablaFila']).toHaveBeenCalledWith('membresia', 'M01');
    expect(formularios.solicitud()?.form.getRawValue()).toMatchObject({ nombre: 'Mensual', tipo: 'T', duracion: 1, unidadDuracion: 'M', numPersonas: 2, precio: 30, pagaIva: 'S', incluyeRutina: 'S', esEstudiantil: 'N', publicarWeb: 'S', estado: 'A' });
    formularios.cancelar();
  });

  it('editar un plan muestra las casillas de relaciones con lo ya asignado', async () => {
    const fila = (pantallas[0] as unknown as { filas(): Fila[] }).filas()[0];
    await abrir(pantallas[0], fila);
    const etiquetas = campos().map((c) => c.etiqueta);
    expect(etiquetas).toContain('Servicios incluidos (solo servicios internos)');
    expect(etiquetas).toContain('Promociones que aplican al plan');
    const servicios = campos().find((c) => c.nombre === 'rel:membresia_servicio');
    expect(servicios?.opciones?.map((o) => o.valor)).toEqual(['S1', 'S3']);
    const valores = formularios.solicitud()?.form.getRawValue() as Fila;
    expect(valores['rel:membresia_servicio']).toEqual(['S3']);
    expect(valores['rel:membresia_promocion']).toEqual(['7']);
    formularios.cancelar();
  });

  it('editar una promoción muestra «Planes a los que aplica»', async () => {
    await abrir(pantallas[2], { id: 7, descripcion: 'Navidad' });
    expect(campos().map((c) => c.etiqueta)).toContain('Planes a los que aplica');
    expect((formularios.solicitud()?.form.getRawValue() as Fila)['rel:membresia_promocion']).toEqual(['M01']);
    formularios.cancelar();
  });

  it('si no se puede leer el registro no abre el formulario', async () => {
    admin['tablaFila'].mockReturnValueOnce(of(null));
    await (pantallas[1] as unknown as { formulario(m: string, f: Fila): Promise<void> }).formulario('editar', { id: 'S1' });
    expect(formularios.solicitud()).toBeFalsy();
  });
});
