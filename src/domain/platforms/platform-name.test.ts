import { describe, expect, it } from 'vitest';
import { platformName } from './catalog';

// covers SVC-LIST-04 (S2: nome da plataforma, do catálogo ou o texto guardado)
describe('platformName', () => {
  it('S2: devolve o nome do catálogo para uma chave conhecida', () => {
    expect(platformName('switch')).toBe('Switch');
    expect(platformName('xbox-series')).toBe('Xbox Series');
  });

  it('S2: devolve o texto guardado para uma plataforma fora do catálogo', () => {
    expect(platformName('dreamcast')).toBe('dreamcast');
  });
});
