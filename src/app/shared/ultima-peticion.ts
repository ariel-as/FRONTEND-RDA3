/**
 * Solo vale la respuesta de la última petición. En un listado con filtros automáticos,
 * una respuesta vieja (sin filtro) que llega tarde no debe pisar a la filtrada.
 */
export class UltimaPeticion {
  private actual = 0;

  /** Marca una petición nueva y devuelve una función que dice si sigue siendo la última. */
  nueva(): () => boolean {
    const id = ++this.actual;
    return () => id === this.actual;
  }
}
