import { useState, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { Glass, useDismiss } from './ui';

export interface AcaoMenu {
  rotulo: string;
  icone: ReactNode;
  onSelecionar: () => void;
  perigo?: boolean;
  /** Desenha um separador antes deste item. */
  separar?: boolean;
}

/** Botão “⋯” com um menu de ações. Some quando não há ações. */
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
  const ref = useDismiss<HTMLDivElement>(aberto, () => setAberto(false));
  if (!acoes.length) return null;
  return (
    <div ref={ref} className="menu-acoes">
      <button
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
      {aberto && (
        <Glass strong lg className="popover menu" role="menu">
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
        </Glass>
      )}
    </div>
  );
}
