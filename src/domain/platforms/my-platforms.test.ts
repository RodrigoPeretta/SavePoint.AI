import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MY_PLATFORMS,
  platformsForNewGame,
  resolveMyPlatforms,
  togglePlatform,
} from './my-platforms';

// covers SVC-PLAT-01 (R4)
describe('resolveMyPlatforms', () => {
  it('R4: sem escolha salva vale o padrão Switch, Switch 2, PS5, PC, 3DS nessa ordem', () => {
    expect(resolveMyPlatforms(null)).toEqual([
      'switch',
      'switch2',
      'ps5',
      'pc',
      '3ds',
    ]);
    expect(DEFAULT_MY_PLATFORMS).toEqual([
      'switch',
      'switch2',
      'ps5',
      'pc',
      '3ds',
    ]);
  });

  it('R4: uma seleção guardada com as mesmas chaves do padrão em outra ordem resolve na ordem do catálogo', () => {
    expect(
      resolveMyPlatforms(['3ds', 'pc', 'ps5', 'switch2', 'switch']),
    ).toEqual(['switch', 'switch2', 'ps5', 'pc', '3ds']);
  });

  it('R4: uma seleção guardada diferente do padrão é respeitada (limite: uma só plataforma)', () => {
    expect(resolveMyPlatforms(['steam-deck'])).toEqual(['steam-deck']);
    expect(resolveMyPlatforms(['mobile', 'ps4', 'switch'])).toEqual([
      'switch',
      'ps4',
      'mobile',
    ]);
  });

  it('chave desconhecida é ignorada', () => {
    expect(resolveMyPlatforms(['pc', 'dreamcast', 'switch'])).toEqual([
      'switch',
      'pc',
    ]);
  });

  it('não altera o array recebido', () => {
    const stored = Object.freeze(['pc', 'switch']);

    const resolved = resolveMyPlatforms(stored);

    expect(stored).toEqual(['pc', 'switch']);
    expect(resolved).not.toBe(stored);
  });
});

// covers SVC-PLAT-02 (R5)
describe('platformsForNewGame', () => {
  it('R5: plataforma removida de Minhas plataformas não é oferecida para novos jogos', () => {
    const stored = ['switch', 'ps5', 'pc'];
    const afterToggle = togglePlatform(
      resolveMyPlatforms(stored),
      'ps5',
      false,
    );

    expect(afterToggle.ok).toBe(true);
    if (!afterToggle.ok) return;
    expect(platformsForNewGame(afterToggle.value)).toEqual(['switch', 'pc']);
  });

  it('R5: sem escolha salva oferece o padrão', () => {
    expect(platformsForNewGame(null)).toEqual([
      'switch',
      'switch2',
      'ps5',
      'pc',
      '3ds',
    ]);
  });

  it('R5: a seleção guardada com plataforma ligada (limite) a oferece', () => {
    expect(platformsForNewGame(['switch', 'ps5', 'pc'])).toContain('ps5');
    expect(platformsForNewGame(['switch', 'pc'])).not.toContain('ps5');
  });

  it('R5: uma chave desconhecida guardada é ignorada na lista oferecida', () => {
    expect(platformsForNewGame(['switch', 'dreamcast'])).toEqual(['switch']);
  });
});

// covers SVC-PLAT-03 (R6)
describe('togglePlatform', () => {
  it('R6: desligar a última plataforma é recusado com o motivo last-platform e a seleção não muda', () => {
    const current = Object.freeze(['pc' as const]);

    const result = togglePlatform(current, 'pc', false);

    expect(result).toEqual({ ok: false, reason: 'last-platform' });
    expect(current).toEqual(['pc']);
  });

  it('R6: com duas plataformas, desligar uma é aceito e sobra a outra (limite)', () => {
    const result = togglePlatform(['pc', 'ps5'], 'ps5', false);

    expect(result).toEqual({ ok: true, value: ['pc'] });
  });

  it('R6: com três plataformas, desligar uma é aceito', () => {
    const result = togglePlatform(['switch', 'ps5', 'pc'], 'ps5', false);

    expect(result).toEqual({ ok: true, value: ['switch', 'pc'] });
  });

  it('ligar uma plataforma a acrescenta e não altera a lista recebida', () => {
    const current = Object.freeze(['switch' as const, 'ps5' as const]);

    const result = togglePlatform(current, 'pc', true);

    expect(result).toEqual({ ok: true, value: ['switch', 'ps5', 'pc'] });
    expect(current).toEqual(['switch', 'ps5']);
  });

  it('R6: ligar uma plataforma com só uma ligada é aceito', () => {
    const result = togglePlatform(['pc'], 'steam-deck', true);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toContain('steam-deck');
    if (result.ok) expect(result.value).toContain('pc');
  });
});
