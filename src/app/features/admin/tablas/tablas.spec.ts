import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { Tablas } from './tablas';
import { MetaTabla, camposDesdeMeta, cuerpoDesdeValores, normalizarTablas, puedeEscribirTabla, textoCelda } from './tablas.logic';

const meta: MetaTabla = {
  idCampos: ['id'],
  modo: 'crud',
  columnas: [
    { nombre: 'id', tipo: 'String', requerido: true, esId: true, longitudMaxima: 10, patron: { regex: '^\\d{10}$', mensaje: 'Escribe 10 dígitos.' } },
    { nombre: 'nombre', tipo: 'String', requerido: true, longitudMaxima: 60 },
    { nombre: 'estado', tipo: 'String', requerido: true, opciones: ['A', 'I'] },
    { nombre: 'categoriaId', tipo: 'String', referencia: 'categoria' },
    { nombre: 'cupo', tipo: 'Int' },
    { nombre: 'nota', tipo: 'String', longitudMaxima: 300 },
  ],
};

describe('formulario dinámico de Tablas', () => {
  const fk = { categoria: [{ valor: 'C1', texto: 'Bebidas' }] };

  it('las opciones de la meta generan un select (estado, no texto) con etiquetas legibles', () => {
    const campos = camposDesdeMeta(meta, {}, 'crear', fk);
    const estado = campos.find((c) => c.nombre === 'estado');
    expect(estado?.tipo).toBe('select');
    expect(estado?.opciones).toEqual([{ valor: 'A', texto: 'Activo' }, { valor: 'I', texto: 'Inactivo' }]);
    expect(estado?.requerido).toBe(true);
  });

  it('las referencias a otras tablas son select con el nombre, y el patrón de la meta se aplica', () => {
    const campos = camposDesdeMeta(meta, {}, 'crear', fk);
    const cat = campos.find((c) => c.nombre === 'categoriaId');
    expect(cat?.tipo).toBe('select');
    expect(cat?.opciones?.[0].texto).toBe('Bebidas');
    const id = campos.find((c) => c.nombre === 'id');
    expect(id?.patron).toBe('^\\d{10}$');
    expect(id?.mensajePatron).toBe('Escribe 10 dígitos.');
    expect(campos.find((c) => c.nombre === 'cupo')?.tipo).toBe('number');
    expect(campos.find((c) => c.nombre === 'nota')?.tipo).toBe('textarea');
  });

  it('al editar el código queda de solo lectura y no viaja en el cuerpo; vacío y opcional va como null', () => {
    const campos = camposDesdeMeta(meta, { id: '1234567890', nombre: 'A' }, 'editar', fk);
    expect(campos.find((c) => c.nombre === 'id')?.soloLectura).toBe(true);
    const cuerpo = cuerpoDesdeValores(meta, { id: '1234567890', nombre: 'Ana', estado: 'A', categoriaId: '', cupo: undefined, nota: '' }, 'editar');
    expect(cuerpo).toEqual({ nombre: 'Ana', estado: 'A', categoriaId: null, cupo: null, nota: null });
  });

  it('al crear se omiten los vacíos opcionales y los números van como número', () => {
    const cuerpo = cuerpoDesdeValores(meta, { id: '1234567890', nombre: 'Ana', estado: 'A', categoriaId: '', cupo: 5, nota: '' }, 'crear');
    expect(cuerpo).toEqual({ id: '1234567890', nombre: 'Ana', estado: 'A', cupo: 5 });
  });

  it('solo el administrador escribe y solo en tablas CRUD', () => {
    expect(puedeEscribirTabla(true, meta)).toBe(true);
    expect(puedeEscribirTabla(false, meta)).toBe(false);
    expect(puedeEscribirTabla(true, { ...meta, modo: 'lectura' })).toBe(false);
    expect(puedeEscribirTabla(true, meta, true)).toBe(false);
  });

  it('las celdas muestran el nombre de la referencia y la etiqueta del valor, no el código', () => {
    expect(textoCelda(meta.columnas![3], 'C1', fk)).toBe('Bebidas');
    expect(textoCelda(meta.columnas![2], 'A', fk)).toBe('Activo');
    expect(textoCelda(meta.columnas![4], null, fk)).toBe('—');
  });

  it('normaliza la lista de tablas con texto u objetos', () => {
    expect(normalizarTablas(['clase', { tabla: 'venta', grupo: 'Caja', modo: 'lectura' }])).toEqual([
      { tabla: 'clase', grupo: 'Otros', lectura: false },
      { tabla: 'venta', grupo: 'Caja', lectura: true },
    ]);
  });
});

describe('pantalla Tablas', () => {
  it('?tabla= abre la tabla indicada', async () => {
    const admin = {
      tablas: jest.fn(() => of([{ tabla: 'cliente', grupo: 'Recepción' }, { tabla: 'clase', grupo: 'Gimnasio' }])),
      tablaMeta: jest.fn(() => of(meta)),
      tablaOpciones: jest.fn(() => of([])),
      tablaFilas: jest.fn(() => of({ data: [], pagination: { page: 1, total: 0, totalPages: 1 } })),
    };
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AdminApi, useValue: admin },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({ tabla: 'clase' })), snapshot: { data: {} } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Tablas);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
    expect(admin.tablaMeta).toHaveBeenCalledWith('clase');
    expect(admin.tablaFilas).toHaveBeenCalledWith('clase', { page: 1, limit: 20 });
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Clase');
  });
});
