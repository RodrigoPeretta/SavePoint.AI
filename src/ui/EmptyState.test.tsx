import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './EmptyState';

const PHONE = 'Toque em + e escolha Backlog para colocar um jogo na fila.';
const DESKTOP =
  'Clique em Adicionar jogo e escolha Backlog para colocar um jogo na fila.';

// covers UI-EMPTY-01, UI-EMPTY-02 (S26): which one is visible is decided by
// the width, in CSS, and measured by the e2e
describe('EmptyState', () => {
  it('UI-EMPTY-01: com desktopHint, os dois textos estão na página, cada um no seu elemento', () => {
    render(
      <EmptyState
        title="Nenhum jogo ainda."
        hint={PHONE}
        desktopHint={DESKTOP}
      />,
    );

    const phone = screen.getByText(PHONE);
    const desktop = screen.getByText(DESKTOP);
    expect(phone).not.toBe(desktop);
    expect(phone.contains(desktop)).toBe(false);
    expect(desktop.contains(phone)).toBe(false);
  });
});
