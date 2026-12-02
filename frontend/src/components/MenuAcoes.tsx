import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Ellipsis } from 'lucide-react';
import { Glass } from './ui';

export interface AcaoMenu {
  rotulo: string;
  icone: ReactNode;
  onSelecionar: () => void;
  perigo?: boolean;
  /** Desenha um separador antes deste item. */
  separar?: boolean;
}

const MARGEM = 12;
const AFASTAMENTO = 8;

/**
 * Botão “⋯” com um menu de ações. Some quando não há ações.
 *
 * O menu vai para o fim do <body>, com posição fixa calculada a partir do botão:
 * dentro de um painel de vidro ele ficaria preso ao contexto de empilhamento do
 * painel (abaixo das abas fixas) e o desfoque não alcançaria o que está fora dele.
 */
export function MenuAcoes({
  acoes,
  rotulo = 'Mais opções',
  classeBotao = 'icon-btn',
}: {
  acoes: AcaoMenu[];
  rotulo?: string;
  classeBotao?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const fechar = (devolverFoco = false) => {
    setAberto(false);
    if (devolverFoco) botao.current?.focus();
  };

  // Abre para baixo, alinhado à direita do botão; sem espaço embaixo, abre para cima.
  useLayoutEffect(() => {
    if (!aberto) return;
    const posicionar = () => {
      const b = botao.current?.getBoundingClientRect();
      const m = menu.current;
      if (!b || !m) return;
      const largura = m.offsetWidth;
      const altura = m.offsetHeight;
      const left = Math.min(Math.max(b.right - largura, MARGEM), window.innerWidth - largura - MARGEM);
      const cabeEmbaixo = b.bottom + AFASTAMENTO + altura <= window.innerHeight - MARGEM;
      const top = cabeEmbaixo || b.top - AFASTAMENTO - altura < MARGEM ? b.bottom + AFASTAMENTO : b.top - AFASTAMENTO - altura;
      m.style.left = `${left}px`;
      m.style.top = `${top}px`;
      m.style.transformOrigin = `${b.right - left}px ${top > b.top ? 0 : altura}px`;
    };
    posicionar();
    window.addEventListener('resize', posicionar);
    window.addEventListener('scroll', posicionar, true);
    return () => {
      window.removeEventListener('resize', posicionar);
      window.removeEventListener('scroll', posicionar, true);
    };
  }, [aberto]);

  // Fecha ao clicar fora (do botão e do menu) ou com Esc.
  useEffect(() => {
    if (!aberto) return;
    const aoPressionar = (e: MouseEvent) => {
      const alvo = e.target as Node;
      if (!botao.current?.contains(alvo) && !menu.current?.contains(alvo)) setAberto(false);
    };
    const aoTeclar = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') fechar(true);
    };
    document.addEventListener('mousedown', aoPressionar);
    document.addEventListener('keydown', aoTeclar);
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('mousedown', aoPressionar);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

  // Setas percorrem os itens, como num menu nativo.
  const navegar = (e: KeyboardEvent<HTMLElement>) => {
    const itens = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const atual = itens.indexOf(document.activeElement as HTMLButtonElement);
    const proximo =
      e.key === 'ArrowDown' ? (atual + 1) % itens.length
      : e.key === 'ArrowUp' ? (atual - 1 + itens.length) % itens.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? itens.length - 1
      : e.key === 'Tab' ? -2
      : -1;
    if (proximo === -2) return setAberto(false);
    if (proximo < 0) return;
    e.preventDefault();
    itens[proximo]?.focus();
  };

  if (!acoes.length) return null;
  return (
    <div className="menu-acoes">
      <button
        ref={botao}
        type="button"
        className={classeBotao}
        aria-label={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAberto((v) => !v);
        }}
      >
        <Ellipsis />
      </button>
      {aberto &&
        createPortal(
          <Glass ref={menu} strong lg className="menu menu-flutuante" role="menu" aria-label={rotulo} onKeyDown={navegar}>
            {acoes.map((acao) => (
              <div key={acao.rotulo}>
                {acao.separar && <div className="menu-sep" />}
                <button
                  type="button"
                  role="menuitem"
                  className={`menu-item ${acao.perigo ? 'danger' : ''}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setAberto(false);
                    acao.onSelecionar();
                  }}
                >
                  {acao.icone} {acao.rotulo}
                </button>
              </div>
            ))}
          </Glass>,
          document.body,
        )}
    </div>
  );
}
