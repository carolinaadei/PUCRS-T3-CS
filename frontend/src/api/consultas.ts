/**
 * Hooks de dados por recurso. As telas pedem “o roteiro da viagem 3” sem saber
 * de URL, chave de cache ou o que invalidar depois de uma mudança.
 */
import { useCallback } from 'react';
import { useMutation, useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '../state/auth';
import { chaves } from './chaves';
import { atividadesApi, catalogoApi, membrosApi, orcamentoApi, roteiroApi, usuarioApi, viagemApi } from './endpoints';
import type { AtividadeCatalogo, FiltrosAtividades, FiltrosDestinos, Pagina, PerfilViagem, Viagem } from './types';

/* ───────────── Viagem ───────────── */

export function useViagem(id: number) {
  return useQuery({
    queryKey: chaves.viagem(id),
    queryFn: () => viagemApi.consultar(id),
    enabled: Number.isFinite(id),
  });
}

export function useRoteiro(viagemId: number, opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: chaves.roteiro(viagemId),
    queryFn: () => roteiroApi.listar(viagemId),
    staleTime: 60_000,
    enabled: opcoes.enabled ?? true,
  });
}

export function useAtividadesDaParada(viagemId: number, paradaId: number) {
  return useQuery({
    queryKey: chaves.atividades(viagemId, paradaId),
    queryFn: () => atividadesApi.listar(viagemId, paradaId),
  });
}

export function useOrcamento(viagemId: number) {
  return useQuery({ queryKey: chaves.orcamento(viagemId), queryFn: () => orcamentoApi.consultar(viagemId) });
}

export function useMapa(viagemId: number) {
  return useQuery({ queryKey: chaves.mapa(viagemId), queryFn: () => viagemApi.mapa(viagemId) });
}

export function useMembros(viagemId: number, opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: chaves.membros(viagemId),
    queryFn: () => membrosApi.listar(viagemId),
    enabled: opcoes.enabled ?? true,
  });
}

export function useConvites(viagemId: number, opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: chaves.convites(viagemId),
    queryFn: () => membrosApi.convites(viagemId),
    enabled: opcoes.enabled ?? true,
  });
}

/** Depois de qualquer mudança numa viagem: tudo dela e as listas que a resumem. */
export function useInvalidarViagem() {
  const queryClient = useQueryClient();
  return useCallback(
    (viagemId: number) => {
      void queryClient.invalidateQueries({ queryKey: chaves.viagem(viagemId) });
      void queryClient.invalidateQueries({ queryKey: chaves.viagens() });
      void queryClient.invalidateQueries({ queryKey: chaves.paisesVisitados() });
    },
    [queryClient],
  );
}

/** Exclui a viagem (só o criador) e limpa o que o cache sabia dela. */
export function useExcluirViagem(opcoes: { onSuccess?: () => void; onError?: (e: unknown) => void } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (viagemId: number) => viagemApi.excluir(viagemId),
    onSuccess: (_, viagemId) => {
      queryClient.removeQueries({ queryKey: chaves.viagem(viagemId) });
      void queryClient.invalidateQueries({ queryKey: chaves.viagens() });
      void queryClient.invalidateQueries({ queryKey: chaves.paisesVisitados() });
      opcoes.onSuccess?.();
    },
    onError: opcoes.onError,
  });
}

/**
 * Papel do usuário na viagem e o que ele pode fazer, seguindo a matriz do backend
 * (app/domain/permissoes.py): criador faz tudo; editor edita; visualizador só vê.
 */
export function usePapelNaViagem(viagem: Viagem | undefined) {
  const { usuario } = useAuth();
  const ehCriador = Boolean(viagem && usuario && viagem.criador_id === usuario.id);
  const membros = useMembros(viagem?.id ?? NaN, { enabled: Boolean(viagem) });
  const perfil: PerfilViagem = ehCriador
    ? 'criador'
    : (membros.data?.find((m) => m.usuario_id === usuario?.id)?.papel ?? 'visualizador');
  return {
    perfil,
    ehCriador,
    podeEditar: perfil === 'criador' || perfil === 'editor',
    membros,
  };
}

/* ───────────── Usuário ───────────── */

export function usePaisesVisitados() {
  return useQuery({ queryKey: chaves.paisesVisitados(), queryFn: usuarioApi.paisesVisitados });
}

/* ───────────── Catálogo ───────────── */

export function useDestinoCatalogo(id: number) {
  return useQuery({
    queryKey: chaves.destinoCatalogo(id),
    queryFn: () => catalogoApi.destino(id),
    enabled: Number.isFinite(id),
  });
}

export function useDestinosCatalogo(filtros: FiltrosDestinos, opcoes: { staleTime?: number } = {}) {
  return useQuery({
    queryKey: chaves.destinosCatalogo(filtros),
    queryFn: () => catalogoApi.destinos(filtros),
    staleTime: opcoes.staleTime,
  });
}

export function useAtividadesCatalogo(
  filtros: FiltrosAtividades,
  opcoes: { enabled?: boolean; staleTime?: number } = {},
) {
  return useQuery({
    queryKey: chaves.atividadesCatalogo(filtros),
    queryFn: () => catalogoApi.atividades(filtros),
    enabled: opcoes.enabled ?? true,
    staleTime: opcoes.staleTime,
  });
}

/** Função estável: o React Query só recombina quando alguma consulta muda. */
const juntarListas = (resultados: UseQueryResult<Pagina<AtividadeCatalogo>>[]) => ({
  listas: resultados.map((r) => r.data?.itens ?? []),
  carregando: resultados.some((r) => r.isLoading),
});

/**
 * Atividades do catálogo de vários destinos, na ordem dos IDs. Uma consulta por
 * destino, com a mesma chave de `useAtividadesCatalogo`, para dividir o cache.
 */
export function useAtividadesDosDestinos(destinosIds: number[], opcoes: { enabled?: boolean } = {}) {
  return useQueries({
    queries: destinosIds.map((id) => {
      const filtros: FiltrosAtividades = { destino_catalogo_id: id, tamanho_pagina: 100 };
      return {
        queryKey: chaves.atividadesCatalogo(filtros),
        queryFn: () => catalogoApi.atividades(filtros),
        enabled: opcoes.enabled ?? true,
      };
    }),
    combine: juntarListas,
  });
}

export function useAtividadeCatalogo(id: number | null) {
  return useQuery({
    queryKey: chaves.atividadeCatalogo(id ?? 0),
    queryFn: () => catalogoApi.atividade(id!),
    enabled: id !== null,
  });
}
