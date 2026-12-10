import {
  SUBSCRIPTION_SERVICES,
  type BacklogOwnership,
  type Destination,
  type SubscriptionService,
} from '@/domain/games/new-game';
import { RadioGroup } from '@/ui/RadioGroup';
import { Select } from '@/ui/Select';
import { TextField } from '@/ui/TextField';

const DESTINATIONS: readonly { value: Destination; label: string }[] = [
  { value: 'watch', label: 'De olho' },
  { value: 'owned', label: 'Meus jogos' },
  { value: 'subscription', label: 'Assinatura' },
  { value: 'backlog', label: 'Backlog' },
];

const BACKLOG_OWNERSHIP: readonly { value: BacklogOwnership; label: string }[] =
  [
    { value: 'COMPRADO', label: 'Comprado' },
    { value: 'ASSINATURA', label: 'Assinatura' },
    { value: 'NAO_TENHO', label: 'Não tenho' },
  ];

interface DestinationValues {
  destination: Destination | null;
  watchYear: string;
  service: SubscriptionService | null;
  serviceName: string;
  backlogOwnership: BacklogOwnership;
}

interface DestinationErrors {
  destination?: string;
  watchYear?: string;
  service?: string;
  serviceName?: string;
}

interface DestinationFieldsProps {
  values: DestinationValues;
  errors: DestinationErrors;
  onDestination: (destination: Destination) => void;
  onWatchYear: (year: string) => void;
  onService: (service: SubscriptionService | null) => void;
  onServiceName: (name: string) => void;
  onBacklogOwnership: (ownership: BacklogOwnership) => void;
}

interface ServiceFieldsProps {
  values: DestinationValues;
  errors: DestinationErrors;
  onService: (service: SubscriptionService | null) => void;
  onServiceName: (name: string) => void;
}

/** Subscription service, and its name when Outro (R9). */
function ServiceFields({
  values,
  errors,
  onService,
  onServiceName,
}: ServiceFieldsProps): React.JSX.Element {
  return (
    <>
      <Select
        label="Serviço"
        value={values.service ?? ''}
        error={errors.service}
        onChange={(next) => {
          onService(
            SUBSCRIPTION_SERVICES.find((item) => item.key === next)?.key ??
              null,
          );
        }}
      >
        <option value="" />
        {SUBSCRIPTION_SERVICES.map((service) => (
          <option key={service.key} value={service.key}>
            {service.name}
          </option>
        ))}
      </Select>
      {values.service === 'OUTRO' ? (
        <TextField
          label="Nome do serviço"
          value={values.serviceName}
          maxLength={60}
          error={errors.serviceName}
          onChange={(event) => {
            onServiceName(event.target.value);
          }}
        />
      ) : null}
    </>
  );
}

/** Destination (S8), required and without a default, and the fields of each one. */
export function DestinationFields({
  values,
  errors,
  onDestination,
  onWatchYear,
  onService,
  onServiceName,
  onBacklogOwnership,
}: DestinationFieldsProps): React.JSX.Element {
  const subscriptionFields = (
    <ServiceFields
      values={values}
      errors={errors}
      onService={onService}
      onServiceName={onServiceName}
    />
  );
  return (
    <div className="flex flex-col gap-3">
      <RadioGroup
        label="Destino"
        options={DESTINATIONS}
        value={values.destination}
        error={errors.destination}
        onChange={(next) => {
          const picked = DESTINATIONS.find((item) => item.value === next);
          if (picked !== undefined) onDestination(picked.value);
        }}
      />
      {values.destination === 'watch' ? (
        <TextField
          label="Ano da lista"
          inputMode="numeric"
          maxLength={4}
          value={values.watchYear}
          error={errors.watchYear}
          onChange={(event) => {
            onWatchYear(event.target.value);
          }}
        />
      ) : null}
      {values.destination === 'subscription' ? subscriptionFields : null}
      {values.destination === 'backlog' ? (
        <>
          <RadioGroup
            label="Posse"
            options={BACKLOG_OWNERSHIP}
            value={values.backlogOwnership}
            onChange={(next) => {
              const picked = BACKLOG_OWNERSHIP.find(
                (item) => item.value === next,
              );
              if (picked !== undefined) onBacklogOwnership(picked.value);
            }}
          />
          {values.backlogOwnership === 'ASSINATURA' ? subscriptionFields : null}
        </>
      ) : null}
    </div>
  );
}
