import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

/** Archivos .ts de componentes bajo src/app (sin specs). */
function componentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return componentes(ruta);
    return n.endsWith('.ts') && !n.endsWith('.spec.ts') ? [ruta] : [];
  });
}

describe('formularios', () => {
  // Sin FormsModule, `(ngSubmit)` solo existe con [formGroup]: en un <form> suelto el navegador
  // hace el envío nativo y recarga la página (p. ej. «Consultar» en Entradas).
  it('ningún <form> sin [formGroup] usa (ngSubmit)', () => {
    const malos = componentes(join(__dirname, '..'))
      .filter((f) => !/FormsModule\b(?!\w)/.test(readFileSync(f, 'utf8').replace(/ReactiveFormsModule/g, '')))
      .flatMap((f) => (readFileSync(f, 'utf8').match(/<form\b[^>]*>/g) ?? []).filter((t) => t.includes('(ngSubmit)') && !t.includes('[formGroup]')).map((t) => `${f}: ${t}`));
    expect(malos).toEqual([]);
  });
});
