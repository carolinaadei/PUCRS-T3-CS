import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  Lock,
  Map as MapIcon,
  PiggyBank,
  Route,
  UserPlus,
  Users,
} from 'lucide-react';
import { usePapelNaViagem, useRoteiro, useViagem } from '../../api/consultas';
import { AcoesViagem } from '../../components/AcoesViagem';
import { Avatar, Empty, Glass, PageLoader, Photo, Segmented } from '../../components/ui';
import { fotoGrandeDoDestino, FOTOS } from '../../utils/featured';
import { daysUntil, formatRange, plural, tripDays } from '../../utils/format';
import { useDocumentTitle } from '../../utils/hooks';
import { PERFIL, STATUS_VIAGEM } from '../../utils/labels';
import { AbaMapa } from './Mapa';
import { AbaOrcamento } from './Orcamento';
import { AbaPessoas } from './Pessoas';
import { AbaRoteiro } from './Roteiro';
import type { ContextoViagem } from './contexto';

type Aba = 'roteiro' | 'mapa' | 'orcamento' | 'pessoas';
const ABAS: Aba[] = ['roteiro', 'mapa', 'orcamento', 'pessoas'];

export default function ViagemDetalhe() {
  const { id } = useParams();
  const viagemId = Number(id);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const abaParam = params.get('aba') as Aba | null;
  const aba: Aba = abaParam && ABAS.includes(abaParam) ? abaParam : 'roteiro';

  const viagem = useViagem(viagemId);
  const { perfil, podeEditar, ehCriador, membros } = usePapelNaViagem(viagem.data);
  const roteiro = useRoteiro(viagemId, { enabled: viagem.isSuccess });

  useDocumentTitle(viagem.data?.nome);

  if (viagem.isLoading) return <PageLoader />;
  if (!viagem.data) {
    return (
      <div className="page container">
        <Empty
          icon={<Lock />}
          title="Viagem indisponível"
          action={
            <Link to="/viagens" className="btn btn-primary">
              Voltar para minhas viagens
            </Link>
          }
        >
          Ela não existe mais ou você não participa dela. Se recebeu um convite, abra o link do email.
        </Empty>
      </div>
    );
  }

  const v = viagem.data;
  const ctx: ContextoViagem = { viagem: v, perfil, podeEditar, ehCriador };

  const primeira = roteiro.data?.[0];
  const capa = primeira ? fotoGrandeDoDestino(primeira.destino.nome, primeira.destino.foto_url) : FOTOS.lago;
  const faltam = daysUntil(v.data_inicio);
  const pessoas = membros.data ?? [];

  const trocarAba = (nova: Aba) => {
    const p = new URLSearchParams(params);
    if (nova === 'roteiro') p.delete('aba');
    else p.set('aba', nova);
    setParams(p, { replace: true });
  };

  return (
    <div className="page container">
      <Link to="/viagens" className="back-link">
        <ChevronLeft aria-hidden /> Minhas viagens
      </Link>

      <section className="trip-hero">
        <Photo src={capa} alt="" className="trip-hero-photo" eager />
        <Glass lg className="trip-hero-panel">
          <div className="row wrap gap-2">
            <span className={`chip chip-glass`}>{STATUS_VIAGEM[v.status].label}</span>
            {!ehCriador && <span className="chip chip-glass">Você é {PERFIL[perfil].label.toLowerCase()}</span>}
            {faltam > 0 && v.status !== 'concluida' && (
              <span className="chip chip-glass">Faltam {plural(faltam, 'dia')}</span>
            )}
          </div>
          <h1 className="title-1 trip-hero-title">{v.nome}</h1>
          <p className="subhead row gap-2 wrap trip-hero-meta">
            <CalendarDays size={16} aria-hidden /> {formatRange(v.data_inicio, v.data_fim)}
            <span aria-hidden>·</span> {plural(tripDays(v.data_inicio, v.data_fim), 'dia')}
          </p>
          {v.descricao && <p className="subhead trip-hero-desc">{v.descricao}</p>}
          <div className="row between wrap gap-3 trip-hero-actions">
            <button type="button" className="avatar-stack people-btn" onClick={() => trocarAba('pessoas')} aria-label="Ver quem vai">
              {pessoas.slice(0, 5).map((m) => (
                <Avatar key={m.usuario_id} name={m.nome} seed={m.usuario_id} size={34} title={m.nome} />
              ))}
              {pessoas.length > 5 && <span className="avatar avatar-more">+{pessoas.length - 5}</span>}
            </button>
            <div className="row gap-2">
              {ehCriador && (
                <button type="button" className="btn btn-primary" onClick={() => trocarAba('pessoas')}>
                  <UserPlus /> Convidar
                </button>
              )}
              <AcoesViagem
                viagem={v}
                perfil={perfil}
                classeBotao="btn btn-glass btn-icon-only"
                onExcluida={() => navigate('/viagens', { replace: true })}
              />
            </div>
          </div>
        </Glass>
      </section>

      <div className="trip-tabs">
        <Segmented<Aba>
          label="Seções da viagem"
          value={aba}
          onChange={trocarAba}
          options={[
            { value: 'roteiro', label: 'Roteiro', icon: <Route aria-hidden /> },
            { value: 'mapa', label: 'Mapa', icon: <MapIcon aria-hidden /> },
            { value: 'orcamento', label: 'Orçamento', icon: <PiggyBank aria-hidden /> },
            { value: 'pessoas', label: 'Pessoas', icon: <Users aria-hidden /> },
          ]}
        />
      </div>

      {aba === 'roteiro' && <AbaRoteiro {...ctx} />}
      {aba === 'mapa' && <AbaMapa {...ctx} />}
      {aba === 'orcamento' && <AbaOrcamento {...ctx} />}
      {aba === 'pessoas' && (
        <AbaPessoas {...ctx} destacarConvite={ehCriador && membros.isSuccess && pessoas.length <= 1} />
      )}

    </div>
  );
}
