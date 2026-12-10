import type { NewGameRefusal } from '@/domain/games/new-game';
import { WATCH_YEAR_AHEAD, WATCH_YEAR_MIN } from '@/domain/games/new-game';
import {
  RELEASE_YEAR_AHEAD,
  RELEASE_YEAR_MIN,
  type ReleaseFieldsRefusal,
} from '@/domain/games/release';

/** Field messages of S11, by refusal reason of the domain. */
export function refusalMessage(
  reason: NewGameRefusal | ReleaseFieldsRefusal,
  currentYear: number,
): string {
  switch (reason) {
    case 'title-required':
      return 'Informe o título.';
    case 'title-too-long':
      return 'Use no máximo 200 caracteres.';
    case 'platform-required':
      return 'Escolha a plataforma.';
    case 'release-required':
    case 'release-invalid':
      return 'Informe o lançamento.';
    case 'release-year-out-of-range':
      return `Ano entre ${String(RELEASE_YEAR_MIN)} e ${String(currentYear + RELEASE_YEAR_AHEAD)}.`;
    case 'category-required':
      return 'Escolha a categoria.';
    case 'destination-required':
      return 'Escolha o destino.';
    case 'service-required':
      return 'Escolha o serviço.';
    case 'service-name-required':
      return 'Informe o nome do serviço.';
    case 'watch-year-out-of-range':
      return `Ano entre ${String(WATCH_YEAR_MIN)} e ${String(currentYear + WATCH_YEAR_AHEAD)}.`;
  }
}

export const SAVE_FAILED = 'Não foi possível salvar. Tente de novo.';
