/**
 * Display name → other names the same person has entered over the years. Names that differ only
 * by case, spacing, punctuation or emoji ("derek", "Bee 🐝") already match without an entry here.
 */
export const PLAYER_ALIASES: Record<string, string[]> = {
  Logan: ['Logitimate', 'Logan Livingston'],
  Bee: ['BEE LIVINGSTON', 'BEE (The bowl pick winner) LIVINGSTON'],
  Charlie: [
    'Chuck Nasty',
    'Charles B. Nasty',
    'Charles S. Nasty',
    'Charles S. Livingston',
    'The Notorious C.S.L.',
  ],
  Kodi: ['Kodi Liddell'],
  Diego: ['Diego Traviezo', 'Diegogogo', 'Diegogogogogo'],
  Kellie: ['Kellie Spilman', 'Kellie S'],
  'Matt Beshears': [
    'Matt',
    'Matty Ice',
    'Woo Pig Fooie (Matt)',
    'Late to the Party',
    'The Transfer Portal',
    'Fuck it Burks down there somewhere!',
  ],
  'Katie Muzzio': ['Kathryn Muzzio', 'Katie'],
  'Alex Kassouf': ['Alex'],
  'Parker K': ['Parker'],
};

/** Left out of the all-time records. */
export const HIDDEN_PLAYERS = [
  'Erika',
  'Mrs. Val',
  'Valerie',
  'Valerie Beshears',
  'Mr. Allen',
  'Allen',
  'Big Al',
  'Katie W',
  'Leslie Warford',
  'Kellie',
  'The Original Katie (W)',
];

const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

const aliasToPlayer = new Map(
  Object.entries(PLAYER_ALIASES).flatMap(([player, aliases]) =>
    [player, ...aliases].map(alias => [normalize(alias), player] as const),
  ),
);

/** Same key for every name one person has used. */
export function playerKey(name: string): string {
  const key = normalize(name);
  const player = aliasToPlayer.get(key);
  return player ? normalize(player) : key;
}

/** The display name from PLAYER_ALIASES, if the name belongs to a mapped player. */
export function mappedName(name: string): string | undefined {
  return aliasToPlayer.get(normalize(name));
}
