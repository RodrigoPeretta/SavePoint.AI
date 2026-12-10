import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, delay, http } from 'msw';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../tests/support/msw-server';
import {
  createPreferencesBackend,
  seedSignedInSession,
  TEST_USER_ID,
  type PreferencesBackend,
  type PreferencesRow,
} from '../../../tests/support/preferences-mock';
import { SettingsPage } from './SettingsPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
});

let backend: PreferencesBackend;

function rowWith(patch: Partial<PreferencesRow>): PreferencesRow {
  return {
    user_id: TEST_USER_ID,
    my_platforms: null,
    sound_enabled: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...patch,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  seedSignedInSession();
  backend = createPreferencesBackend(null);
  server.use(healthy(), ...backend.handlers);
});

function renderSettings(): void {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/configuracoes']}>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function healthy(): ReturnType<typeof http.get> {
  return http.get('*/api/health', () =>
    HttpResponse.json({ app: 'ok', db: 'ok' }),
  );
}

// covers UI-SETTINGS-01 (screen part) and the health states that moved from the F00 home page (S14)
describe('SettingsPage', () => {
  it('mostra o título Configurações, o botão Sair e o cartão Ambiente com app e banco ok', async () => {
    server.use(healthy());

    renderSettings();

    expect(
      await screen.findByRole('heading', { name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(screen.getByText('Ambiente')).toBeInTheDocument();
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
    expect(screen.getByText(/app.*ok/i)).toBeInTheDocument();
  });

  it('com o banco fora o cartão diz que o banco não está respondendo', async () => {
    server.use(
      http.get('*/api/health', () =>
        HttpResponse.json({ app: 'ok', db: 'down' }, { status: 503 }),
      ),
    );

    renderSettings();

    expect(
      await screen.findByText(/banco.*não está respondendo/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });

  it('com falha que não é 503 mostra o erro genérico e "Tentar de novo" consulta de novo', async () => {
    let calls = 0;
    server.use(
      http.get('*/api/health', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ error: 'internal' }, { status: 500 })
          : HttpResponse.json({ app: 'ok', db: 'ok' });
      }),
    );

    renderSettings();

    expect(
      await screen.findByText(/não foi possível consultar a saúde/i),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar de novo' }),
    );
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('com corpo inválido mostra o erro genérico', async () => {
    server.use(
      http.get('*/api/health', () => HttpResponse.json({ app: 'talvez' })),
    );

    renderSettings();

    expect(
      await screen.findByText(/não foi possível consultar a saúde/i),
    ).toBeInTheDocument();
  });

  it('durante a carga mostra um estado de carregando, sem o erro', async () => {
    server.use(
      http.get('*/api/health', async () => {
        await delay(300);
        return HttpResponse.json({ app: 'ok', db: 'ok' });
      }),
    );

    renderSettings();

    expect(await screen.findByText(/carregando/i)).toBeInTheDocument();
    expect(screen.queryByText(/não está respondendo/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
  });
});

const NAMES = [
  'Switch',
  'Switch 2',
  'PS5',
  'PS4',
  'Xbox Series',
  'Xbox One',
  'PC',
  'Steam Deck',
  '3DS',
  'Celular',
];

function platformSwitches(): HTMLElement[] {
  return NAMES.map((name) => screen.getByRole('switch', { name }));
}

async function waitForPlatforms(): Promise<void> {
  await screen.findByRole('switch', { name: 'PS5' });
}

// covers UI-SETTINGS-02 (R4, S11, S12)
describe('SettingsPage: conta nova (padrão)', () => {
  it('R4: sem escolha salva, os dez interruptores seguem o catálogo e só Switch, Switch 2, PS5, PC e 3DS estão ligados', async () => {
    renderSettings();
    await waitForPlatforms();

    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PS5' })).toBeChecked();
    });
    const switches = platformSwitches();
    const checked = NAMES.filter((_, index) => {
      return switches[index]?.getAttribute('aria-checked') === 'true';
    });
    expect(checked).toEqual(['Switch', 'Switch 2', 'PS5', 'PC', '3DS']);
    const inDocumentOrder = screen
      .getAllByRole('switch')
      .filter((item) => switches.includes(item));
    expect(inDocumentOrder).toEqual(switches);
  });

  it('R4: o Som começa desligado', async () => {
    renderSettings();
    await waitForPlatforms();

    expect(screen.getByRole('switch', { name: 'Som' })).not.toBeChecked();
  });

  it('S11: os cartões aparecem na ordem Minhas plataformas, Som, Dados, Conta, Ambiente', async () => {
    renderSettings();
    await waitForPlatforms();

    const text = document.body.textContent;
    const positions = [
      'Minhas plataformas',
      'Som',
      'Dados',
      'Conta',
      'Ambiente',
    ].map((title) => text.indexOf(title));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
  });

  it('S11: Importar e Exportar aparecem desabilitados, cada um com "Em breve"', async () => {
    renderSettings();
    await waitForPlatforms();

    expect(screen.getByRole('button', { name: /Importar/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Exportar/ })).toBeDisabled();
    expect(screen.getAllByText('Em breve')).toHaveLength(2);
  });

  it('uma escolha salva (Steam Deck e PC) liga só essas plataformas', async () => {
    backend = createPreferencesBackend(
      rowWith({ my_platforms: ['steam-deck', 'pc'] }),
    );
    server.use(...backend.handlers);

    renderSettings();
    await waitForPlatforms();

    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'Steam Deck' })).toBeChecked();
    });
    expect(screen.getByRole('switch', { name: 'PC' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'PS5' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Switch' })).not.toBeChecked();
  });
});

// covers UI-SETTINGS-03, UI-SETTINGS-04 (R5, S13)
describe('SettingsPage: gravar plataformas', () => {
  it('R5: desligar PS5 grava a seleção sem ps5 e o interruptor fica desligado', async () => {
    renderSettings();
    await waitForPlatforms();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PS5' })).toBeChecked();
    });

    await userEvent.click(screen.getByRole('switch', { name: 'PS5' }));

    await waitFor(() => {
      expect(backend.row()?.my_platforms?.toSorted()).toEqual(
        ['3ds', 'pc', 'switch', 'switch2'].toSorted(),
      );
    });
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PS5' })).not.toBeChecked();
    });
    expect(screen.getByRole('switch', { name: 'Switch' })).toBeChecked();
  });

  it('ligar Steam Deck grava a seleção com as cinco do padrão mais steam-deck', async () => {
    renderSettings();
    await waitForPlatforms();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PS5' })).toBeChecked();
    });

    await userEvent.click(screen.getByRole('switch', { name: 'Steam Deck' }));

    await waitFor(() => {
      expect(backend.row()?.my_platforms?.toSorted()).toEqual(
        ['3ds', 'pc', 'ps5', 'steam-deck', 'switch', 'switch2'].toSorted(),
      );
    });
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'Steam Deck' })).toBeChecked();
    });
  });
});

// covers UI-SETTINGS-05 (R6)
describe('SettingsPage: a última plataforma', () => {
  it('R6: desligar a última plataforma mostra "Mantenha pelo menos uma plataforma." e nada é gravado', async () => {
    backend = createPreferencesBackend(rowWith({ my_platforms: ['pc'] }));
    server.use(...backend.handlers);
    renderSettings();
    await waitForPlatforms();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PC' })).toBeChecked();
    });

    await userEvent.click(screen.getByRole('switch', { name: 'PC' }));

    expect(
      await screen.findByText('Mantenha pelo menos uma plataforma.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'PC' })).toBeChecked();
    expect(backend.writes()).toEqual([]);
    expect(backend.row()?.my_platforms).toEqual(['pc']);
  });

  it('R6: com duas plataformas ligadas, desligar uma é aceito e a mensagem não aparece (limite)', async () => {
    backend = createPreferencesBackend(
      rowWith({ my_platforms: ['pc', 'ps5'] }),
    );
    server.use(...backend.handlers);
    renderSettings();
    await waitForPlatforms();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PC' })).toBeChecked();
    });

    await userEvent.click(screen.getByRole('switch', { name: 'PS5' }));

    await waitFor(() => {
      expect(backend.row()?.my_platforms).toEqual(['pc']);
    });
    expect(
      screen.queryByText('Mantenha pelo menos uma plataforma.'),
    ).not.toBeInTheDocument();
  });
});

// covers UI-SETTINGS-06 (S14)
describe('SettingsPage: Som', () => {
  it('ligar o Som grava sound_enabled verdadeiro e o interruptor fica ligado', async () => {
    renderSettings();
    await waitForPlatforms();

    await userEvent.click(screen.getByRole('switch', { name: 'Som' }));

    await waitFor(() => {
      expect(backend.row()?.sound_enabled).toBe(true);
    });
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'Som' })).toBeChecked();
    });
  });

  it('um Som já ligado na conta aparece ligado', async () => {
    backend = createPreferencesBackend(rowWith({ sound_enabled: true }));
    server.use(...backend.handlers);

    renderSettings();
    await waitForPlatforms();

    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'Som' })).toBeChecked();
    });
  });
});

// covers UI-SETTINGS-07 (S15)
describe('SettingsPage: falha ao gravar', () => {
  it('mostra "Não foi possível salvar. Tente de novo." e o interruptor de PS5 volta a ligado', async () => {
    renderSettings();
    await waitForPlatforms();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PS5' })).toBeChecked();
    });
    backend.failWrites();

    await userEvent.click(screen.getByRole('switch', { name: 'PS5' }));

    expect(
      await screen.findByText('Não foi possível salvar. Tente de novo.'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'PS5' })).toBeChecked();
    });
  });

  it('a falha ao gravar o Som volta o interruptor a desligado', async () => {
    renderSettings();
    await waitForPlatforms();
    backend.failWrites();

    await userEvent.click(screen.getByRole('switch', { name: 'Som' }));

    expect(
      await screen.findByText('Não foi possível salvar. Tente de novo.'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'Som' })).not.toBeChecked();
    });
  });
});
