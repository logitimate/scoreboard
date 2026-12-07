import { buildBracket } from './bracket';
import { parsePicks } from './bowl-sheet';

// Trimmed from the 2025-26 sheet: first-round games sit next to the quarterfinal they feed,
// except that nobody picked against Georgia, so the Sugar Bowl's feeder has to come from position.
const twelveTeam = [
  'Timestamp,Name,Cure Bowl,CFP FIRST ROUND GAME,ROSE BOWL (CFP Quarterfinal),CFP FIRST ROUND GAME,COTTON BOWL (CFP Quarterfinal),' +
    'CFP FIRST ROUND GAME,SUGAR BOWL (CFP Quarterfinal),CFP FIRST ROUND GAME,ORANGE BOWL (CFP Quarterfinal),' +
    'FIESTA BOWL (CFP Semifinal),PEACH BOWL (CFP Semifinal),NATIONAL CHAMPIONSHIP,Tie Breaker (Final Score)',
  '1,A,Ohio,Alabama,Indiana,Miami,Ohio State,Ole Miss,Georgia,Oregon,Oregon,Georgia,Indiana,Georgia,30-20',
  '1,B,Ohio,Oklahoma,Alabama,Texas A&M,Texas A&M,Tulane,Georgia,James Madison,Texas Tech,Ohio State,Alabama,Alabama,28-21',
].join('\n');

describe('buildBracket', () => {
  it('lays out a 12-team playoff', () => {
    const rounds = buildBracket(parsePicks(twelveTeam))!;
    expect(rounds.map(r => [r.name, r.games.map(g => g.bowl), r.feedsPair])).toEqual([
      ['First Round', ['First Round', 'First Round', 'First Round', 'First Round'], false],
      ['Quarterfinals', ['COTTON BOWL', 'SUGAR BOWL', 'ROSE BOWL', 'ORANGE BOWL'], true],
      ['Semifinals', ['FIESTA BOWL', 'PEACH BOWL'], true],
      ['Championship', ['NATIONAL CHAMPIONSHIP'], false],
    ]);
  });

  it('orders each round so games line up with the game they feed', () => {
    const [first, quarters, semis] = buildBracket(parsePicks(twelveTeam))!;
    // Fiesta (col 11) got Georgia and Ohio State picks, so it's fed by Cotton (6) and Sugar (8);
    // Peach (12) gets Rose (4) and Orange (10). Each quarterfinal's first-round game sits beside it.
    expect(semis.games.map(g => g.col)).toEqual([11, 12]);
    expect(quarters.games.map(g => g.col)).toEqual([6, 8, 4, 10]);
    expect(first.games.map(g => g.col)).toEqual([5, 7, 3, 9]);
  });

  it('matches a short team name to a longer spelling', () => {
    const lsu = parsePicks(
      [
        'Timestamp,Name,Peach Bowl,Fiesta Bowl,Sun Bowl,National Champion',
        '1,A,Louisiana State University (LSU) (W),Clemson (W),Utah,LSU (W)',
        '1,B,Oklahoma (L),Ohio State (L),Utah,Clemson (L)',
      ].join('\n'),
    );
    expect(buildBracket(lsu)![0].games.map(g => g.bowl)).toEqual(['Peach Bowl', 'Fiesta Bowl']);
  });

  it('falls back to the nearest New Year\'s Six bowl when everyone picked the same champion', () => {
    const sameChampion = parsePicks(
      [
        'Timestamp,Name,Rose Bowl,Cotton Bowl,Orange Bowl,Championship Game',
        '1,A,Ohio State,Clemson,Alabama,Alabama',
        '1,B,Washington,Notre Dame,Alabama,Alabama',
      ].join('\n'),
    );
    expect(buildBracket(sameChampion)![0].games.map(g => g.bowl)).toEqual(['Cotton Bowl', 'Orange Bowl']);
  });

  it('finds unlabeled semifinals in a 4-team playoff', () => {
    const fourTeam = parsePicks(
      [
        'Timestamp,Name,Sun Bowl,Peach Bowl,Fiesta Bowl,National Champion',
        '1,A,Utah,LSU (W),Clemson (W),LSU (W)',
        '1,B,Utah,Oklahoma (L),Ohio State (L),Ohio State (L)',
      ].join('\n'),
    );
    expect(buildBracket(fourTeam)!.map(r => r.games.map(g => g.bowl))).toEqual([
      ['Peach Bowl', 'Fiesta Bowl'],
      ['National Champion'],
    ]);
  });

  it('has no bracket for a lone title game', () => {
    const bcs = parsePicks(['Timestamp,Name,Rose Bowl,BCS Title Game', '1,A,Stanford,Auburn', '1,B,Michigan St,Auburn'].join('\n'));
    expect(buildBracket(bcs)).toBeNull();
  });
});
