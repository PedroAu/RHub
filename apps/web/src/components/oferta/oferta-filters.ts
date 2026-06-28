import type { Oferta } from '@rhub/catalogo';

export function filtrarOfertas(
  ofertas: Oferta[],
  {
    busca,
    filtroTipo,
    mostrarInativas,
  }: {
    busca: string;
    filtroTipo: string;
    mostrarInativas: boolean;
  }
) {
  const buscaNormalizada = busca.trim().toLowerCase();

  return ofertas.filter(
    (oferta) =>
      (mostrarInativas || oferta.ativo) &&
      (filtroTipo === '' || oferta.tipo === filtroTipo) &&
      (buscaNormalizada === '' || oferta.nome.toLowerCase().includes(buscaNormalizada))
  );
}
