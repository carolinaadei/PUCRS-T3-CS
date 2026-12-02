import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CalendarCheck, CircleCheck, Link2, NotebookPen, Pencil, Trash } from 'lucide-react';
import { useExcluirViagem, useInvalidarViagem } from '../api/consultas';
import { viagemApi } from '../api/endpoints';
import type { PerfilViagem, StatusViagem, Viagem } from '../api/types';
import { useToast } from '../state/toast';
import { ConfirmSheet } from './ConfirmSheet';
import { MenuAcoes, type AcaoMenu } from './MenuAcoes';
import { ViagemSheet } from './ViagemSheet';

const PROXIMOS_STATUS: Record<StatusViagem, { status: StatusViagem; rotulo: string }[]> = {
  planejando: [{ status: 'confirmada', rotulo: 'Marcar como confirmada' }],
  confirmada: [
    { status: 'concluida', rotulo: 'Marcar como concluída' },
    { status: 'planejando', rotulo: 'Voltar para planejamento' },
  ],
  concluida: [{ status: 'confirmada', rotulo: 'Reabrir como confirmada' }],
};

const ICONE_STATUS: Record<StatusViagem, JSX.Element> = {
  planejando: <NotebookPen aria-hidden />,
  confirmada: <CalendarCheck aria-hidden />,
  concluida: <CircleCheck aria-hidden />,
};

/**
 * Ações sobre uma viagem conforme o papel de quem vê (matriz do backend):
 * editar e mudar status para criador e editores; excluir só para o criador;
 * copiar o link para todos. Cuida dos próprios diálogos.
 */
export function AcoesViagem({
  viagem,
  perfil,
  classeBotao,
  onExcluida,
}: {
  viagem: Viagem;
  perfil: PerfilViagem;
  classeBotao?: string;
  onExcluida?: () => void;
}) {
  const toast = useToast();
  const invalidarViagem = useInvalidarViagem();
  const [editando, setEditando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const podeEditar = perfil === 'criador' || perfil === 'editor';

  const mudarStatus = useMutation({
    mutationFn: (status: StatusViagem) => viagemApi.atualizar(viagem.id, { status }),
    onSuccess: () => {
      invalidarViagem(viagem.id);
      toast.sucesso('Status atualizado.');
    },
    onError: toast.erro,
  });

  const excluir = useExcluirViagem({
    onSuccess: () => {
      setExcluindo(false);
      toast.sucesso(`“${viagem.nome}” foi excluída.`);
      onExcluida?.();
    },
    onError: toast.erro,
  });

  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/viagens/${viagem.id}`);
      toast.sucesso('Link copiado. Só quem participa da viagem consegue abrir.');
    } catch {
      toast.erro('Não foi possível copiar o link.');
    }
  };

  const acoes: AcaoMenu[] = [];
  if (podeEditar) {
    acoes.push({ rotulo: 'Editar viagem', icone: <Pencil aria-hidden />, onSelecionar: () => setEditando(true) });
    for (const opcao of PROXIMOS_STATUS[viagem.status]) {
      acoes.push({
        rotulo: opcao.rotulo,
        icone: ICONE_STATUS[opcao.status],
        onSelecionar: () => mudarStatus.mutate(opcao.status),
      });
    }
  }
  acoes.push({ rotulo: 'Copiar link', icone: <Link2 aria-hidden />, onSelecionar: copiarLink, separar: podeEditar });
  if (perfil === 'criador') {
    acoes.push({
      rotulo: 'Excluir viagem',
      icone: <Trash aria-hidden />,
      onSelecionar: () => setExcluindo(true),
      perigo: true,
      separar: true,
    });
  }

  return (
    <>
      <MenuAcoes acoes={acoes} rotulo={`Ações da viagem ${viagem.nome}`} classeBotao={classeBotao} />
      {podeEditar && <ViagemSheet open={editando} onClose={() => setEditando(false)} viagem={viagem} />}
      <ConfirmSheet
        open={excluindo}
        onClose={() => setExcluindo(false)}
        titulo="Excluir esta viagem?"
        confirmar="Excluir viagem"
        carregando={excluir.isPending}
        onConfirmar={() => excluir.mutate(viagem.id)}
      >
        “{viagem.nome}” será apagada para todos, com roteiro, atividades, orçamento e participantes.
        Essa ação não pode ser desfeita.
      </ConfirmSheet>
    </>
  );
}
