import type { Game } from '@/data/games';
import { externalLinks } from '@/domain/games/external-links';
import { Card } from '@/ui/Card';

/** S11, F06 S13: links of Metacritic, HowLongToBeat and the platform's store, in a new tab. */
export function ExternalLinks({ game }: { game: Game }): React.JSX.Element {
  return (
    <Card title="Links">
      <ul className="flex flex-wrap gap-3">
        {externalLinks(game.title, game.platform, game).map((link) => (
          <li key={link.label}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md text-sm font-semibold text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}
