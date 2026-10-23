'use client';

import { useEffect, useState } from 'react';

/**
 * Acompanha uma media query do navegador.
 *
 * O primeiro render sempre retorna `false` para permanecer igual ao HTML
 * gerado no servidor; a leitura real acontece no efeito, depois da hidratação.
 * Regras puramente visuais continuam sendo responsabilidade do CSS.
 */
export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(query);
    setMatches(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setMatches(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, [query]);

  return matches;
};

export default useMediaQuery;
