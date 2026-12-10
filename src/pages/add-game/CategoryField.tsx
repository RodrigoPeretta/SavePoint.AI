import { useState } from 'react';
import { useCategories, useCreateCategory } from '@/data/categories';
import { checkNewCategoryName } from '@/domain/games/category';
import {
  GENRE_CATALOG,
  isGenreKey,
  type GenreKey,
} from '@/domain/games/genres';
import { Button } from '@/ui/Button';
import { Message } from '@/ui/Message';
import { Select } from '@/ui/Select';
import { TextField } from '@/ui/TextField';

const ACCOUNT_PREFIX = 'account:';

/** Select value of a category the account created. */
function accountCategoryValue(id: string): string {
  return `${ACCOUNT_PREFIX}${id}`;
}

/** The game's category key (adicionar-jogo/TD-02) from the select value. */
export function categoryChoice(value: string): {
  categoryGenre: GenreKey | null;
  accountCategoryId: string | null;
} {
  return {
    categoryGenre: isGenreKey(value) ? value : null,
    accountCategoryId: value.startsWith(ACCOUNT_PREFIX)
      ? value.slice(ACCOUNT_PREFIX.length)
      : null,
  };
}

/** Select value of "Nova categoria…". */
const NEW_CATEGORY = 'new';

const byName = (a: { name: string }, b: { name: string }): number =>
  a.name.localeCompare(b.name, 'pt-BR');

const SORTED_GENRES = GENRE_CATALOG.toSorted(byName);

const NAME_MESSAGES = {
  'category-name-empty': 'Informe o nome da categoria.',
  'category-name-too-long': 'Use no máximo 40 caracteres.',
  'category-exists': 'Essa categoria já existe.',
} as const;

interface CategoryFieldProps {
  /** `''`, a genre key, `account:<id>` or `new`. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * Category (S9, R11, R12): translated genres, then the account's categories,
 * each in pt-BR alphabetical order, then "Nova categoria…", which opens the
 * name field and "Criar". A name already in the list selects the existing one.
 */
export function CategoryField({
  value,
  onChange,
  error,
}: CategoryFieldProps): React.JSX.Element {
  const categories = useCategories();
  const create = useCreateCategory();
  const [name, setName] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const own = (categories.data ?? []).toSorted(byName);

  const onCreate = (): void => {
    const checked = checkNewCategoryName(name, categories.data ?? []);
    if (!checked.ok) {
      setNote(NAME_MESSAGES[checked.reason]);
      if (checked.reason === 'category-exists') {
        onChange(
          checked.existing.kind === 'genre'
            ? checked.existing.key
            : accountCategoryValue(checked.existing.id),
        );
        setName('');
      }
      return;
    }
    create.mutate(checked.value, {
      onSuccess: (created) => {
        setNote(null);
        setName('');
        onChange(accountCategoryValue(created.id));
      },
      onError: () => {
        setNote('Não foi possível criar a categoria. Tente de novo.');
      },
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Select
        label="Categoria"
        value={value}
        error={error}
        onChange={(next) => {
          setNote(null);
          onChange(next);
        }}
      >
        <option value="" />
        <optgroup label="Gêneros">
          {SORTED_GENRES.map((genre) => (
            <option key={genre.key} value={genre.key}>
              {genre.name}
            </option>
          ))}
        </optgroup>
        {own.length > 0 ? (
          <optgroup label="Minhas categorias">
            {own.map((category) => (
              <option
                key={category.id}
                value={accountCategoryValue(category.id)}
              >
                {category.name}
              </option>
            ))}
          </optgroup>
        ) : null}
        <option value={NEW_CATEGORY}>Nova categoria…</option>
      </Select>
      {value === NEW_CATEGORY ? (
        <div className="flex flex-wrap items-end gap-2">
          <TextField
            label="Nome da categoria"
            value={name}
            maxLength={60}
            onChange={(event) => {
              setName(event.target.value);
            }}
            className="min-w-0 flex-1"
          />
          <Button
            variant="secondary"
            onClick={onCreate}
            disabled={create.isPending}
          >
            Criar
          </Button>
        </div>
      ) : null}
      {note === null ? null : <Message tone="error">{note}</Message>}
    </div>
  );
}
