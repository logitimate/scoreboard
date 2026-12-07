import '@pwabuilder/pwainstall';
import {
  afterNextRender,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatIconModule } from '@angular/material/icon';
import { catchError, forkJoin, map, of } from 'rxjs';
import { allGamesDecided, allTimeRecords, PlayerRecord } from './all-time';
import { countDifferences, parsePicks, sheetCsvUrl } from './bowl-sheet';
import { buildBracket } from './bracket';
import { PickData, UserPicks } from './dtos/user-picks';
import { Season, SEASONS } from './seasons';

const ALL_TIME = 'all-time';
type View = Season | typeof ALL_TIME;

@Component({
  selector: 'app-root',
  imports: [MatIconModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    '(document:visibilitychange)': 'onVisibilityChange()',
  },
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly swUpdate = inject(SwUpdate);
  private readonly snackBar = inject(MatSnackBar);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly seasons = SEASONS;
  protected readonly allTimeView = ALL_TIME;
  protected readonly view = signal<View>(viewFromUrl());
  protected readonly season = computed(() => {
    const view = this.view();
    return view === ALL_TIME ? null : view;
  });
  /** Rows rather than objects so selections survive a reload of the sheet. */
  protected readonly selectedRow = signal<number | null>(null);
  protected readonly expandedRow = signal<number | null>(null);
  protected readonly expandedPlayer = signal<string | null>(null);
  /** Kept across players so flipping through brackets doesn't reset to the list. */
  protected readonly pickView = signal<'list' | 'bracket'>('list');

  protected readonly sheet = httpResource.text(() => {
    const season = this.season();
    return season ? sheetCsvUrl(season) : undefined;
  });

  protected readonly allSheets = rxResource({
    params: () => (this.view() === ALL_TIME ? SEASONS : undefined),
    stream: ({ params: seasons }) =>
      forkJoin(
        seasons.map(season =>
          this.http.get(sheetCsvUrl(season), { responseType: 'text' }).pipe(
            map(csv => parsePicks(csv)),
            map(users => ({
              label: season.label,
              users,
              // Only the newest season can still be in progress.
              complete: season !== SEASONS[0] || allGamesDecided(users),
              champion: season.champion,
              failed: false,
            })),
            catchError(() => of({ label: season.label, users: [] as UserPicks[], complete: false, failed: true })),
          ),
        ),
      ),
  });

  protected readonly userPicks = computed(() => {
    const csv = this.sheet.hasValue() ? this.sheet.value() : '';
    return parsePicks(csv).sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  });

  protected readonly bracket = computed(() => buildBracket(this.userPicks()));

  protected readonly seasonRanks = computed(() =>
    competitionRanks(this.userPicks(), (a, b) => a.wins === b.wins && a.losses === b.losses),
  );

  protected readonly comparing = computed(() => this.userPicks().some(u => u.row === this.selectedRow()));

  protected readonly differences = computed(() => {
    const selected = this.userPicks().find(u => u.row === this.selectedRow());
    return new Map(this.userPicks().map(u => [u.row, selected ? countDifferences(u, selected) : 0]));
  });

  protected readonly allTime = computed(() => allTimeRecords(this.allSheets.value() ?? []));

  protected readonly allTimeRanks = computed(() =>
    competitionRanks(
      this.allTime(),
      (a: PlayerRecord, b: PlayerRecord) => a.titles === b.titles && a.wins === b.wins && a.losses === b.losses,
    ),
  );

  protected readonly failedSeasons = computed(() =>
    (this.allSheets.value() ?? []).filter(s => s.failed).map(s => s.label),
  );

  constructor() {
    // Bring a season picked from the URL into view on the horizontally scrolling rail.
    afterNextRender(() => {
      this.host.nativeElement
        .querySelector('.ticket[aria-pressed="true"]')
        ?.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
  }

  ngOnInit(): void {
    if (this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates.subscribe(event => {
        if (event.type !== 'VERSION_READY') {
          return;
        }
        const snackBarRef = this.snackBar.open('Newer version of the app is available', 'Refresh');
        snackBarRef.onAction().subscribe(() => location.reload());
      });
    }
  }

  protected onVisibilityChange(): void {
    if (document.hidden) {
      return;
    }
    if (this.view() === ALL_TIME) {
      this.allSheets.reload();
    } else {
      this.sheet.reload();
    }
  }

  protected selectView(view: View): void {
    this.selectedRow.set(null);
    this.expandedRow.set(null);
    this.expandedPlayer.set(null);
    this.view.set(view);
    const url = new URL(location.href);
    if (view === SEASONS[0]) {
      url.searchParams.delete('season');
    } else {
      url.searchParams.set('season', view === ALL_TIME ? ALL_TIME : view.label);
    }
    history.replaceState(null, '', url);
  }

  protected selectCompare(value: string): void {
    this.selectedRow.set(value ? Number(value) : null);
  }

  protected toggleExpanded(user: UserPicks): void {
    this.expandedRow.update(row => (row === user.row ? null : user.row));
  }

  protected toggleExpandedPlayer(key: string): void {
    this.expandedPlayer.update(current => (current === key ? null : key));
  }

  protected pickFor(user: UserPicks, col: number): PickData | undefined {
    return user.picks.find(p => p.col === col);
  }

  /** The pick without its "(W)"/"(L)" marker, which the stamp already shows. */
  protected pickLabel(pick: string): string {
    return pick.replace(/\s*\((W|L)\)\s*/g, ' ').trim() || '—';
  }

  /** Baseball-style percentage, e.g. ".584". */
  protected pct(value: number): string {
    return value.toFixed(3).replace(/^0/, '');
  }
}

/** 1, 2, 2, 4 style ranks for an already sorted list. */
function competitionRanks<T>(items: T[], tied: (a: T, b: T) => boolean): number[] {
  const ranks: number[] = [];
  items.forEach((item, i) => ranks.push(i > 0 && tied(items[i - 1], item) ? ranks[i - 1] : i + 1));
  return ranks;
}

function viewFromUrl(): View {
  const label = new URLSearchParams(location.search).get('season');
  if (label === ALL_TIME) {
    return ALL_TIME;
  }
  return SEASONS.find(s => s.label === label) ?? SEASONS[0];
}
