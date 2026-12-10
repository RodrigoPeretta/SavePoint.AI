import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ChipGroup } from './ChipGroup';

const OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'switch', label: 'Switch' },
  { value: 'ps5', label: 'PS5' },
] as const;

function Harness({
  initial,
  onChange,
}: {
  initial: string;
  onChange?: (value: string) => void;
}): React.JSX.Element {
  const [value, setValue] = useState(initial);
  return (
    <>
      <button type="button">antes</button>
      <ChipGroup
        label="Filtrar por plataforma"
        options={OPTIONS}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
      <button type="button">depois</button>
    </>
  );
}

function radio(name: string): HTMLElement {
  return screen.getByRole('radio', { name });
}

// Regression for review finding R-CODE-01: WAI-ARIA radio group keyboard
// pattern (one Tab stop, arrows move and select).
describe('ChipGroup: padrão de teclado de radiogroup', () => {
  it('é um radiogroup com nome e radios marcados por aria-checked', () => {
    render(<Harness initial="switch" />);

    expect(
      screen.getByRole('radiogroup', { name: 'Filtrar por plataforma' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(radio('Switch')).toBeChecked();
    expect(radio('Todas')).not.toBeChecked();
  });

  it('tem uma única parada de Tab, no chip marcado', async () => {
    const user = userEvent.setup();
    render(<Harness initial="switch" />);

    screen.getByRole('button', { name: 'antes' }).focus();
    await user.tab();
    expect(radio('Switch')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'depois' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(radio('Switch')).toHaveFocus();
  });

  it('sem chip marcado, a parada de Tab é o primeiro chip e Espaço o marca', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial="nenhum" onChange={onChange} />);

    screen.getByRole('button', { name: 'antes' }).focus();
    await user.tab();
    expect(radio('Todas')).toHaveFocus();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith('all');
    expect(radio('Todas')).toBeChecked();
  });

  it('setas movem o foco e marcam, dando a volta nas pontas', async () => {
    const user = userEvent.setup();
    render(<Harness initial="all" />);
    radio('Todas').focus();

    await user.keyboard('{ArrowRight}');
    expect(radio('Switch')).toHaveFocus();
    expect(radio('Switch')).toBeChecked();

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(radio('Todas')).toHaveFocus();
    expect(radio('Todas')).toBeChecked();

    await user.keyboard('{ArrowLeft}');
    expect(radio('PS5')).toHaveFocus();
    expect(radio('PS5')).toBeChecked();

    await user.keyboard('{ArrowUp}');
    expect(radio('Switch')).toHaveFocus();
    expect(radio('Switch')).toBeChecked();
  });

  it('Home e End vão para o primeiro e o último chip', async () => {
    const user = userEvent.setup();
    render(<Harness initial="switch" />);
    radio('Switch').focus();

    await user.keyboard('{End}');
    expect(radio('PS5')).toHaveFocus();
    expect(radio('PS5')).toBeChecked();

    await user.keyboard('{Home}');
    expect(radio('Todas')).toHaveFocus();
    expect(radio('Todas')).toBeChecked();
  });

  it('clicar marca o chip', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial="all" onChange={onChange} />);

    await user.click(radio('PS5'));

    expect(onChange).toHaveBeenLastCalledWith('ps5');
    expect(radio('PS5')).toBeChecked();
  });
});
