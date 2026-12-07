import { allTimeRecords, seasonChampions } from './all-time';
import { UserPicks } from './dtos/user-picks';
import { playerKey } from './players';

const user = (name: string, wins: number, losses: number): UserPicks => ({ row: 0, name, picks: [], wins, losses });

describe('playerKey', () => {
  it('ignores case, spacing, punctuation and emoji', () => {
    expect(playerKey('Bee 🐝')).toBe(playerKey('bee'));
    expect(playerKey('Chuck  Nasty!!!!')).toBe(playerKey('Chuck Nasty'));
  });

  it('maps aliases to the same player', () => {
    expect(playerKey('Logitimate')).toBe(playerKey('Logan'));
    expect(playerKey('Logan Livingston')).toBe(playerKey('Logan'));
  });
});

describe('allTimeRecords', () => {
  const records = allTimeRecords([
    { label: '2025-26', users: [user('Logan', 30, 17), user('derek', 28, 19)], complete: true },
    { label: '2023-24', users: [user('Logitimate', 27, 16), user('Derek', 32, 11)], complete: true },
  ]);

  it('totals each player across seasons under their most recent or mapped name', () => {
    expect(records.map(r => [r.name, r.wins, r.losses, r.seasons.length])).toEqual([
      ['derek', 60, 30, 2],
      ['Logan', 57, 33, 2],
    ]);
  });

  it('keeps the name used each season', () => {
    expect(records[1].seasons.map(s => s.name)).toEqual(['Logan', 'Logitimate']);
  });

  it('leaves out hidden players', () => {
    const withHidden = allTimeRecords([
      { label: '2013-14', users: [user('Mrs. Val', 20, 15), user('Bee', 21, 14)], complete: true },
    ]);
    expect(withHidden.map(r => r.name)).toEqual(['Bee']);
  });

  it('counts season wins', () => {
    expect(records.map(r => r.titles)).toEqual([1, 1]);
    expect(records[1].seasons.map(s => s.champion)).toEqual([true, false]);
  });

  it("doesn't give a hidden winner's title to the runner-up", () => {
    const [bee] = allTimeRecords([
      { label: '2012-13', users: [user('Mrs. Val', 22, 11), user('Bee', 20, 13)], complete: true },
    ]);
    expect(bee.titles).toBe(0);
  });

  it('computes win percentage', () => {
    expect(records[1].winPct).toBeCloseTo(57 / 90);
  });
});

describe('seasonChampions', () => {
  const tied = [user('Logan', 28, 12), user('Matty Ice', 28, 12), user('Katie', 26, 14)];

  it('breaks ties on wins by fewest losses', () => {
    const users = [user('A', 28, 14), user('B', 28, 12)];
    expect(seasonChampions({ label: 'x', users, complete: true }).map(u => u.name)).toEqual(['B']);
  });

  it('shares the title on an exact tie unless a champion is set', () => {
    expect(seasonChampions({ label: 'x', users: tied, complete: true }).map(u => u.name)).toEqual(['Logan', 'Matty Ice']);
    expect(seasonChampions({ label: 'x', users: tied, complete: true, champion: 'Matty Ice' }).map(u => u.name)).toEqual([
      'Matty Ice',
    ]);
  });

  it('has no champion while the season is in progress', () => {
    expect(seasonChampions({ label: 'x', users: tied, complete: false })).toEqual([]);
  });
});
