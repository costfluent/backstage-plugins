/**
 * The answer `GET /entity/:namespace/:kind/:name` gives the card. Amounts are the Public API's
 * decimal strings, never floats, each with its currency. The frontend package keeps the same shape in
 * its `src/api/types.ts`, which `fixtures/contract.ts` holds to this one, and both packages' tests
 * read `fixtures/entity-cost.json`. Type
 * aliases rather than interfaces, so an answer is a JSON value the cache stores as it is.
 */
export type EntityCost = {
  scope: EntityCostScope;
  /** The window the total and the chart cover, inclusive. */
  window: DateWindow;
  /** The days the change compares against; null when there is none. */
  previousWindow: DateWindow | null;
  /**
   * The window's last day the change counts, its last settled day, when its last days are still
   * arriving; null when the change compares the whole window.
   */
  comparedThrough: string | null;
  total: Amount | null;
  /** Each currency's total, for a scope whose costs are in several and have no one total. */
  totalsByCurrency: Amount[];
  change: { amount: string | null; percent: number | null };
  /** The latest day every connection the scope reads has committed data for, as the API states it. */
  dataThrough: string | null;
  /**
   * The last day whose cost has settled, as the API states it; a day after it is still arriving and
   * can still change, so it is no drop in spend.
   */
  settledThrough: string | null;
  daily: DailyCost[];
  /** The AI models whose cost moved most between the two windows, largest change first. */
  models: ModelChange[];
  unitCost: UnitCost | null;
  owner: Owner | null;
  note: Note | null;
  /** The console page that shows the same scope. */
  consoleUrl: string;
};

export type EntityCostScope =
  | { kind: 'segment'; segmentId: string }
  | { kind: 'costReport'; costReportId: string }
  | { kind: 'tag'; key: string; value: string };

export type DateWindow = {
  startDate: string;
  endDate: string;
};

export type Amount = {
  amount: string;
  currency: string;
};

export type DailyCost = {
  date: string;
  cost: string;
  currency: string;
};

export type ModelChange = {
  model: string;
  currency: string;
  current: string;
  previous: string;
  change: string;
};

export type UnitCost = {
  name: string;
  unit: string;
  average: string | null;
  currency: string | null;
  scale: number;
};

export type Owner = {
  segment: string;
  team: string | null;
  product: string;
  costCentre: string;
};

export type Note = {
  date: string;
  text: string | null;
  url: string | null;
};
