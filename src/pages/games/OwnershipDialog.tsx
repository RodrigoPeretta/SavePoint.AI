import { useState } from 'react';
import { useChangeOwnership, type Game } from '@/data/games';
import { localToday, yearOf } from '@/domain/dates';
import {
  defaultWatchYear,
  SUBSCRIPTION_SERVICES,
  type Ownership,
  type SubscriptionService,
} from '@/domain/games/new-game';
import {
  changeOwnership,
  type OwnershipRefusal,
} from '@/domain/games/ownership';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';
import { RadioGroup } from '@/ui/RadioGroup';
import { Select } from '@/ui/Select';
import { TextField } from '@/ui/TextField';
import { ownershipMessage } from './detail-texts';
import { SAVE_FAILED } from './messages';

const OWNERSHIPS: readonly { value: Ownership; label: string }[] = [
  { value: 'DE_OLHO', label: 'De olho' },
  { value: 'COMPRADO', label: 'Comprado' },
  { value: 'ASSINATURA', label: 'Assinatura' },
  { value: 'NAO_TENHO', label: 'Não tenho' },
];

interface OwnershipDialogProps {
  game: Game;
  open: boolean;
  onClose: () => void;
}

function OwnershipForm({
  game,
  onClose,
}: {
  game: Game;
  onClose: () => void;
}): React.JSX.Element {
  const change = useChangeOwnership();
  const today = localToday();
  const currentYear = yearOf(today);
  const [ownership, setOwnership] = useState<Ownership>(game.ownership);
  const [watchYear, setWatchYear] = useState(() =>
    String(game.watchYear ?? defaultWatchYear(game.release, today)),
  );
  const [purchasedOn, setPurchasedOn] = useState(
    game.ownership === 'COMPRADO' && game.purchasedOn !== null
      ? game.purchasedOn
      : today,
  );
  const [service, setService] = useState<SubscriptionService | null>(
    game.subscriptionService,
  );
  const [serviceName, setServiceName] = useState(
    game.subscriptionServiceName ?? '',
  );
  const [endsOn, setEndsOn] = useState(game.subscriptionEndsOn ?? '');
  const [refusal, setRefusal] = useState<OwnershipRefusal | null>(null);

  const error = (reason: OwnershipRefusal): string | undefined =>
    refusal === reason ? ownershipMessage(reason, currentYear) : undefined;

  const save = (): void => {
    if (change.isPending) return;
    const year = watchYear.trim();
    const outcome = changeOwnership(
      game,
      {
        ownership,
        watchYear: year === '' ? null : /^\d+$/.test(year) ? Number(year) : NaN,
        purchasedOn: purchasedOn === '' ? null : purchasedOn,
        service,
        serviceName,
        endsOn: endsOn === '' ? null : endsOn,
      },
      today,
    );
    if (!outcome.ok) {
      setRefusal(outcome.reason);
      return;
    }
    setRefusal(null);
    change.mutate(
      { id: game.id, patch: outcome.value },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <RadioGroup
        label="Posse"
        options={OWNERSHIPS}
        value={ownership}
        onChange={(next) => {
          const picked = OWNERSHIPS.find((item) => item.value === next);
          if (picked !== undefined) setOwnership(picked.value);
          setRefusal(null);
        }}
      />
      {ownership === 'DE_OLHO' ? (
        <TextField
          label="Ano da lista"
          inputMode="numeric"
          maxLength={4}
          value={watchYear}
          error={error('watch-year-out-of-range')}
          onChange={(event) => {
            setWatchYear(event.target.value);
          }}
        />
      ) : null}
      {ownership === 'COMPRADO' ? (
        <TextField
          label="Data da compra"
          type="date"
          value={purchasedOn}
          max={today}
          error={error('date-invalid') ?? error('purchase-date-future')}
          onChange={(event) => {
            setPurchasedOn(event.target.value);
          }}
        />
      ) : null}
      {ownership === 'ASSINATURA' ? (
        <>
          <Select
            label="Serviço"
            value={service ?? ''}
            error={error('service-required')}
            onChange={(next) => {
              setService(
                SUBSCRIPTION_SERVICES.find((item) => item.key === next)?.key ??
                  null,
              );
            }}
          >
            <option value="" />
            {SUBSCRIPTION_SERVICES.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </Select>
          {service === 'OUTRO' ? (
            <TextField
              label="Nome do serviço"
              value={serviceName}
              maxLength={60}
              error={error('service-name-required')}
              onChange={(event) => {
                setServiceName(event.target.value);
              }}
            />
          ) : null}
          <TextField
            label="Sai do catálogo em"
            type="date"
            value={endsOn}
            error={error('date-invalid')}
            onChange={(event) => {
              setEndsOn(event.target.value);
            }}
          />
        </>
      ) : null}
      {change.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
      <Button onClick={save} disabled={change.isPending}>
        {change.isPending ? 'Salvando…' : 'Salvar'}
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </>
  );
}

/**
 * "Mudar posse" (R23, S8): the four ownerships, the current one checked, and
 * the fields of each one; the backlog does not change.
 */
export function OwnershipDialog({
  game,
  open,
  onClose,
}: OwnershipDialogProps): React.JSX.Element {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Mudar posse"
      description="Escolha a posse do jogo."
    >
      {open ? <OwnershipForm game={game} onClose={onClose} /> : null}
    </Dialog>
  );
}
