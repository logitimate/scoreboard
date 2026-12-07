export interface Season {
  label: string;
  sheetId: string;
  /** Tab id from the sheet URL (`#gid=...`). Omit to use the first tab. */
  gid?: string;
  /** Season winner when the final standings are tied, as decided by the tiebreaker. */
  champion?: string;
}

/** Newest first; the first entry is the default season. Add a new entry each year. */
export const SEASONS: Season[] = [
  { label: '2026-27', sheetId: '1wavTEiN8uw1PiOzYXUI_8YNxcafuAgRFSG3lyvZ1JaM', gid: '1699582074' },
  { label: '2025-26', sheetId: '11npBIlQaH8GhotqIoL7OXMWMcWhKcJvKbRVWt5kNb68', gid: '1949904483' },
  { label: '2024-25', sheetId: '1DF9-xAcDVClECrSxgdboqk90nJO9cbT0OpU84Nguoms', gid: '109762110' },
  { label: '2023-24', sheetId: '11Vl5ra1wCLvW7EFIBzgqTC_76Q5JW4F4u_WPI-6Gr64', gid: '1523470083' },
  { label: '2022-23', sheetId: '1e0rZAfFB4Yf9Bc16gcNMWoYcHaJhNJUA0BEyB2P1hrw', gid: '452391042', champion: 'Kellie Spilman' },
  { label: '2021-22', sheetId: '1HYk8SrH1Rpqs9mV1GbEVF9z7RxisnVOrkX5jlsfa1HY', gid: '1995020780' },
  { label: '2019-20', sheetId: '1cKx_J-bW6X98RQOeM-YwNLmItDNXaSSC77NX57prLbA', gid: '1405057253', champion: 'Logan' },
  { label: '2018-19', sheetId: '1h5k7UNcKVo6Pf06fkzxhJ14eviPKQEzYtnA-GKNgcaw', gid: '813136041' },
  { label: '2014-15', sheetId: '1HUhabQBtXOaaSUsK7_IuwMV_EA2WDwiSjpjpMSqXCa4', gid: '0' },
  { label: '2013-14', sheetId: '1hfF6TLYOiG5jLEwcXBSIgLNAZ4o02SaS4xV4RkUDvx8', gid: '0' },
  { label: '2012-13', sheetId: '1TW3uR4d0iDAm78Re4XFUivVsii0g-aOB-aBUbld9m3o', gid: '0' },
];
