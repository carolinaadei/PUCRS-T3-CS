/**
 * Chaves do cache do TanStack Query, num lugar só.
 *
 * Tudo o que pertence a uma viagem fica sob ['viagem', id, …]: invalidar
 * chaves.viagem(id) atualiza de uma vez a viagem, o roteiro, as atividades, o
 * mapa, o orçamento e as pessoas — sem esquecer nenhum pedaço.
 */
export const chaves = {
  viagens: () => ['viagens'] as const,
  viagensLista: () => ['viagens', 'lista'] as const,
  viagensEditaveis: () => ['viagens', 'editaveis'] as const,

  viagem: (id: number) => ['viagem', id] as const,
  roteiro: (id: number) => ['viagem', id, 'roteiro'] as const,
  atividades: (id: number, paradaId?: number) =>
    paradaId === undefined
      ? (['viagem', id, 'atividades'] as const)
      : (['viagem', id, 'atividades', paradaId] as const),
  orcamento: (id: number) => ['viagem', id, 'orcamento'] as const,
  membros: (id: number) => ['viagem', id, 'membros'] as const,
  convites: (id: number) => ['viagem', id, 'convites'] as const,
  mapa: (id: number) => ['viagem', id, 'mapa'] as const,

  paisesVisitados: () => ['usuario', 'paises-visitados'] as const,

  notificacoes: () => ['notificacoes'] as const,
  notificacoesContagem: () => ['notificacoes', 'contagem'] as const,
  notificacoesLista: () => ['notificacoes', 'lista'] as const,

  catalogo: () => ['catalogo'] as const,
  destinoCatalogo: (id: number) => ['catalogo', 'destino', id] as const,
  destinosCatalogo: (filtros: object) => ['catalogo', 'destinos', filtros] as const,
  atividadeCatalogo: (id: number) => ['catalogo', 'atividade', id] as const,
  atividadesCatalogo: (filtros: object) => ['catalogo', 'atividades', filtros] as const,
};
