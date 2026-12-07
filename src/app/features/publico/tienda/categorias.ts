/** Ícono de Bootstrap Icons según el nombre de la categoría de la tienda. */
const ICONOS: [RegExp, string][] = [
  [/suplement|prote|creatin/i, 'capsule'],
  [/bebid|hidrat|agua/i, 'cup-straw'],
  [/aliment|barra|snack|comida/i, 'basket'],
  [/ropa|prenda|camiset|short/i, 'person-standing'],
  [/accesori|equip|implement/i, 'bandaid'],
];

export function iconoCategoria(nombre: string): string {
  return ICONOS.find(([r]) => r.test(nombre))?.[1] ?? 'bag';
}

/** Id de ancla estable para una categoría ("Ropa deportiva" → "cat-ropa-deportiva"). */
export function anclaCategoria(nombre: string): string {
  const base = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `cat-${base || 'productos'}`;
}

/** Texto de stock bajo ("Quedan 3") o vacío si hay suficiente. */
export function textoStockBajo(stock: number, umbral = 5): string {
  return stock > 0 && stock <= umbral ? `Quedan ${stock}` : '';
}

/** Plan recomendado («Más elegido»): el que el servidor marque; si no, el del medio por precio. */
export function planRecomendado(planes: { id?: unknown; precio?: unknown; recomendado?: unknown; destacado?: unknown }[]): string | null {
  const marcado = planes.find((p) => p.recomendado === true || p.destacado === true);
  if (marcado) return String(marcado.id);
  if (planes.length < 3) return null;
  const orden = [...planes].sort((a, b) => Number(a.precio ?? 0) - Number(b.precio ?? 0));
  return String(orden[Math.floor((orden.length - 1) / 2)].id);
}
