import { PickData, UserPicks } from './dtos/user-picks';

export interface BracketGame {
  col: number;
  bowl: string;
  date?: string;
}

export interface BracketRound {
  name: string;
  games: BracketGame[];
  /** Whether each game in the next round is fed by two games of this round (otherwise one). */
  feedsPair: boolean;
}

interface Node {
  game: PickData;
  feeders: Node[];
}

const ROUND_NAMES = ['Championship', 'Semifinals', 'Quarterfinals', 'First Round'];

/**
 * Lays out the playoff games of a season as a bracket. Sheets don't say which game feeds which,
 * so links are inferred from the teams people picked: a later game whose picks include an earlier
 * game's teams is where that game's winner went. Returns null when there's no playoff to show.
 */
export function buildBracket(users: UserPicks[]): BracketRound[] | null {
  const games = users[0]?.picks.filter(p => !p.tiebreaker) ?? [];
  const final = [...games].reverse().find(g => /national champ|championship|title game/i.test(g.bowl));
  if (!final) {
    return null;
  }
  const others = games.filter(g => g !== final);
  const teams = new Map(games.map(g => [g.col, pickedTeams(users, g.col)]));

  const firstRound = others.filter(g => /first round/i.test(g.bowl));
  const quarters = others.filter(g => /quarterfinal/i.test(g.bowl));
  const semis = others.filter(g => /semifinal/i.test(g.bowl));
  const semifinals = semis.length === 2 ? semis : inferSemis(users, others, teams.get(final.col)!);
  if (!semifinals) {
    return null;
  }

  const quarterNodes =
    quarters.length === 4
      ? link(
          quarters,
          firstRound.length === 4 ? firstRound.map(g => ({ game: g, feeders: [] })) : [],
          1,
          users,
          teams,
        )
      : [];
  const semiNodes = link(semifinals, quarterNodes, 2, users, teams);
  const [finalNode] = link([final], semiNodes, 2, users, teams);

  const rounds: Node[][] = [[finalNode]];
  while (rounds[0].some(n => n.feeders.length)) {
    rounds.unshift(rounds[0].flatMap(n => n.feeders));
  }
  return rounds.map((nodes, i) => ({
    name: ROUND_NAMES[rounds.length - 1 - i],
    games: nodes.map(({ game }) => ({ col: game.col, bowl: shortBowlName(game.bowl), date: game.detail })),
    feedsPair: i < rounds.length - 1 && rounds[i + 1][0].feeders.length === 2,
  }));
}

/**
 * Gives each target game its feeders, preferring the strongest pick overlap. Teams picked in a
 * feeder count toward its target, so later rounds can be linked the same way.
 */
function link(
  targets: PickData[],
  feeders: Node[],
  perTarget: number,
  users: UserPicks[],
  teams: Map<number, Set<string>>,
): Node[] {
  const nodes = targets.map(game => ({ game, feeders: [] as Node[] }));
  const pairs = nodes.flatMap(target =>
    feeders.map(feeder => ({
      target,
      feeder,
      score: users.filter(u => includesTeam(teams.get(feeder.game.col)!, pickOf(u, target.game.col))).length,
    })),
  );
  // Strongest overlap first; columns sit near the game they feed when there's no overlap to go on.
  pairs.sort(
    (a, b) =>
      b.score - a.score ||
      Math.abs(a.target.game.col - a.feeder.game.col) - Math.abs(b.target.game.col - b.feeder.game.col),
  );
  const assigned = new Set<Node>();
  for (const { target, feeder } of pairs) {
    if (!assigned.has(feeder) && target.feeders.length < perTarget) {
      target.feeders.push(feeder);
      assigned.add(feeder);
    }
  }
  for (const target of nodes) {
    target.feeders.sort((a, b) => a.game.col - b.game.col);
    const targetTeams = teams.get(target.game.col)!;
    target.feeders.forEach(f => teams.get(f.game.col)!.forEach(t => targetTeams.add(t)));
  }
  return nodes;
}

/**
 * Older sheets don't label semifinals: they're the games featuring teams picked to win it all.
 * When everyone picked the same champion only one turns up, so the other is the nearest
 * New Year's Six bowl, which is where the semifinals rotate.
 */
function inferSemis(users: UserPicks[], games: PickData[], finalTeams: Set<string>): PickData[] | null {
  const found = games
    .map(game => ({ game, score: users.filter(u => includesTeam(finalTeams, pickOf(u, game.col))).length }))
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(s => s.game);
  if (found.length === 1) {
    const [semi] = found;
    const nearest = games
      .filter(g => g !== semi && /\b(rose|sugar|orange|cotton|fiesta|peach)\b/i.test(g.bowl))
      .sort((a, b) => Math.abs(a.col - semi.col) - Math.abs(b.col - semi.col))[0];
    if (nearest) {
      found.push(nearest);
    }
  }
  return found.length === 2 ? found.sort((a, b) => a.col - b.col) : null;
}

/** Whether a pick names one of the teams. */
function includesTeam(teams: Set<string>, pick: string): boolean {
  return teamAliases(pick).some(alias => teams.has(alias));
}

function pickedTeams(users: UserPicks[], col: number): Set<string> {
  return new Set(users.flatMap(u => teamAliases(pickOf(u, col))));
}

/** "Louisiana State University (LSU)" can be matched as written, without the parentheses, or as "LSU". */
function teamAliases(pick: string): string[] {
  const withoutResult = pick.replace(/\((W|L)\)/g, '');
  const abbreviations = [...withoutResult.matchAll(/\(([^)]+)\)/g)].map(m => m[1]);
  return [withoutResult, withoutResult.replace(/\([^)]*\)/g, ''), ...abbreviations].map(teamKey).filter(Boolean);
}

function pickOf(user: UserPicks, col: number): string {
  return user.picks.find(p => p.col === col)?.pick ?? '';
}

export function teamKey(pick: string): string {
  return pick
    .replace(/\((W|L)\)/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function shortBowlName(bowl: string): string {
  if (/first round/i.test(bowl)) {
    return 'First Round';
  }
  return bowl
    .replace(/\s*\((cfp )?(quarterfinal|semifinal)\)/i, '')
    .replace(/\s+presented by .*/i, '')
    .trim();
}
