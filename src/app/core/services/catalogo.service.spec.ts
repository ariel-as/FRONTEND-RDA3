import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { proveedoresHttp } from '../testing/ayudas';
import { CatalogoService } from './catalogo.service';
import { IndexedDbService } from './indexeddb.service';

describe('CatalogoService', () => {
  const db = { guardar: jest.fn().mockResolvedValue(undefined), leer: jest.fn() };
  let catalogo: CatalogoService;
  let http: HttpTestingController;

  beforeEach(() => {
    db.guardar.mockClear();
    db.leer.mockReset();
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [...proveedoresHttp(), { provide: IndexedDbService, useValue: db }] });
    catalogo = TestBed.inject(CatalogoService);
    http = TestBed.inject(HttpTestingController);
  });

  it('con la API disponible presenta los productos y guarda la copia', async () => {
    const promesa = catalogo.productos();
    http.expectOne(`${environment.apiUrl}/productos?limit=100`).flush({ data: [{ id: 'PF0001', precio: 10, precioConIva: 11.5, stockVendible: 4 }] });
    const r = await promesa;
    expect(r.origen).toBe('api');
    expect(r.datos[0]).toMatchObject({ id: 'PF0001', precio: 11.5, stock: 4, disponible: true, imagen: 'img/productos/whey-protein.jpg' });
    expect(db.guardar).toHaveBeenCalledWith('productos', r.datos);
  });

  it('sin conexión usa la caché de IndexedDB cuando existe', async () => {
    db.leer.mockResolvedValue([{ id: 'PF0001', nombre: 'Whey' }]);
    const promesa = catalogo.productos();
    http.expectOne(`${environment.apiUrl}/productos?limit=100`).error(new ProgressEvent('error'), { status: 0 });
    const r = await promesa;
    expect(r.origen).toBe('indexeddb');
    expect(r.datos).toHaveLength(1);
    expect(r.mensaje).toMatch(/Sin conexión/);
  });

  it('sin conexión y sin caché devuelve error y lista vacía', async () => {
    db.leer.mockResolvedValue([]);
    const promesa = catalogo.planes();
    http.expectOne(`${environment.apiUrl}/membresias`).error(new ProgressEvent('error'), { status: 0 });
    const r = await promesa;
    expect(r.origen).toBe('error');
    expect(r.datos).toEqual([]);
  });

  it('un error 4xx no usa la caché', async () => {
    const promesa = catalogo.clases();
    http.expectOne(`${environment.apiUrl}/clases`).flush({ mensaje: 'No' }, { status: 404, statusText: 'Not Found' });
    const r = await promesa;
    expect(r.origen).toBe('error');
    expect(db.leer).not.toHaveBeenCalled();
  });
});
