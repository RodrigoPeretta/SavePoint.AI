import { describe, expect, it } from 'vitest';
import { readAccount } from './auth';

const EMAIL = 'ana.souza@exemplo.com';

function user(metadata: unknown): unknown {
  return { id: 'u1', email: EMAIL, user_metadata: metadata };
}

// covers SVC-ACCT-01 (S9)
describe('readAccount: nome', () => {
  it('SVC-ACCT-01: com full_name, o nome é ele', () => {
    expect(
      readAccount(user({ full_name: 'Ana Souza', name: 'Outro' })).name,
    ).toBe('Ana Souza');
  });

  it.each([
    ['ausente', {}],
    ['vazio', { full_name: '' }],
    ['só espaços', { full_name: '   ' }],
  ])('SVC-ACCT-01: full_name %s e com name, o nome é name', (_label, base) => {
    expect(readAccount(user({ ...base, name: 'Ana S.' })).name).toBe('Ana S.');
  });

  it('SVC-ACCT-01: sem full_name nem name, o nome é a parte do e-mail antes do @', () => {
    expect(readAccount(user({})).name).toBe('ana.souza');
    expect(readAccount(user({ full_name: ' ', name: '' })).name).toBe(
      'ana.souza',
    );
  });
});

// covers SVC-ACCT-02 (S10)
describe('readAccount: foto', () => {
  it('SVC-ACCT-02: vale avatar_url; sem ele, picture', () => {
    const avatar = 'https://photos.example.test/a.png';
    const picture = 'https://photos.example.test/p.png';

    expect(readAccount(user({ avatar_url: avatar, picture })).photoUrl).toBe(
      avatar,
    );
    expect(readAccount(user({ picture })).photoUrl).toBe(picture);
  });

  it('SVC-ACCT-02: sem avatar_url nem picture a foto é nula', () => {
    expect(readAccount(user({ full_name: 'Ana' })).photoUrl).toBeNull();
  });

  it.each([
    ['http:', 'http://photos.example.test/a.png'],
    ['javascript:', 'javascript:alert(1)'],
    ['data:', 'data:image/png;base64,AAAA'],
  ])('SVC-ACCT-02: link %s resulta em foto nula', (_label, link) => {
    expect(readAccount(user({ avatar_url: link })).photoUrl).toBeNull();
    expect(readAccount(user({ picture: link })).photoUrl).toBeNull();
  });
});

// covers SVC-ACCT-03 (S11)
describe('readAccount: dados inesperados', () => {
  it.each([
    ['ausente', { id: 'u1', email: EMAIL }],
    ['nulo', { id: 'u1', email: EMAIL, user_metadata: null }],
    [
      'com número no lugar do nome e da foto',
      user({ full_name: 42, name: 7, avatar_url: 1, picture: 2 }),
    ],
  ])(
    'SVC-ACCT-03: user_metadata %s não lança; nome do e-mail e foto nula',
    (_label, input) => {
      expect(() => readAccount(input)).not.toThrow();
      expect(readAccount(input)).toEqual({ name: 'ana.souza', photoUrl: null });
    },
  );
});
