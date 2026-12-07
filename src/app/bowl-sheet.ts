import { PickData, UserPicks } from './dtos/user-picks';
import { Season } from './seasons';

/** CSV export of a sheet shared as "Anyone with the link can view". */
export function sheetCsvUrl(season: Season): string {
  const gid = season.gid ? `&gid=${season.gid}` : '';
  return `https://docs.google.com/spreadsheets/d/${season.sheetId}/export?format=csv${gid}`;
}

export function parsePicks(csv: string): UserPicks[] {
  const rows = parseCsv(csv);
  const gridHeader = rows.findIndex(cells => /^bowl games$/i.test(cells[0]?.trim() ?? ''));
  return gridHeader >= 0 ? parseBowlGrid(rows, gridHeader) : parseFormResponses(rows);
}

/**
 * Google Form responses layout (2018 on): a header row of bowl names, one row per user,
 * and picks marked "(W)" or "(L)" once a game is decided.
 */
function parseFormResponses([headerRow = [], ...rows]: string[][]): UserPicks[] {
  // Newer sheets put the kickoff time on a second line of the header.
  const headers = headerRow.map(h => {
    const [bowl = '', ...rest] = h.trim().split(/\r?\n/);
    return { bowl: bowl.trim(), detail: rest.join(' ').trim() || undefined };
  });
  const findCol = (pattern: RegExp) => headers.findIndex(h => pattern.test(h.bowl));
  const foundNameCol = findCol(/^name$/i);
  const nameCol = foundNameCol >= 0 ? foundNameCol : 1;
  // Sheets without (W)/(L) marks (2018) only have a "W-L" record column.
  const recordCol = findCol(/^record$/i);
  const ignoredCol = (h: string) => !h || /^(timestamp|email address|record)$/i.test(h);

  return rows
    .map((cells, i): UserPicks | null => {
      const name = cells[nameCol]?.trim();
      if (!name) {
        return null;
      }
      const picks: PickData[] = [];
      headers.forEach(({ bowl, detail }, col) => {
        if (col === nameCol || ignoredCol(bowl)) {
          return;
        }
        const pick = (cells[col] ?? '').trim();
        picks.push({
          bowl,
          detail,
          col,
          pick,
          win: pick.includes('(W)'),
          loss: pick.includes('(L)'),
          tiebreaker: /tie[\s-]?break/i.test(bowl),
        });
      });
      const record = cells[recordCol]?.match(RECORD);
      return {
        row: i + 2,
        name,
        picks,
        wins: record ? Number(record[1]) : picks.filter(p => p.win).length,
        losses: record ? Number(record[2]) : picks.filter(p => p.loss).length,
      };
    })
    .filter(user => user !== null);
}

/**
 * Hand-built layout (2012-2014): a "Bowl Games" row of user names across the top, a "Record" row,
 * then a block per bowl of name, optional date, and "team A, team B, picks..." rows.
 * Results aren't marked per pick, so totals come from the Record row.
 */
function parseBowlGrid(rows: string[][], headerIndex: number): UserPicks[] {
  const users = rows[headerIndex]
    .map((name, col): UserPicks | null =>
      col >= 2 && name.trim() ? { row: col, name: name.trim(), picks: [], wins: 0, losses: 0 } : null,
    )
    .filter(user => user !== null);
  let bowl: string | undefined;
  let date: string | undefined;

  rows.slice(headerIndex + 1).forEach((cells, i) => {
    const [first = '', second = ''] = cells.map(c => c.trim());
    const userCells = users.map(u => (cells[u.row] ?? '').trim());
    if (/^record:?$/i.test(first)) {
      users.forEach((u, j) => {
        const record = userCells[j].match(RECORD);
        u.wins = record ? Number(record[1]) : 0;
        u.losses = record ? Number(record[2]) : 0;
      });
    } else if (/^team record/i.test(first)) {
      return;
    } else if (!second && isScoreRow(userCells)) {
      users.forEach((u, j) => u.picks.push(gridPick(first || 'Tiebreaker', undefined, i, userCells[j], true)));
    } else if (first && !second) {
      // A bowl's name comes first, then sometimes its date.
      if (bowl === undefined) {
        bowl = first;
      } else {
        date = first;
      }
    } else if (first && second) {
      const detail = [date, `${first} vs ${second}`].filter(Boolean).join(' · ');
      users.forEach((u, j) => u.picks.push(gridPick(bowl ?? 'Bowl', detail, i, userCells[j], false)));
      bowl = undefined;
      date = undefined;
    }
  });

  return users.filter(u => u.picks.some(p => p.pick));
}

function gridPick(bowl: string, detail: string | undefined, col: number, pick: string, tiebreaker: boolean): PickData {
  return { bowl, detail, col, pick, win: false, loss: false, tiebreaker };
}

function isScoreRow(cells: string[]): boolean {
  const filled = cells.filter(Boolean);
  return filled.length > 0 && filled.filter(c => RECORD.test(c)).length > filled.length / 2;
}

const RECORD = /(\d+)\s*-\s*(\d+)/;

/** Number of undecided games where `user` picked differently than `other`. */
export function countDifferences(user: UserPicks, other: UserPicks): number {
  if (user.row === other.row) {
    return 0;
  }
  return user.picks.filter(p => {
    const otherPick = other.picks.find(o => o.col === p.col)?.pick;
    return !p.tiebreaker && !p.win && !p.loss && p.pick !== otherPick;
  }).length;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}
