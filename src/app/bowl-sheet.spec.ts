import { countDifferences, parsePicks, sheetCsvUrl } from './bowl-sheet';

const csv = [
  '"Timestamp ","Name ","Bahamas Bowl ","Frisco Bowl ","Final Score (Tiebreaker) "',
  '"12/18/2019 16:31:15","Bee","Buffalo (W)","Utah State (L)","31-24"',
  '"12/18/2019 17:00:00","Al","Charlotte (L)","Kent State, OH","28-21"',
  '"12/18/2019 18:00:00","Jo","Buffalo (W)","Utah State","28-21"',
  '',
].join('\r\n');

describe('parsePicks', () => {
  const users = parsePicks(csv);

  it('creates one user per row, skipping the timestamp and name columns', () => {
    expect(users.map(u => u.name)).toEqual(['Bee', 'Al', 'Jo']);
    expect(users[0].picks.map(p => p.bowl)).toEqual(['Bahamas Bowl', 'Frisco Bowl', 'Final Score (Tiebreaker)']);
  });

  it('counts wins and losses from (W) and (L) markers', () => {
    expect(users[0]).toMatchObject({ wins: 1, losses: 1 });
    expect(users[1]).toMatchObject({ wins: 0, losses: 1 });
  });

  it('handles quoted commas', () => {
    expect(users[1].picks[1].pick).toBe('Kent State, OH');
  });

  it('flags the tiebreaker column', () => {
    expect(users[0].picks.map(p => p.tiebreaker)).toEqual([false, false, true]);
  });
});

describe('parsePicks with other sheet layouts', () => {
  it('splits kickoff times out of multi-line headers', () => {
    const users = parsePicks('Timestamp,Name,"CURE BOWL \nDec 13 (Sat) 12:00 PM",Tie Breaker (Final Score)\n1/1,Bee,(W)Ohio,31-24');
    expect(users[0].picks[0]).toMatchObject({ bowl: 'CURE BOWL', detail: 'Dec 13 (Sat) 12:00 PM', win: true });
    expect(users[0].picks[1].tiebreaker).toBe(true);
  });

  it('finds the name column when it comes first and skips blank columns', () => {
    const users = parsePicks('Name,Timestamp,Cure Bowl,,Rose Bowl\nAl,1/1,Ohio (W),,Utah (L)');
    expect(users[0].name).toBe('Al');
    expect(users[0].picks.map(p => p.bowl)).toEqual(['Cure Bowl', 'Rose Bowl']);
  });

  it('uses the Record column when picks have no results marked', () => {
    const users = parsePicks('Timestamp,Name,Record,Cure Bowl\n1/1,Al,19-18,Ohio');
    expect(users[0]).toMatchObject({ wins: 19, losses: 18 });
    expect(users[0].picks.map(p => p.bowl)).toEqual(['Cure Bowl']);
  });
});

describe('parsePicks with the 2012-2014 bowl grid layout', () => {
  const grid = [
    ',,Livingston Bowl Pick Invitational,,',
    'Bowl Games,,Logan,Erika,Darrell',
    "Record:,,20 - 19,24-15',",
    'Team Record:,,43  - 35,49 - 29,',
    'New Orleans Bowl,,,,"Winner Winner"',
    'Saturday December 20th,,,,',
    'Nevada,UL-Lafayette,Nevada,ULL,',
    ',,,,',
    'Las Vegas Bowl,,,,',
    'Utah,Colorado St,Utah,Utah,',
    ',,,,',
    'Score Prediction,,32-20,27-24,',
  ].join('\n');
  const users = parsePicks(grid);

  it('reads users across the top and drops ones with no picks', () => {
    expect(users.map(u => u.name)).toEqual(['Logan', 'Erika']);
  });

  it('takes wins and losses from the Record row', () => {
    expect(users[1]).toMatchObject({ wins: 24, losses: 15 });
  });

  it('reads a block per bowl with its date and matchup', () => {
    expect(users[1].picks.map(p => [p.bowl, p.detail, p.pick, p.tiebreaker])).toEqual([
      ['New Orleans Bowl', 'Saturday December 20th · Nevada vs UL-Lafayette', 'ULL', false],
      ['Las Vegas Bowl', 'Utah vs Colorado St', 'Utah', false],
      ['Score Prediction', undefined, '27-24', true],
    ]);
  });

  it('matches games between users for differences', () => {
    expect(countDifferences(users[0], users[1])).toBe(1);
  });
});

describe('countDifferences', () => {
  const [bee, al, jo] = parsePicks(csv);

  it('counts only undecided, non-tiebreaker games', () => {
    expect(countDifferences(al, jo)).toBe(1);
    expect(countDifferences(jo, al)).toBe(1);
    expect(countDifferences(bee, jo)).toBe(0);
  });

  it('is zero against yourself', () => {
    expect(countDifferences(al, al)).toBe(0);
  });
});

describe('sheetCsvUrl', () => {
  it('includes the tab gid when set', () => {
    expect(sheetCsvUrl({ label: 'x', sheetId: 'abc', gid: '42' })).toBe(
      'https://docs.google.com/spreadsheets/d/abc/export?format=csv&gid=42',
    );
    expect(sheetCsvUrl({ label: 'x', sheetId: 'abc' })).toBe(
      'https://docs.google.com/spreadsheets/d/abc/export?format=csv',
    );
  });
});
