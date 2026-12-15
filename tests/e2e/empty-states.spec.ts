import { expect, test } from '../support/e2e-fixtures';
import { PHONE } from '../support/layout';
import { loginWithPassword } from '../support/login';

// F17: these are the phone texts (the desktop ones are in layout-visual.spec.ts).
test.use({ viewport: PHONE });

const EMPTY = [
  {
    path: '/',
    title: 'Nenhum jogo ainda.',
    hint: 'Toque em + e escolha Backlog para colocar um jogo na fila.',
  },
  {
    path: '/meus-jogos',
    title: 'Nenhum jogo na sua biblioteca.',
    hint: 'Toque em + e escolha Meus jogos ou Assinatura para registrar um jogo que você tem.',
  },
  {
    path: '/de-olho',
    title: 'Nenhum jogo de olho.',
    hint: 'Toque em + e escolha De olho para acompanhar um lançamento.',
  },
  {
    path: '/zerados',
    title: 'Nenhum jogo zerado ainda.',
    hint: 'Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +.',
  },
];

// covers UI-EMPTY-01 (S10)
test.describe('telas vazias', () => {
  test('cada lista vazia mostra o título e a orientação de como adicionar jogos', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);

    for (const screen of EMPTY) {
      await page.goto(screen.path);
      await expect(page.getByText(screen.title, { exact: true })).toBeVisible();
      await expect(page.getByText(screen.hint, { exact: true })).toBeVisible();
    }
  });
});
