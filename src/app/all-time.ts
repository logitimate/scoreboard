import { UserPicks } from './dtos/user-picks';
import { HIDDEN_PLAYERS, mappedName, playerKey } from './players';

export interface SeasonResults {
  label: string;
  users: UserPicks[];
  /** Whether the season is over, so its leader is the champion. */
  complete: boolean;
  /** Winner of a tie for first, if it was settled by the tiebreaker. */
  champion?: string;
}

export interface SeasonRecord {
  season: string;
  /** Name as entered that season. */
  name: string;
  wins: number;
  losses: number;
  champion: boolean;
}

export interface PlayerRecord {
  key: string;
  name: string;
  seasons: SeasonRecord[];
  wins: number;
  losses: number;
  winPct: number;
  /** Seasons won. */
  titles: number;
}

/** Totals each player's record across seasons, ranked by season wins then total wins. Seasons should be newest first. */
export function allTimeRecords(seasons: SeasonResults[]): PlayerRecord[] {
  const players = new Map<string, PlayerRecord>();
  const hidden = new Set(HIDDEN_PLAYERS.map(playerKey));
  for (const season of seasons) {
    // Champions are decided before hiding anyone, so a hidden winner doesn't pass the title down.
    const champions = seasonChampions(season);
    for (const user of season.users) {
      const key = playerKey(user.name);
      if (hidden.has(key)) {
        continue;
      }
      const player = players.get(key) ?? {
        key,
        // Unmapped players go by the name they used most recently.
        name: mappedName(user.name) ?? user.name.trim(),
        seasons: [],
        wins: 0,
        losses: 0,
        winPct: 0,
        titles: 0,
      };
      const champion = champions.includes(user);
      player.seasons.push({ season: season.label, name: user.name.trim(), wins: user.wins, losses: user.losses, champion });
      player.wins += user.wins;
      player.losses += user.losses;
      player.titles += champion ? 1 : 0;
      players.set(key, player);
    }
  }
  return [...players.values()]
    .map(p => ({ ...p, winPct: p.wins + p.losses ? p.wins / (p.wins + p.losses) : 0 }))
    .sort((a, b) => b.titles - a.titles || b.wins - a.wins || b.winPct - a.winPct);
}

/** Most wins, then fewest losses. Players still tied share the title unless `champion` says otherwise. */
export function seasonChampions({ users, complete, champion }: SeasonResults): UserPicks[] {
  if (!complete || !users.length) {
    return [];
  }
  const best = users.reduce((a, b) => (b.wins > a.wins || (b.wins === a.wins && b.losses < a.losses) ? b : a));
  const leaders = users.filter(u => u.wins === best.wins && u.losses === best.losses);
  const tiebreakWinner = champion ? leaders.filter(u => playerKey(u.name) === playerKey(champion)) : [];
  return tiebreakWinner.length ? tiebreakWinner : leaders;
}

/** Every game has a result. Seasons from sheets that never marked results can't be checked this way. */
export function allGamesDecided(users: UserPicks[]): boolean {
  return users.length > 0 && users.every(u => u.picks.every(p => p.tiebreaker || p.win || p.loss));
}
