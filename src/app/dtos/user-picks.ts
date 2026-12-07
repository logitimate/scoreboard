export interface UserPicks {
  /** Spreadsheet row, unique per user. */
  row: number;
  name: string;
  picks: PickData[];
  wins: number;
  losses: number;
}

export interface PickData {
  col: number;
  pick: string;
  bowl: string;
  /** Kickoff time and/or matchup, when the sheet has them. */
  detail?: string;
  win: boolean;
  loss: boolean;
  tiebreaker: boolean;
}
