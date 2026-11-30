import { useEffect, useState } from 'react';
import { resolverFoto } from '../utils/featured';
import { useMovimentoReduzido } from '../utils/hooks';
import { Glass } from './ui';

export interface SlideFoto {
  foto: string;
  frase: string;
  /** Onde a foto foi feita, quando se sabe com certeza. */
  local?: string;
}

/**
 * Fotos que se alternam com uma frase em vidro por cima. Pausa sob o ponteiro ou com
 * foco nos controles; com “reduzir movimento”, só troca quando a pessoa escolhe.
 */
export function CarrosselFotos({ slides, intervalo = 6500 }: { slides: SlideFoto[]; intervalo?: number }) {
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const reduzido = useMovimentoReduzido();

  useEffect(() => {
    if (pausado || reduzido || slides.length < 2) return;
    const timer = window.setInterval(() => setAtual((a) => (a + 1) % slides.length), intervalo);
    return () => window.clearInterval(timer);
  }, [pausado, reduzido, slides.length, intervalo]);

  const slide = slides[atual];
  return (
    <div
      className="carrossel"
      role="region"
      aria-roledescription="carrossel"
      aria-label="Inspirações de viagem"
      onPointerEnter={() => setPausado(true)}
      onPointerLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      {slides.map((s, i) => (
        <img
          key={s.foto}
          src={resolverFoto(s.foto) ?? s.foto}
          alt=""
          className={`carrossel-foto ${i === atual ? 'is-ativa' : ''}`}
          loading={i === 0 ? 'eager' : 'lazy'}
          decoding="async"
        />
      ))}
      <Glass className="carrossel-legenda">
        <div aria-live={pausado ? 'polite' : 'off'}>
          <p key={atual} className="title-3 carrossel-frase">
            “{slide.frase}”
          </p>
          {slide.local && <p className="footnote carrossel-local">{slide.local}</p>}
        </div>
        <div className="carrossel-pontos" role="group" aria-label="Escolher imagem">
          {slides.map((s, i) => (
            <button
              key={s.foto}
              type="button"
              aria-label={`Imagem ${i + 1} de ${slides.length}`}
              aria-current={i === atual}
              className={i === atual ? 'is-ativo' : ''}
              onClick={() => setAtual(i)}
            />
          ))}
        </div>
      </Glass>
    </div>
  );
}
