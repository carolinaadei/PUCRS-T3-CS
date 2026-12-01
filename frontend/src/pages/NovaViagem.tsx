import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Mail, MapPin, Search, Sparkles, X } from 'lucide-react';
import { mensagemDeErro } from '../api/client';
import { useAtividadesCatalogo, useDestinoCatalogo, useDestinosCatalogo, useInvalidarViagem } from '../api/consultas';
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
  { id: 'destino', titulo: 'Destino' },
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

/** Distribui as atividades escolhidas pelos dias da viagem, em ordem. */
function distribuirPorDias(ids: number[], inicio: string, dias: number): Map<number, string> {
  const datas = new Map<number, string>();
  ids.forEach((id, i) => datas.set(id, addDays(inicio, Math.floor((i * dias) / Math.max(ids.length, 1)))));
  return datas;
}

/* ───────────── Passo 1: destino ───────────── */

function PassoDestino({
  destino,
  onEscolher,
}: {
  destino: DestinoCatalogo | null;
  onEscolher: (d: DestinoCatalogo | null) => void;
}) {
  const [busca, setBusca] = useState('');
  const termo = useDebounced(busca.trim(), 250);
  const destinos = useDestinosCatalogo({ nome: termo || undefined, tamanho_pagina: 24 });
  const itens = destinos.data?.itens ?? [];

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
      {destinos.isLoading && <Spinner />}
      {!destinos.isLoading && itens.length === 0 && (
        <p className="subhead secondary">Nenhum destino com “{termo}” no catálogo ainda.</p>
      )}
      <div className="wizard-destinos" role="radiogroup" aria-label="Destinos">
        {itens.map((d) => {
          const ativo = destino?.id === d.id;
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={ativo}
              className={`wizard-destino ${ativo ? 'is-selected' : ''}`}
              onClick={() => onEscolher(ativo ? null : d)}
            >
              <Photo src={fotoDoDestino(d.nome, d.foto_url)} alt="" className="wizard-destino-foto" />
              <span className="wizard-destino-info">
                <strong className="subhead truncate">{d.nome}</strong>
                <span className="caption truncate">
                  {countryName(d.pais_codigo)} · {CATEGORIA_DESTINO[d.categoria]}
                </span>
              </span>
              {ativo && <Check className="wizard-check" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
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

function PassoAtividades({
  destino,
  escolhidas,
  onEscolhidas,
}: {
  destino: DestinoCatalogo;
  escolhidas: number[];
  onEscolhidas: (ids: number[]) => void;
}) {
  const atividades = useAtividadesCatalogo({ destino_catalogo_id: destino.id, tamanho_pagina: 100 });
  const lista = atividades.data?.itens ?? [];
  const notas = useNotasTripadvisor(lista.map(itemDaAtividade));

  // Sugestões: as mais bem avaliadas no Tripadvisor primeiro; sem nota, na ordem do catálogo.
  const ordenadas = useMemo(() => {
    const nota = (a: AtividadeCatalogo) => notas.data?.[String(a.id)]?.nota ?? -1;
    return [...lista].sort((a, b) => nota(b) - nota(a));
  }, [lista, notas.data]);

  const alternar = (id: number) =>
    onEscolhidas(escolhidas.includes(id) ? escolhidas.filter((x) => x !== id) : [...escolhidas, id]);

  if (atividades.isLoading) return <Spinner />;
  if (!lista.length) {
    return <p className="subhead secondary">Este destino ainda não tem atividades no catálogo. Siga em frente.</p>;
  }

  return (
    <div className="stack gap-4">
      <div className="row between wrap gap-2">
        <CreditoTripadvisor indisponivel={tripadvisorIndisponivel(notas.error)} />
        <button
          type="button"
          className="btn btn-plain btn-sm"
          onClick={() => onEscolhidas(ordenadas.slice(0, 3).map((a) => a.id))}
        >
          <Sparkles aria-hidden /> Escolher as 3 primeiras
        </button>
      </div>
      <ul className="wizard-atividades">
        {ordenadas.map((a) => {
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
    </div>
  );
}

/* ───────────── Página ───────────── */

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="wizard-resumo-bloco">
      <span className="caption tertiary">{titulo}</span>
      <div className="subhead">{children}</div>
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
  const [destino, setDestino] = useState<DestinoCatalogo | null>(null);
  const [inicio, setInicio] = useState(() => addDays(toISODate(today()), 30));
  const [fim, setFim] = useState(() => addDays(toISODate(today()), 36));
  const [nome, setNome] = useState('');
  const [nomeEditado, setNomeEditado] = useState(false);
  const [tipo, setTipo] = useState<TipoViagem>('individual');
  const [emails, setEmails] = useState<string[]>([]);
  const [escolhidas, setEscolhidas] = useState<number[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  // /viagens/nova?destino=ID já começa com o destino escolhido (vindo da página do destino).
  const idInicial = params.get('destino') ? Number(params.get('destino')) : NaN;
  const destinoInicial = useDestinoCatalogo(idInicial);
  const aplicouInicial = useRef(false);
  useEffect(() => {
    if (destinoInicial.data && !aplicouInicial.current) {
      aplicouInicial.current = true;
      setDestino(destinoInicial.data);
    }
  }, [destinoInicial.data]);

  // Nome sugerido acompanha o destino até a pessoa editar.
  useEffect(() => {
    if (!nomeEditado) setNome(destino ? `Viagem para ${destino.nome}` : 'Minha próxima viagem');
  }, [destino, nomeEditado]);

  // Ao trocar de destino, as atividades escolhidas do anterior deixam de valer.
  useEffect(() => setEscolhidas([]), [destino?.id]);

  // Foco no título a cada passo, para leitores de tela acompanharem.
  useEffect(() => titulo.current?.focus(), [passo]);

  const passos = PASSOS.filter((p) => p.id !== 'atividades' || destino);
  const indice = passos.findIndex((p) => p.id === passo);
  const dias = fim >= inicio ? tripDays(inicio, fim) : 0;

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
      if (destino) {
        const parada = await roteiroApi.criar(viagem.id, {
          destino_catalogo_id: destino.id,
          data_chegada: inicio,
          data_saida: fim,
        });
        const datas = distribuirPorDias(escolhidas, inicio, dias);
        for (const id of escolhidas) {
          try {
            await atividadesApi.criar(viagem.id, parada.id, { catalogo_atividade_id: id, data: datas.get(id)! });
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
      return { viagem, convidados, avisos };
    },
    onSuccess: ({ viagem, convidados, avisos }) => {
      invalidarViagem(viagem.id);
      const partes = [
        escolhidas.length > 0 && plural(escolhidas.length, 'atividade'),
        convidados > 0 && plural(convidados, 'convite enviado', 'convites enviados'),
      ].filter(Boolean);
      toast.sucesso(partes.length ? `Viagem criada com ${partes.join(' e ')}.` : 'Viagem criada.');
      if (avisos.length) toast.erro(`Não foi possível adicionar ${avisos.join(', ')}. Tente pela página da viagem.`);
      navigate(`/viagens/${viagem.id}`, { replace: true });
    },
    onError: (e) => setErro(mensagemDeErro(e)),
  });

  const datasAtividades = distribuirPorDias(escolhidas, inicio, dias);
  const nomesAtividades = useAtividadesCatalogo(
    { destino_catalogo_id: destino?.id, tamanho_pagina: 100 },
    { enabled: Boolean(destino) && passo === 'revisao' },
  );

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
          {destino && passo !== 'destino' && (
            <Photo src={fotoGrandeDoDestino(destino.nome, destino.foto_url)} alt="" className="wizard-capa" />
          )}
          <div className="wizard-corpo stack gap-5">
            <header className="stack gap-2">
              <span className="eyebrow">
                Passo {indice + 1} de {passos.length}
              </span>
              <h1 className="title-2" ref={titulo} tabIndex={-1}>
                {passo === 'destino' && 'Para onde você vai?'}
                {passo === 'quando' && 'Quando?'}
                {passo === 'quem' && 'Com quem?'}
                {passo === 'atividades' && `O que fazer em ${destino?.nome}?`}
                {passo === 'revisao' && 'Tudo certo?'}
              </h1>
              <p className="secondary">
                {passo === 'destino' && 'Escolha no catálogo. Se ainda não decidiu, pule: dá para adicionar paradas depois.'}
                {passo === 'quando' && 'As datas podem mudar depois. O nome também.'}
                {passo === 'quem' && 'Viagem só sua ou com amigos e família.'}
                {passo === 'atividades' && 'Sugestões do catálogo, com as notas do Tripadvisor. Elas são distribuídas pelos dias da viagem.'}
                {passo === 'revisao' && 'Confira antes de criar. Tudo pode ser ajustado na página da viagem.'}
              </p>
            </header>

            <AlertaErro mensagem={erro} />

            {passo === 'destino' && <PassoDestino destino={destino} onEscolher={setDestino} />}

            {passo === 'quando' && (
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
            )}

            {passo === 'quem' && <PassoQuem tipo={tipo} onTipo={setTipo} emails={emails} onEmails={setEmails} />}

            {passo === 'atividades' && destino && (
              <PassoAtividades destino={destino} escolhidas={escolhidas} onEscolhidas={setEscolhidas} />
            )}

            {passo === 'revisao' && (
              <div className="wizard-resumo">
                <Bloco titulo="Viagem">{nome}</Bloco>
                <Bloco titulo="Destino">
                  {destino ? (
                    <span className="row gap-1">
                      <MapPin size={15} aria-hidden /> {destino.nome}, {countryName(destino.pais_codigo)}
                    </span>
                  ) : (
                    'A definir'
                  )}
                </Bloco>
                <Bloco titulo="Quando">
                  {formatRange(inicio, fim)} · {plural(dias, 'dia')}
                </Bloco>
                <Bloco titulo="Com quem">
                  {TIPO_VIAGEM[tipo].label}
                  {tipo === 'grupo' && emails.length > 0 && ` · ${plural(emails.length, 'convite')}`}
                </Bloco>
                {escolhidas.length > 0 && (
                  <Bloco titulo="Atividades">
                    <ul className="wizard-resumo-lista">
                      {escolhidas.map((id) => (
                        <li key={id}>
                          <span className="tertiary">{formatWeekday(datasAtividades.get(id)!)}</span> ·{' '}
                          {nomesAtividades.data?.itens.find((a) => a.id === id)?.nome ?? '…'}
                        </li>
                      ))}
                    </ul>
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
                  {passo === 'destino' && !destino ? 'Pular' : 'Continuar'} <ArrowRight />
                </button>
              )}
            </footer>
          </div>
        </Glass>
      </div>
    </div>
  );
}
