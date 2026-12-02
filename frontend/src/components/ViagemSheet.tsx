import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mensagemDeErro } from '../api/client';
import { chaves } from '../api/chaves';
import { useInvalidarViagem } from '../api/consultas';
import { viagemApi } from '../api/endpoints';
import type { StatusViagem, Viagem } from '../api/types';
import { plural, tripDays } from '../utils/format';
import { STATUS_VIAGEM } from '../utils/labels';
import { AlertaErro, Field, LoadingButton, Segmented, Sheet } from './ui';

/** Edição dos dados gerais e do status. Criar uma viagem é pelo assistente (/viagens/nova). */
export function ViagemSheet({
  open,
  onClose,
  viagem,
}: {
  open: boolean;
  onClose: () => void;
  viagem: Viagem;
}) {
  const queryClient = useQueryClient();
  const invalidarViagem = useInvalidarViagem();
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [status, setStatus] = useState<StatusViagem>('planejando');
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErro(null);
    setNome(viagem.nome);
    setDescricao(viagem.descricao ?? '');
    setInicio(viagem.data_inicio);
    setFim(viagem.data_fim);
    setStatus(viagem.status);
  }, [open, viagem]);

  const salvar = useMutation({
    mutationFn: () =>
      viagemApi.atualizar(viagem.id, {
        nome: nome.trim(),
        descricao: descricao.trim(),
        data_inicio: inicio,
        data_fim: fim,
        status,
      }),
    onSuccess: (salva) => {
      queryClient.setQueryData(chaves.viagem(salva.id), salva);
      invalidarViagem(salva.id);
      onClose();
    },
    onError: (e) => setErro(mensagemDeErro(e)),
  });

  const enviar = (event: FormEvent) => {
    event.preventDefault();
    setErro(null);
    if (!nome.trim()) return setErro('Dê um nome para a viagem.');
    if (!inicio || !fim) return setErro('Informe as datas de ida e volta.');
    if (fim < inicio) return setErro('A volta não pode ser antes da ida.');
    salvar.mutate();
  };

  const dias = inicio && fim && fim >= inicio ? tripDays(inicio, fim) : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Editar viagem"
      footer={
        <>
          <button type="button" className="btn btn-gray" onClick={onClose}>
            Cancelar
          </button>
          <LoadingButton type="submit" form="viagem-form" className="btn btn-primary" loading={salvar.isPending}>
            Salvar
          </LoadingButton>
        </>
      }
    >
      <form id="viagem-form" className="stack gap-5" onSubmit={enviar} noValidate>
        <AlertaErro mensagem={erro} />
        <Field label="Nome da viagem">
          {(p) => (
            <input
              {...p}
              className="input"
              maxLength={255}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoFocus
              required
            />
          )}
        </Field>
        <div className="form-grid">
          <Field label="Ida">
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                value={inicio}
                onChange={(e) => {
                  setInicio(e.target.value);
                  if (fim && e.target.value > fim) setFim(e.target.value);
                }}
                required
              />
            )}
          </Field>
          <Field label="Volta" hint={dias ? plural(dias, 'dia') : undefined}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                value={fim}
                min={inicio}
                onChange={(e) => setFim(e.target.value)}
                required
              />
            )}
          </Field>
        </div>
        <div className="field">
          <span className="field-label">Status</span>
          <Segmented<StatusViagem>
            label="Status da viagem"
            value={status}
            onChange={setStatus}
            options={(Object.keys(STATUS_VIAGEM) as StatusViagem[]).map((s) => ({
              value: s,
              label: STATUS_VIAGEM[s].label,
            }))}
          />
        </div>
        <Field label="Descrição" hint="Opcional. Envie vazio para remover.">
          {(p) => (
            <textarea {...p} className="textarea" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          )}
        </Field>
      </form>
    </Sheet>
  );
}
