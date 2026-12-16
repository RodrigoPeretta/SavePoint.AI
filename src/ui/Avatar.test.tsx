import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar } from './Avatar';

const PHOTO = 'https://photos.example.test/me.png';

// covers UI-ACCT-01, UI-ACCT-02, UI-ACCT-03 (S10)
describe('Avatar', () => {
  it('UI-ACCT-01: com foto mostra a imagem, decorativa e sem enviar o endereço do app', () => {
    const { container } = render(
      <Avatar name="Rodrigo Teste" photoUrl={PHOTO} />,
    );

    const image = container.querySelector('img');
    expect(image).not.toBeNull();
    expect(image).toHaveAttribute('src', PHOTO);
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(image).toHaveAttribute('alt', '');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('UI-ACCT-02: sem foto mostra a primeira letra do nome em maiúscula', () => {
    const { container } = render(
      <Avatar name="dev SavePoint" photoUrl={null} />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('D')).toBeInTheDocument();
  });

  it('UI-ACCT-03: quando a imagem não carrega, troca por a inicial, sem imagem quebrada', () => {
    const { container } = render(
      <Avatar name="Rodrigo Teste" photoUrl={PHOTO} />,
    );

    const image = container.querySelector('img');
    expect(image).not.toBeNull();
    if (image !== null) fireEvent.error(image);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('R')).toBeInTheDocument();
  });

  it('UI-ACCT-03: a foto é decorativa: nada nela entra no nome acessível ao lado', () => {
    render(
      <p>
        <Avatar name="Rodrigo Teste" photoUrl={null} />
        <span>Rodrigo Teste</span>
      </p>,
    );

    expect(screen.getByText('Rodrigo Teste')).toBeInTheDocument();
    expect(
      screen.getByText('R').closest('[aria-hidden="true"]'),
    ).not.toBeNull();
  });
});
