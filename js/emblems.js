// Engraved navigation marks. The 32-unit grid also works at phone scale.
{
const marks = {
  adv: 'M16 30V3m-4 6 4-7 4 7M16 24C13 11 3 20 2 6m14 18c3-13 13-4 14-18M4 13l5 1-1-9m20 8-5 1 1-9M16 28l-5-4m5 4 5-4',
  map: 'M3 7l9-4 9 4 8-4v22l-8 4-9-4-9 4zM12 3v9m0 9v4m9-18v4m0 9v9M6 21l3-4 5 1 5-4 6 1M23 12l5 5m0-5-5 5',
  chr: 'M5 15Q5 5 16 3q11 2 11 12l-2 2v8l-6 4v-9l5-4-8 2-8-2 5 4v9l-6-4v-8zM16 3v11M6 12l10 2 10-2M16 20v6',
  bags: 'M5 10h22l2 16-3 2H6l-3-2zM10 10V7q0-4 6-4t6 4v3M4 14l12 6 12-6M13 18v5h6v-5M9 18v9m14-9v9',
  mkt: 'M16 2v25m-5 2h10M4 10l12-4 12 4M8 9l-6 12h12L8 9m16 0-6 12h12L24 9M2 21q6 8 12 0m4 0q6 8 12 0M13 6l3-3 3 3-3 3z',
  soc: 'M9 29v-4q0-4 7-6 7 2 7 6v4zM12 12q0-5 4-5t4 5q0 5-4 5t-4-5M9 7Q8 4 6 5q-4 2-2 7l3 3 2-2M7 17q-5 1-5 5v3h4M23 7q1-3 3-2 4 2 2 7l-3 3-2-2m2 4q5 1 5 5v3h-4',
  dung: 'M3 28V14Q3 6 16 2q13 4 13 12v14zM9 28V15q0-4 7-7 7 3 7 7v13M13 3l1 6m5-6-1 6M4 10l5 3m19-3-5 3M3 19h6m14 0h6M12 28v-4h8v4m-6-4v-4h4v4',
  raid: 'M5 27l8-8m6-6 9-10-6 2-6 6M4 3l6 2 15 17-3 3L6 10zM18 25l7-7M7 18l7 7m9-1 5 5M4 24l5 5m14 0 5-5M16 3v3',
  camp: 'M3 29l25-6M4 23l25 6M11 21C2 15 11 11 10 6q4 2 4 6 5-5 3-11c9 6 4 11 6 13l3-4q2 8-5 11M15 21q-3-3 2-8 4 6 1 8',
  log: 'M4 6q0-3 4-3h18v22H8q-4 0-4 3zM4 28q0 2 4 2h19m-2-5v5M9 3v22m4-16h9m-9 5h7m-7 5h5'
};
globalThis.WI.emblem = key => Object.hasOwn(marks,key) ?
  `<svg viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${marks[key]}"/></svg>` : '';
}
