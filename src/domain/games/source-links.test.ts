import { describe, expect, it } from 'vitest';
import {
  hltbUrl,
  metacriticUrl,
  parseHltbLink,
  parseMetacriticLink,
} from './source-links';

/**
 * Conventions (spec 4.1): `parseMetacriticLink(text)` is `{ ok: true, value:
 * slug | null }` or `{ ok: false, reason: 'link-invalid' }`;
 * `parseHltbLink(text)` the same with the numeric id; an empty text is
 * `{ ok: true, value: null }` (the identification goes away, R38).
 * `metacriticUrl(slug)` and `hltbUrl(id)` give the exact page (S13).
 */

// covers SVC-EDIT-02 (R38, S14)
describe('R38: links aceitos e recusados', () => {
  it.each([
    ['https://www.metacritic.com/game/hades/', 'hades'],
    [
      'https://www.metacritic.com/game/hades/critic-reviews/?platform=pc',
      'hades',
    ],
    ['https://www.metacritic.com/game/hades', 'hades'],
    ['  https://www.metacritic.com/game/the-last-of-us/  ', 'the-last-of-us'],
  ])('R38: o link do Metacritic "%s" dá o endereço "%s"', (link, slug) => {
    expect(parseMetacriticLink(link)).toEqual({ ok: true, value: slug });
  });

  it('R38: o link do HowLongToBeat dá o id', () => {
    expect(parseHltbLink('https://howlongtobeat.com/game/62941')).toEqual({
      ok: true,
      value: 62941,
    });
  });

  it.each([
    'https://example.com/game/hades/',
    'https://www.metacritic.com/movie/hades/',
    'https://www.metacritic.com/search/hades/',
    'https://www.metacritic.com/',
    'www.metacritic.com/game/hades/',
    'http://www.metacritic.com/game/hades/',
    'https://howlongtobeat.com/game/62941',
    'hades',
    'https://www.metacritic.com.evil.test/game/hades/',
  ])('R38: o link "%s" não é de uma página de jogo do Metacritic', (link) => {
    expect(parseMetacriticLink(link)).toEqual({
      ok: false,
      reason: 'link-invalid',
    });
  });

  it.each([
    'https://example.com/game/62941',
    'https://howlongtobeat.com/?q=hades',
    'https://howlongtobeat.com/game/abc',
    'https://howlongtobeat.com/game/0',
    'https://howlongtobeat.com/user/62941',
    'howlongtobeat.com/game/62941',
    'http://howlongtobeat.com/game/62941',
    'https://www.metacritic.com/game/hades/',
    '62941',
  ])(
    'R38: o link "%s" não é de uma página de jogo do HowLongToBeat',
    (link) => {
      expect(parseHltbLink(link)).toEqual({
        ok: false,
        reason: 'link-invalid',
      });
    },
  );

  it('R38: campo vazio (ou só espaços) tira a identificação', () => {
    expect(parseMetacriticLink('')).toEqual({ ok: true, value: null });
    expect(parseMetacriticLink('   ')).toEqual({ ok: true, value: null });
    expect(parseHltbLink('')).toEqual({ ok: true, value: null });
    expect(parseHltbLink('  ')).toEqual({ ok: true, value: null });
  });
});

// covers SVC-EDIT-02 (S13)
describe('S13: a página exata', () => {
  it('S13: a identificação guardada vira o endereço da página', () => {
    expect(metacriticUrl('hades')).toBe(
      'https://www.metacritic.com/game/hades/',
    );
    expect(hltbUrl(62941)).toBe('https://howlongtobeat.com/game/62941');
  });

  it('S13: o endereço montado é aceito de volta pelo formulário', () => {
    expect(parseMetacriticLink(metacriticUrl('hades'))).toEqual({
      ok: true,
      value: 'hades',
    });
    expect(parseHltbLink(hltbUrl(62941))).toEqual({ ok: true, value: 62941 });
  });
});
