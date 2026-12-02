import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Mail,
  Minus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { mensagemDeErro } from '../api/client';
import { useAtividadesDosDestinos, useDestinoCatalogo, useDestinosCatalogo, useInvalidarViagem } from '../api/consultas';
import { atividadesApi, membrosApi, roteiroApi, viagemApi } from '../api/endpoints';
import { itemDaAtividade } from '../api/tripadvisor';
import type { AtividadeCatalogo, DestinoCatalogo } from '../api/types';
import { ICONE_CATEGORIA, ICONE_TIPO_VIAGEM } from '../components/icons';
import { CreditoTripadvisor, NotaDaAtividade, tripadvisorIndisponivel, useNotasTripadvisor } from '../components/NotaTripadvisor';
import { AlertaErro, Field, Glass, LoadingButton, Photo, Spinner } from '../components/ui';
import { useToast } from '../state/toast';
import { fotoDoDestino, fotoGrandeDoDestino } from '../utils/featured';
import { addDays, countryName, formatRange, formatWeekday, plural, toISODate, today, tripDays } from '../utils/format';
import { useDebounced, useDocumentTitle } from '../utils/hooks';
import {
  CATEGORIA_ATIVIDADE,
  CATEGORIA_DESTINO,
  salvarTipoViagem,
  TIPO_VIAGEM,
  TIPOS_DE_VIAGEM_NOVA,
  type TipoViagem,
} from '../utils/labels';
import { erroEmail } from '../utils/validacao';

type Passo = 'destino' | 'quando' | 'quem' | 'atividades' | 'revisao';

const PASSOS: { id: Passo; titulo: string }[] = [
  { id: 'destino', titulo: 'Destinos' },
  { id: 'quando', titulo: 'Quando' },
  { id: 'quem', titulo: 'Com quem' },
  { id: 'atividades', titulo: 'O que fazer' },
  { id: 'revisao', titulo: 'Revisão' },
];

const DURACOES = [
  { rotulo: 'Fim de semana', dias: 3 },
  { rotulo: '1 semana', dias: 7 },
  { rotulo: '2 semanas', dias: 14 },
];

/** Acima disso o assistente fica longo demais; a página da viagem aceita mais paradas. */
const MAX_DESTINOS = 10;

/* ───────────── Regras do roteiro (funções puras) ───────────── */

const juntarNomes = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' });

function nomeSugerido(destinos: DestinoCatalogo[]): string {
  if (!destinos.length) return 'Minha próxima viagem';
  if (destinos.length <= 3) return `Viagem para ${juntarNomes.format(destinos.map((d) => d.nome))}`;
  return `Viagem para ${destinos[0].nome} e mais ${destinos.length - 1} destinos`;
}

const somar = (valores: number[]) => valores.reduce((total, n) => total + n, 0);

/** Reparte as noites entre as paradas; as primeiras ficam com a sobra. */
function dividirNoites(total: number, paradas: number): number[] {
  if (!paradas) return [];
  const base = Math.floor(total / paradas);
  return Array.from({ length: paradas }, (_, i) => base + (i < total % paradas ? 1 : 0));
}

interface ParadaPlanejada {
  destino: DestinoCatalogo;
  noites: number;
  chegada: string;
  saida: string;
  /** Dias em que cabem atividades nesta parada. */
  dias: number;
}

/**
 * Paradas em sequência: cada uma começa no dia em que a anterior termina, como
 * num dia de deslocamento. A última inclui o dia da volta.
 */
function montarParadas(destinos: DestinoCatalogo[], inicio: string, noites: number[]): ParadaPlanejada[] {
  let chegada = inicio;
  return destinos.map((destino, i) => {
    const saida = addDays(chegada, noites[i]);
    const ultima = i === destinos.length - 1;
    const parada = { destino, noites: noites[i], chegada, saida, dias: Math.max(noites[i] + (ultima ? 1 : 0), 1) };
    chegada = saida;
    return parada;
  });
}

/** Distribui as atividades escolhidas pelos dias da parada, em ordem. */
function distribuirPorDias(ids: number[], inicio: string, dias: number): Map<number, string> {
  const datas = new Map<number, string>();
  ids.forEach((id, i) => datas.set(id, addDays(inicio, Math.floor((i * dias) / Math.max(ids.length, 1)))));
  return datas;
}

function mover<T>(lista: T[], de: number, para: number): T[] {
  const copia = [...lista];
  const [item] = copia.splice(de, 1);
  copia.splice(para, 0, item);
  return copia;
}

/* ───────────── Passo 1: destinos ───────────── */

function PassoDestino({
  destinos,
  onAlternar,
}: {
  destinos: DestinoCatalogo[];
  onAlternar: (d: DestinoCatalogo) => void;
}) {
  const [busca, setBusca] = useState('');
  const termo = useDebounced(busca.trim(), 250);
  const catalogo = useDestinosCatalogo({ nome: termo || undefined, tamanho_pagina: 24 });
  const itens = catalogo.data?.itens ?? [];
  const cheio = destinos.length >= MAX_DESTINOS;

  return (
    <div className="stack gap-4">
      <div className="input-icon">
        <Search aria-hidden />
        <input
          className="input"
          placeholder="Buscar cidade ou região"
          aria-label="Buscar destino"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          autoFocus
        />
      </div>

      {destinos.length > 0 && (
        <ol className="row wrap gap-2 wizard-escolhidos" aria-label="Destinos escolhidos, na ordem da viagem">
          {destinos.map((d, i) => (
            <li key={d.id} className="chip chip-blue">
              <span className="wizard-chip-num" aria-hidden>
                {i + 1}
              </span>
              {d.nome}
              <button
                type="button"
                className="wizard-remover"
                aria-label={`Tirar ${d.nome} do roteiro`}
                onClick={() => onAlternar(d)}
              >
                <X aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      )}

      {catalogo.isLoading && <Spinner />}
      {!catalogo.isLoading && itens.length === 0 && (
        <p className="subhead secondary">Nenhum destino com “{termo}” no catálogo ainda.</p>
      )}
      <div className="wizard-destinos" role="group" aria-label="Destinos do catálogo">
        {itens.map((d) => {
          const posicao = destinos.findIndex((x) => x.id === d.id);
          const ativo = posicao >= 0;
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={ativo}
              disabled={!ativo && cheio}
              className={`wizard-destino ${ativo ? 'is-selected' : ''}`}
              onClick={() => onAlternar(d)}
            >
              <Photo src={fotoDoDestino(d.nome, d.foto_url)} alt="" className="wizard-destino-foto" />
              <span className="wizard-destino-info">
                <strong className="subhead truncate">{d.nome}</strong>
                <span className="caption truncate">
                  {countryName(d.pais_codigo)} · {CATEGORIA_DESTINO[d.categoria]}
                </span>
              </span>
              {ativo && (
                <span className="wizard-ordem">
                  <span className="sr-only">parada </span>
                  {posicao + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {cheio && (
        <p className="footnote secondary">
          Até {MAX_DESTINOS} destinos por aqui. Dá para adicionar mais paradas na página da viagem.
        </p>
      )}
    </div>
  );
}

/* ───────────── Passo 2: quando ───────────── */

function NoitesPorParada({
  paradas,
  onNoites,
  onMover,
}: {
  paradas: ParadaPlanejada[];
  onNoites: (indice: number, delta: number) => void;
  onMover: (de: number, para: number) => void;
}) {
  return (
    <section className="stack gap-3" aria-labelledby="noites-titulo">
      <div className="row between wrap gap-2">
        <h2 id="noites-titulo" className="headline">
          Noites em cada destino
        </h2>
        <span className="footnote secondary">{plural(somar(paradas.map((p) => p.noites)), 'noite')} no total</span>
      </div>
      <ol className="wizard-paradas">
        {paradas.map((p, i) => (
          <li key={p.destino.id} className="wizard-parada">
            <span className="wizard-parada-num" aria-hidden>
              {i + 1}
            </span>
            <Photo src={fotoDoDestino(p.destino.nome, p.destino.foto_url)} alt="" className="wizard-parada-foto" />
            <span className="stack grow" style={{ minWidth: 0 }}>
              <strong className="subhead truncate">{p.destino.nome}</strong>
              <span className="footnote secondary truncate">{formatRange(p.chegada, p.saida)}</span>
            </span>
            <span className="wizard-parada-ordem">
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                aria-label={`Visitar ${p.destino.nome} antes`}
                disabled={i === 0}
                onClick={() => onMover(i, i - 1)}
              >
                <ArrowUp />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                aria-label={`Visitar ${p.destino.nome} depois`}
                disabled={i === paradas.length - 1}
                onClick={() => onMover(i, i + 1)}
              >
                <ArrowDown />
              </button>
            </span>
            <span className="wizard-stepper" role="group" aria-label={`Noites em ${p.destino.nome}`}>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                aria-label="Uma noite a menos"
                disabled={p.noites === 0}
                onClick={() => onNoites(i, -1)}
              >
                <Minus />
              </button>
              <span className="wizard-stepper-valor footnote tabular" aria-live="polite">
                {p.noites === 0 ? 'De passagem' : plural(p.noites, 'noite')}
              </span>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Uma noite a mais" onClick={() => onNoites(i, 1)}>
                <Plus />
              </button>
            </span>
          </li>
        ))}
      </ol>
      <p className="footnote tertiary">
        Mudar as noites ajusta a data de volta. Cada parada começa no dia em que a anterior termina.
      </p>
    </section>
  );
}

/* ───────────── Passo 3: com quem ───────────── */

function PassoQuem({
  tipo,
  onTipo,
  emails,
  onEmails,
}: {
  tipo: TipoViagem;
  onTipo: (t: TipoViagem) => void;
  emails: string[];
  onEmails: (e: string[]) => void;
}) {
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const adicionar = () => {
    const limpo = email.trim().toLowerCase();
    const problema = erroEmail(limpo) ?? (emails.includes(limpo) ? 'Este email já está na lista.' : null);
    setErro(problema);
    if (problema) return;
    onEmails([...emails, limpo]);
    setEmail('');
  };

  return (
    <div className="stack gap-5">
      <div className="tipo-grid tipo-grid-2" role="radiogroup" aria-label="Com quem">
        {TIPOS_DE_VIAGEM_NOVA.map((t) => {
          const Icone = ICONE_TIPO_VIAGEM[t];
          return (
            <label key={t} className={`tipo-option ${tipo === t ? 'is-selected' : ''}`}>
              <input
                type="radio"
                name="tipo"
                className="sr-only"
                checked={tipo === t}
                onChange={() => onTipo(t)}
              />
              <span className="tipo-icon">
                <Icone aria-hidden />
              </span>
              <strong className="subhead">{TIPO_VIAGEM[t].label}</strong>
              <span className="caption secondary">{TIPO_VIAGEM[t].descricao}</span>
            </label>
          );
        })}
      </div>

      {tipo === 'grupo' && (
        <div className="stack gap-3">
          <Field
            label="Convidar por email"
            hint="Opcional. Cada pessoa recebe um link e entra como visualizadora; você promove a editora depois."
            error={erro ?? undefined}
          >
            {(p) => (
              <div className="row gap-2">
                <div className="input-icon grow">
                  <Mail aria-hidden />
                  <input
                    {...p}
                    className="input"
                    type="email"
                    placeholder="email@exemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        adicionar();
                      }
                    }}
                  />
                </div>
                <button type="button" className="btn btn-secondary" onClick={adicionar} disabled={!email.trim()}>
                  Adicionar
                </button>
              </div>
            )}
          </Field>
          {emails.length > 0 && (
            <ul className="row wrap gap-2 wizard-emails" aria-label="Pessoas convidadas">
              {emails.map((e) => (
                <li key={e} className="chip chip-blue">
                  {e}
                  <button
                    type="button"
                    className="wizard-remover"
                    aria-label={`Remover ${e}`}
                    onClick={() => onEmails(emails.filter((x) => x !== e))}
                  >
                    <X aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────── Passo 4: atividades ───────────── */

function ListaAtividades({
  atividades,
  notas,
  escolhidas,
  onEscolhidas,
}: {
  atividades: AtividadeCatalogo[];
  notas: ReturnType<typeof useNotasTripadvisor>;
  escolhidas: number[];
  onEscolhidas: (ids: number[]) => void;
}) {
  const alternar = (id: number) =>
    onEscolhidas(escolhidas.includes(id) ? escolhidas.filter((x) => x !== id) : [...escolhidas, id]);

  return (
    <ul className="wizard-atividades">
      {atividades.map((a) => {
        const Icone = ICONE_CATEGORIA[a.categoria];
        const ativo = escolhidas.includes(a.id);
        return (
          <li key={a.id}>
            <label className={`wizard-atividade ${ativo ? 'is-selected' : ''}`}>
              <input type="checkbox" className="sr-only" checked={ativo} onChange={() => alternar(a.id)} />
              <Photo src={a.foto_url} alt="" className="wizard-atividade-foto" />
              <span className="stack grow" style={{ minWidth: 0 }}>
                <strong className="subhead truncate">{a.nome}</strong>
                <span className="footnote secondary row gap-1">
                  <Icone size={13} aria-hidden /> {CATEGORIA_ATIVIDADE[a.categoria]}
                </span>
                <span className="footnote">
                  <NotaDaAtividade consulta={notas} atividadeId={a.id} />
                </span>
              </span>
              <span className={`wizard-marca ${ativo ? 'is-on' : ''}`} aria-hidden>
                {ativo && <Check />}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function PassoAtividades({
  paradas,
  escolhidas,
  onEscolhidas,
}: {
  paradas: ParadaPlanejada[];
  escolhidas: Record<number, number[]>;
  onEscolhidas: (destinoId: number, ids: number[]) => void;
}) {
  const { listas, carregando } = useAtividadesDosDestinos(paradas.map((p) => p.destino.id));
  const todas = useMemo(() => listas.flat(), [listas]);
  const notas = useNotasTripadvisor(todas.map(itemDaAtividade));

  // Sugestões: as mais bem avaliadas no Tripadvisor primeiro; sem nota, na ordem do catálogo.
  const ordenadas = useMemo(() => {
    const nota = (a: AtividadeCatalogo) => notas.data?.[String(a.id)]?.nota ?? -1;
    return listas.map((lista) => [...lista].sort((a, b) => nota(b) - nota(a)));
  }, [listas, notas.data]);

  if (carregando) return <Spinner />;
  if (!todas.length) {
    return (
      <p className="subhead secondary">
        {paradas.length > 1 ? 'Estes destinos ainda não têm' : 'Este destino ainda não tem'} atividades no catálogo.
        Siga em frente.
      </p>
    );
  }

  const varias = paradas.length > 1;
  return (
    <div className="stack gap-5">
      <CreditoTripadvisor indisponivel={tripadvisorIndisponivel(notas.error)} />
      {paradas.map((p, i) => {
        const lista = ordenadas[i] ?? [];
        return (
          <section key={p.destino.id} className="stack gap-3" aria-label={p.destino.nome}>
            <div className="row between wrap gap-2">
              {varias ? (
                <h2 className="headline">
                  {p.destino.nome}{' '}
                  <span className="footnote secondary">
                    · {formatRange(p.chegada, p.saida)}
                  </span>
                </h2>
              ) : (
                <span />
              )}
              {lista.length > 0 && (
                <button
                  type="button"
                  className="btn btn-plain btn-sm"
                  onClick={() => onEscolhidas(p.destino.id, lista.slice(0, 3).map((a) => a.id))}
                >
                  <Sparkles aria-hidden /> Escolher as 3 primeiras
                </button>
              )}
            </div>
            {lista.length > 0 ? (
              <ListaAtividades
                atividades={lista}
                notas={notas}
                escolhidas={escolhidas[p.destino.id] ?? []}
                onEscolhidas={(ids) => onEscolhidas(p.destino.id, ids)}
              />
            ) : (
              <p className="footnote secondary">Ainda sem atividades no catálogo. Dá para adicionar depois.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* ───────────── Página ───────────── */

function Bloco({ titulo, largo, children }: { titulo: string; largo?: boolean; children: ReactNode }) {
  return (
    <div className={`wizard-resumo-bloco ${largo ? 'is-largo' : ''}`}>
      <span className="caption tertiary">{titulo}</span>
      <div className="subhead">{children}</div>
    </div>
  );
}

function CapaRoteiro({ destinos }: { destinos: DestinoCatalogo[] }) {
  const fotos = destinos.slice(0, 4);
  return (
    <div className="wizard-capa">
      {fotos.map((d) => (
        <Photo
          key={d.id}
          src={fotos.length === 1 ? fotoGrandeDoDestino(d.nome, d.foto_url) : fotoDoDestino(d.nome, d.foto_url)}
          alt=""
          className="wizard-capa-foto"
        />
      ))}
    </div>
  );
}

export default function NovaViagem() {
  useDocumentTitle('Nova viagem');
  const navigate = useNavigate();
  const toast = useToast();
  const invalidarViagem = useInvalidarViagem();
  const [params] = useSearchParams();
  const titulo = useRef<HTMLHeadingElement>(null);

  const [passo, setPasso] = useState<Passo>('destino');
  const [destinos, setDestinos] = useState<DestinoCatalogo[]>([]);
  const [inicio, setInicio] = useState(() => addDays(toISODate(today()), 30));
  const [fim, setFim] = useState(() => addDays(toISODate(today()), 36));
  const [noites, setNoites] = useState<number[]>([]);
  const [nome, setNome] = useState('');
  const [nomeEditado, setNomeEditado] = useState(false);
  const [tipo, setTipo] = useState<TipoViagem>('individual');
  const [emails, setEmails] = useState<string[]>([]);
  const [escolhidas, setEscolhidas] = useState<Record<number, number[]>>({});
  const [erro, setErro] = useState<string | null>(null);

  // /viagens/nova?destino=ID já começa com o destino escolhido (vindo da página do destino).
  const idInicial = params.get('destino') ? Number(params.get('destino')) : NaN;
  const destinoInicial = useDestinoCatalogo(idInicial);
  const aplicouInicial = useRef(false);
  useEffect(() => {
    if (destinoInicial.data && !aplicouInicial.current) {
      aplicouInicial.current = true;
      setDestinos([destinoInicial.data]);
    }
  }, [destinoInicial.data]);

  // Nome sugerido acompanha os destinos até a pessoa editar.
  useEffect(() => {
    if (!nomeEditado) setNome(nomeSugerido(destinos));
  }, [destinos, nomeEditado]);

  // Foco no título a cada passo, para leitores de tela acompanharem.
  useEffect(() => titulo.current?.focus(), [passo]);

  const dias = fim >= inicio ? tripDays(inicio, fim) : 0;
  const totalNoites = Math.max(dias - 1, 0);
  // As noites ajustadas valem enquanto batem com as datas e os destinos; senão, divisão igual.
  const noitesValidas =
    noites.length === destinos.length && somar(noites) === totalNoites
      ? noites
      : dividirNoites(totalNoites, destinos.length);
  const paradas = montarParadas(destinos, inicio, noitesValidas);
  const totalAtividades = paradas.reduce((n, p) => n + (escolhidas[p.destino.id]?.length ?? 0), 0);

  const passos = PASSOS.filter((p) => p.id !== 'atividades' || destinos.length > 0);
  const indice = passos.findIndex((p) => p.id === passo);

  const alternarDestino = (d: DestinoCatalogo) => {
    if (destinos.some((x) => x.id === d.id)) {
      setDestinos(destinos.filter((x) => x.id !== d.id));
      setEscolhidas((atual) => {
        const resto = { ...atual };
        delete resto[d.id];
        return resto;
      });
    } else if (destinos.length < MAX_DESTINOS) {
      setDestinos([...destinos, d]);
    }
  };

  const ajustarNoites = (i: number, delta: number) => {
    const novas = noitesValidas.map((n, j) => (j === i ? Math.max(n + delta, 0) : n));
    setNoites(novas);
    setFim(addDays(inicio, somar(novas)));
  };

  const moverParada = (de: number, para: number) => {
    setDestinos(mover(destinos, de, para));
    setNoites(mover(noitesValidas, de, para));
  };

  const validarPasso = (): string | null => {
    if (passo === 'quando') {
      if (!nome.trim()) return 'Dê um nome para a viagem.';
      if (!inicio || !fim) return 'Escolha as datas de ida e volta.';
      if (fim < inicio) return 'A volta não pode ser antes da ida.';
    }
    return null;
  };

  const avancar = () => {
    const problema = validarPasso();
    setErro(problema);
    if (!problema && indice < passos.length - 1) setPasso(passos[indice + 1].id);
  };
  const voltar = () => {
    setErro(null);
    if (indice > 0) setPasso(passos[indice - 1].id);
  };

  const criar = useMutation({
    mutationFn: async () => {
      const viagem = await viagemApi.criar({ nome: nome.trim(), data_inicio: inicio, data_fim: fim });
      salvarTipoViagem(viagem.id, tipo);
      const avisos: string[] = [];
      let atividades = 0;
      // Em sequência: a API acrescenta cada parada ao fim do roteiro.
      for (const planejada of paradas) {
        let paradaId: number;
        try {
          paradaId = (
            await roteiroApi.criar(viagem.id, {
              destino_catalogo_id: planejada.destino.id,
              data_chegada: planejada.chegada,
              data_saida: planejada.saida,
            })
          ).id;
        } catch {
          avisos.push(planejada.destino.nome);
          continue;
        }
        const ids = escolhidas[planejada.destino.id] ?? [];
        const datas = distribuirPorDias(ids, planejada.chegada, planejada.dias);
        for (const id of ids) {
          try {
            await atividadesApi.criar(viagem.id, paradaId, { catalogo_atividade_id: id, data: datas.get(id)! });
            atividades += 1;
          } catch {
            avisos.push('uma atividade');
          }
        }
      }
      let convidados = 0;
      if (tipo === 'grupo') {
        for (const email of emails) {
          try {
            await membrosApi.convidar(viagem.id, email);
            convidados += 1;
          } catch {
            avisos.push(`o convite para ${email}`);
          }
        }
      }
      return { viagem, atividades, convidados, avisos };
    },
    onSuccess: ({ viagem, atividades, convidados, avisos }) => {
      invalidarViagem(viagem.id);
      const partes = [
        paradas.length > 1 && plural(paradas.length, 'destino'),
        atividades > 0 && plural(atividades, 'atividade'),
        convidados > 0 && plural(convidados, 'convite enviado', 'convites enviados'),
      ].filter((p): p is string => Boolean(p));
      toast.sucesso(partes.length ? `Viagem criada com ${juntarNomes.format(partes)}.` : 'Viagem criada.');
      if (avisos.length) toast.erro(`Não foi possível adicionar ${avisos.join(', ')}. Tente pela página da viagem.`);
      navigate(`/viagens/${viagem.id}`, { replace: true });
    },
    onError: (e) => setErro(mensagemDeErro(e)),
  });

  const catalogoRevisao = useAtividadesDosDestinos(
    paradas.map((p) => p.destino.id),
    { enabled: passo === 'revisao' && totalAtividades > 0 },
  );
  const nomeDaAtividade = (indiceParada: number, id: number) =>
    catalogoRevisao.listas[indiceParada]?.find((a) => a.id === id)?.nome ?? '…';

  const varias = destinos.length > 1;

  return (
    <div className="page container wizard-page">
      <Link to="/viagens" className="back-link">
        <ArrowLeft aria-hidden /> Minhas viagens
      </Link>

      <div className="wizard">
        <ol className="wizard-passos" aria-label="Etapas">
          {passos.map((p, i) => (
            <li key={p.id} className={i === indice ? 'is-atual' : i < indice ? 'is-feito' : ''} aria-current={i === indice ? 'step' : undefined}>
              <span className="wizard-num">{i < indice ? <Check aria-hidden /> : i + 1}</span>
              <span className="wizard-rotulo">{p.titulo}</span>
            </li>
          ))}
        </ol>

        <Glass lg className="wizard-cartao">
          {destinos.length > 0 && passo !== 'destino' && <CapaRoteiro destinos={destinos} />}
          <div className="wizard-corpo stack gap-5">
            <header className="stack gap-2">
              <span className="eyebrow">
                Passo {indice + 1} de {passos.length}
              </span>
              <h1 className="title-2" ref={titulo} tabIndex={-1}>
                {passo === 'destino' && 'Para onde você vai?'}
                {passo === 'quando' && 'Quando?'}
                {passo === 'quem' && 'Com quem?'}
                {passo === 'atividades' && (varias ? 'O que fazer em cada lugar?' : `O que fazer em ${destinos[0]?.nome}?`)}
                {passo === 'revisao' && 'Tudo certo?'}
              </h1>
              <p className="secondary">
                {passo === 'destino' &&
                  'Escolha um ou mais destinos, na ordem em que vai visitá-los. Se ainda não decidiu, pule: dá para adicionar paradas depois.'}
                {passo === 'quando' &&
                  (varias
                    ? 'Escolha as datas e divida as noites entre os destinos. Tudo pode mudar depois.'
                    : 'As datas podem mudar depois. O nome também.')}
                {passo === 'quem' && 'Viagem só sua ou com amigos e família.'}
                {passo === 'atividades' &&
                  'Sugestões do catálogo, com as notas do Tripadvisor. Elas são distribuídas pelos dias em cada lugar.'}
                {passo === 'revisao' && 'Confira antes de criar. Tudo pode ser ajustado na página da viagem.'}
              </p>
            </header>

            <AlertaErro mensagem={erro} />

            {passo === 'destino' && <PassoDestino destinos={destinos} onAlternar={alternarDestino} />}

            {passo === 'quando' && (
              <div className="stack gap-5">
                <div className="stack gap-4">
                  <div className="row wrap gap-2" role="group" aria-label="Duração rápida">
                    {DURACOES.map((d) => (
                      <button
                        key={d.dias}
                        type="button"
                        className={`chip ${dias === d.dias ? 'chip-blue' : ''}`}
                        aria-pressed={dias === d.dias}
                        onClick={() => setFim(addDays(inicio, d.dias - 1))}
                      >
                        {d.rotulo}
                      </button>
                    ))}
                  </div>
                  <div className="form-grid">
                    <Field label="Ida">
                      {(p) => (
                        <input
                          {...p}
                          type="date"
                          className="input"
                          value={inicio}
                          onChange={(e) => {
                            const novo = e.target.value;
                            if (novo && fim >= inicio) setFim(addDays(novo, Math.max(dias - 1, 0)));
                            setInicio(novo);
                          }}
                        />
                      )}
                    </Field>
                    <Field label="Volta" hint={dias ? plural(dias, 'dia') : undefined}>
                      {(p) => (
                        <input {...p} type="date" className="input" min={inicio} value={fim} onChange={(e) => setFim(e.target.value)} />
                      )}
                    </Field>
                    <Field label="Nome da viagem" className="span-2">
                      {(p) => (
                        <input
                          {...p}
                          className="input"
                          maxLength={255}
                          value={nome}
                          onChange={(e) => {
                            setNome(e.target.value);
                            setNomeEditado(true);
                          }}
                        />
                      )}
                    </Field>
                  </div>
                </div>
                {varias && dias > 0 && (
                  <NoitesPorParada paradas={paradas} onNoites={ajustarNoites} onMover={moverParada} />
                )}
              </div>
            )}

            {passo === 'quem' && <PassoQuem tipo={tipo} onTipo={setTipo} emails={emails} onEmails={setEmails} />}

            {passo === 'atividades' && destinos.length > 0 && (
              <PassoAtividades
                paradas={paradas}
                escolhidas={escolhidas}
                onEscolhidas={(destinoId, ids) => setEscolhidas((atual) => ({ ...atual, [destinoId]: ids }))}
              />
            )}

            {passo === 'revisao' && (
              <div className="wizard-resumo">
                <Bloco titulo="Viagem" largo>
                  {nome}
                </Bloco>
                <Bloco titulo="Quando">
                  {formatRange(inicio, fim)} · {plural(dias, 'dia')}
                </Bloco>
                <Bloco titulo="Com quem">
                  {TIPO_VIAGEM[tipo].label}
                  {tipo === 'grupo' && emails.length > 0 && ` · ${plural(emails.length, 'convite')}`}
                </Bloco>
                <Bloco titulo={varias ? `Roteiro · ${plural(paradas.length, 'destino')}` : 'Destino'} largo>
                  {paradas.length ? (
                    <ol className="wizard-resumo-lista">
                      {paradas.map((p, i) => (
                        <li key={p.destino.id} className="row gap-2">
                          {varias && <span className="wizard-chip-num">{i + 1}</span>}
                          <span>
                            {p.destino.nome}, {countryName(p.destino.pais_codigo)}
                            {varias && (
                              <span className="tertiary">
                                {' '}
                                · {formatRange(p.chegada, p.saida)} ·{' '}
                                {p.noites === 0 ? 'de passagem' : plural(p.noites, 'noite')}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    'A definir'
                  )}
                </Bloco>
                {totalAtividades > 0 && (
                  <Bloco titulo={`Atividades · ${totalAtividades}`} largo>
                    <div className="stack gap-3">
                      {paradas.map((p, i) => {
                        const ids = escolhidas[p.destino.id] ?? [];
                        if (!ids.length) return null;
                        const datas = distribuirPorDias(ids, p.chegada, p.dias);
                        return (
                          <div key={p.destino.id} className="stack gap-1">
                            {varias && <strong className="footnote secondary">{p.destino.nome}</strong>}
                            <ul className="wizard-resumo-lista">
                              {ids.map((id) => (
                                <li key={id}>
                                  <span className="tertiary">{formatWeekday(datas.get(id)!)}</span> ·{' '}
                                  {nomeDaAtividade(i, id)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </Bloco>
                )}
              </div>
            )}

            <footer className="wizard-acoes">
              {indice > 0 ? (
                <button type="button" className="btn btn-gray" onClick={voltar} disabled={criar.isPending}>
                  <ArrowLeft /> Voltar
                </button>
              ) : (
                <span />
              )}
              {passo === 'revisao' ? (
                <LoadingButton type="button" className="btn btn-brand" loading={criar.isPending} onClick={() => criar.mutate()}>
                  <Check /> Criar viagem
                </LoadingButton>
              ) : (
                <button type="button" className="btn btn-primary" onClick={avancar}>
                  {passo === 'destino' && !destinos.length ? 'Pular' : 'Continuar'} <ArrowRight />
                </button>
              )}
            </footer>
          </div>
        </Glass>
      </div>
    </div>
  );
}
