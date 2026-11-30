import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CircleCheck, KeyRound, Lock, Mail, User } from 'lucide-react';
import { ApiError, mensagemDeErro } from '../api/client';
import { authApi } from '../api/endpoints';
import { CarrosselFotos, type SlideFoto } from '../components/CarrosselFotos';
import { AlertaErro, Field, LoadingButton } from '../components/ui';
import { useAuth } from '../state/auth';
import { useToast } from '../state/toast';
import { FOTOS, unsplash } from '../utils/featured';
import { useDocumentTitle } from '../utils/hooks';
import {
  EMAIL_MAX,
  NOME_MAX,
  SENHA_MAX_BYTES,
  bytesUtf8,
  erroEmail,
  erroNome,
  erroSenha,
  validarCampos,
} from '../utils/validacao';

/** Só indicamos o lugar quando ele é conhecido com certeza. */
const SLIDES: SlideFoto[] = [
  {
    foto: unsplash('1570077188670-e3a8d69ac5ff', 1200, 1500),
    frase: 'Viajar junto começa muito antes do embarque.',
    local: 'Santorini, Grécia',
  },
  { foto: FOTOS.grupo, frase: 'Convide quem vai. O roteiro fica igual para todo mundo.' },
  {
    foto: unsplash('1493976040374-85c8e12f0c0e', 1600, 900),
    frase: 'Várias paradas, uma linha do tempo só.',
    local: 'Kyoto, Japão',
  },
  { foto: FOTOS.individual, frase: 'No seu ritmo, com o orçamento sob controle.' },
  {
    foto: unsplash('1483729558449-99ef09a8c325', 1600, 900),
    frase: 'Do primeiro rascunho ao último carimbo.',
    local: 'Rio de Janeiro, Brasil',
  },
  { foto: FOTOS.lago, frase: 'Cada dia planejado, nenhum detalhe esquecido.' },
];

function AuthShell({
  titulo,
  subtitulo,
  children,
  rodape,
}: {
  titulo: string;
  subtitulo: ReactNode;
  children: ReactNode;
  rodape?: ReactNode;
}) {
  useDocumentTitle(titulo);
  return (
    <div className="auth-page">
      <div className="auth-visual">
        <CarrosselFotos slides={SLIDES} />
      </div>
      <div className="auth-form-wrap">
        <div className="auth-card stack gap-5">
          <div className="stack gap-2">
            <h1 className="title-1">{titulo}</h1>
            <p className="secondary">{subtitulo}</p>
          </div>
          {children}
          {rodape && <div className="subhead secondary">{rodape}</div>}
        </div>
      </div>
    </div>
  );
}

function useDestino(): string {
  const location = useLocation();
  return (location.state as { from?: string } | null)?.from ?? '/viagens';
}

/** Campo com ícone à esquerda, usado em todos os formulários de conta. */
function CampoConta({
  rotulo,
  icone,
  dica,
  erro,
  ...input
}: {
  rotulo: string;
  icone: ReactNode;
  dica?: ReactNode;
  erro?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={rotulo} hint={dica} error={erro}>
      {(p) => (
        <div className="input-icon">
          {icone}
          <input {...p} {...input} className="input" />
        </div>
      )}
    </Field>
  );
}

/** Dica da senha que avisa perto do limite de 72 bytes do backend. */
function dicaSenha(senha: string): string {
  const bytes = bytesUtf8(senha);
  if (bytes > SENHA_MAX_BYTES - 12) return `${bytes} de ${SENHA_MAX_BYTES} bytes usados.`;
  return 'Mínimo de 8 caracteres. Não precisa de símbolos.';
}

export function Entrar() {
  const { entrar, usuario } = useAuth();
  const navigate = useNavigate();
  const destino = useDestino();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={destino} replace />;

  const enviar = async (event: FormEvent) => {
    event.preventDefault();
    setErro(null);
    // Senhas acima de 72 bytes não existem no backend, e a API quebraria ao conferi-las.
    if (bytesUtf8(senha) > SENHA_MAX_BYTES) return setErro('Email ou senha incorretos.');
    setEnviando(true);
    try {
      await entrar(email.trim(), senha);
      navigate(destino, { replace: true });
    } catch (e) {
      setErro(e instanceof ApiError && e.status === 401 ? 'Email ou senha incorretos.' : mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AuthShell
      titulo="Bem-vindo de volta"
      subtitulo="Entre para continuar planejando suas viagens."
      rodape={
        <>
          Ainda não tem conta?{' '}
          <Link to="/cadastro" state={{ from: destino }}>
            Criar conta
          </Link>
        </>
      }
    >
      <form className="stack gap-4" onSubmit={enviar} noValidate>
        <AlertaErro mensagem={erro} />
        <CampoConta
          rotulo="Email"
          icone={<Mail aria-hidden />}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <CampoConta
          rotulo="Senha"
          icone={<Lock aria-hidden />}
          type="password"
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
        />
        <Link to="/recuperar-senha" className="subhead">
          Esqueci minha senha
        </Link>
        <LoadingButton
          type="submit"
          className="btn btn-primary btn-lg btn-block"
          loading={enviando}
          disabled={!email || !senha}
        >
          Entrar
        </LoadingButton>
        {import.meta.env.DEV && (
          <button
            type="button"
            className="btn btn-gray btn-sm"
            onClick={() => {
              setEmail('criador.demo@example.com');
              setSenha('DemoViaja123!');
            }}
          >
            Preencher com a conta de demonstração do seed
          </button>
        )}
      </form>
    </AuthShell>
  );
}

export function Cadastro() {
  const { cadastrar, usuario } = useAuth();
  const navigate = useNavigate();
  const destino = useDestino();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={destino} replace />;

  const enviar = async (event: FormEvent) => {
    event.preventDefault();
    setErro(null);
    const erros = validarCampos({ nome: erroNome(nome), email: erroEmail(email), senha: erroSenha(senha) });
    setCampos(erros);
    if (Object.keys(erros).length) return;
    setEnviando(true);
    try {
      await cadastrar(nome.trim(), email.trim(), senha);
      navigate(destino, { replace: true });
    } catch (e) {
      if (e instanceof ApiError) setCampos(e.fields);
      setErro(
        e instanceof ApiError && e.status === 400 && /email/i.test(e.message)
          ? 'Já existe uma conta com este email. Que tal entrar?'
          : mensagemDeErro(e),
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AuthShell
      titulo="Crie sua conta"
      subtitulo="Leva menos de um minuto. Depois é só chamar quem vai junto."
      rodape={
        <>
          Já tem conta?{' '}
          <Link to="/entrar" state={{ from: destino }}>
            Entrar
          </Link>
        </>
      }
    >
      <form className="stack gap-4" onSubmit={enviar} noValidate>
        <AlertaErro mensagem={erro} />
        <CampoConta
          rotulo="Nome"
          icone={<User aria-hidden />}
          erro={campos.nome}
          autoComplete="name"
          maxLength={NOME_MAX}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
        />
        <CampoConta
          rotulo="Email"
          icone={<Mail aria-hidden />}
          erro={campos.email}
          type="email"
          autoComplete="email"
          maxLength={EMAIL_MAX}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <CampoConta
          rotulo="Senha"
          icone={<Lock aria-hidden />}
          dica={dicaSenha(senha)}
          erro={campos.senha}
          type="password"
          autoComplete="new-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
        />
        <LoadingButton
          type="submit"
          className="btn btn-brand btn-lg btn-block"
          loading={enviando}
          disabled={!nome.trim() || !email || !senha}
        >
          Criar conta
        </LoadingButton>
      </form>
    </AuthShell>
  );
}

export function RecuperarSenha() {
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (event: FormEvent) => {
    event.preventDefault();
    setErro(erroEmail(email));
    if (erroEmail(email)) return;
    setEnviando(true);
    try {
      const r = await authApi.recuperarSenha(email.trim());
      setEnviado(r.detail);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AuthShell
      titulo="Recuperar senha"
      subtitulo="Enviaremos um link para você criar uma nova senha."
      rodape={<Link to="/entrar">Voltar para o login</Link>}
    >
      {enviado ? (
        <div className="alert alert-success" role="status">
          <CircleCheck aria-hidden />
          <span>{enviado} O link vale por 60 minutos.</span>
        </div>
      ) : (
        <form className="stack gap-4" onSubmit={enviar} noValidate>
          <AlertaErro mensagem={erro} />
          <CampoConta
            rotulo="Email da conta"
            icone={<Mail aria-hidden />}
            type="email"
            autoComplete="email"
            maxLength={EMAIL_MAX}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <LoadingButton
            type="submit"
            className="btn btn-primary btn-lg btn-block"
            loading={enviando}
            disabled={!email}
          >
            Enviar link
          </LoadingButton>
        </form>
      )}
    </AuthShell>
  );
}

export function RedefinirSenha() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const { encerrarLocalmente } = useAuth();
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (event: FormEvent) => {
    event.preventDefault();
    const problema = erroSenha(senha) ?? (senha !== confirmacao ? 'As senhas não coincidem.' : null);
    setErro(problema);
    if (problema) return;
    setEnviando(true);
    try {
      await authApi.redefinirSenha(token, senha);
      // A API encerra todas as sessões do usuário ao redefinir a senha.
      encerrarLocalmente();
      toast.sucesso('Senha redefinida. Entre com a nova senha.');
      navigate('/entrar', { replace: true });
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  };

  if (!token) {
    return (
      <AuthShell
        titulo="Link incompleto"
        subtitulo="Abra o link exatamente como chegou no seu email, ou peça um novo."
        rodape={<Link to="/recuperar-senha">Pedir um novo link</Link>}
      >
        <div />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      titulo="Nova senha"
      subtitulo="Escolha uma senha nova. Por segurança, todas as sessões abertas serão encerradas."
      rodape={<Link to="/entrar">Voltar para o login</Link>}
    >
      <form className="stack gap-4" onSubmit={enviar} noValidate>
        <AlertaErro mensagem={erro} />
        <CampoConta
          rotulo="Nova senha"
          icone={<KeyRound aria-hidden />}
          dica={dicaSenha(senha)}
          type="password"
          autoComplete="new-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
        />
        <CampoConta
          rotulo="Confirme a nova senha"
          icone={<KeyRound aria-hidden />}
          type="password"
          autoComplete="new-password"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          required
        />
        <LoadingButton
          type="submit"
          className="btn btn-primary btn-lg btn-block"
          loading={enviando}
          disabled={!senha || !confirmacao}
        >
          Salvar nova senha
        </LoadingButton>
      </form>
    </AuthShell>
  );
}
