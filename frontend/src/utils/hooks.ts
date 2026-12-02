import { useEffect, useState } from 'react';

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ViajaJunto` : 'ViajaJunto';
  }, [title]);
}

/** Preferência do sistema por menos movimento (acompanha mudanças em tempo real). */
export function useMovimentoReduzido(): boolean {
  const consulta = '(prefers-reduced-motion: reduce)';
  const [reduzido, setReduzido] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(consulta).matches === true,
  );
  useEffect(() => {
    const mq = window.matchMedia?.(consulta);
    if (!mq) return;
    const aoMudar = () => setReduzido(mq.matches);
    mq.addEventListener('change', aoMudar);
    return () => mq.removeEventListener('change', aoMudar);
  }, []);
  return reduzido;
}
