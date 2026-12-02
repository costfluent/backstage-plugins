import type { components } from '@costfluent/sdk';

import type { CostfluentScope } from './annotations';
import {
  compareMagnitudeDescending,
  subtractDecimals,
  sumDecimals,
} from './decimal';
import type { Costfluent } from './sdk';
import type {
  Amount,
  DailyCost,
  DateWindow,
  EntityCost,
  ModelChange,
  Note,
  Owner,
} from './types';

type CostDataPoint = components['schemas']['CostDataPoint'];
type CostReportData = components['schemas']['CostReportDataResponse'];
type Annotation = components['schemas']['AnnotationResponse'];

export const WINDOW_DAYS = 30;
/** The tag key ingestion derives an AI model's name into. */
export const MODEL_TAG_KEY = 'ai:model';
export const MAX_MODELS = 3;
const DAY_GRANULARITY = 'day';
const COST_PAGE_LIMIT = 5000;
const LIST_PAGE_LIMIT = 100;
const MODEL_GROUP = `tag:${MODEL_TAG_KEY}`;
/** A grouped row names its slot by the dimension with a capital first letter and the tag key. */
const MODEL_DIMENSION = `Tag:${MODEL_TAG_KEY}`;
const NEW_REPORT_PATH = '/cost-reports/new';
const DAY_MS = 86_400_000;

export interface FigureWindows {
  current: DateWindow;
  previous: DateWindow;
}

/** A value in the filter language's quotes, a quote inside it written as two. */
export function quoteFilterValue(text: string): string {
  return `'${text.replaceAll("'", "''")}'`;
}

/** The filter text that selects a segment's or a tag's cost. */
export function scopeFilter(
  scope: Exclude<CostfluentScope, { kind: 'costReport' }>,
): string {
  return scope.kind === 'segment'
    ? `costs.segment = ${quoteFilterValue(scope.segmentId)}`
    : `tags->>${quoteFilterValue(scope.key)} = ${quoteFilterValue(
        scope.value,
      )}`;
}

function isoDate(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/**
 * The last 30 days through `today` and the 30 before them, as UTC dates. The summary compares a
 * window with the same-length window just before it, so both reads and the model changes agree.
 */
export function figureWindows(today: Date): FigureWindows {
  const end = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  const start = end - (WINDOW_DAYS - 1) * DAY_MS;
  return {
    current: { startDate: isoDate(start), endDate: isoDate(end) },
    previous: {
      startDate: isoDate(start - WINDOW_DAYS * DAY_MS),
      endDate: isoDate(start - DAY_MS),
    },
  };
}

function byDateThenCurrency(a: DailyCost, b: DailyCost): number {
  return a.date.localeCompare(b.date) || a.currency.localeCompare(b.currency);
}

/**
 * The days a change compares, as the summary compares them: the window through its last settled
 * day, `comparedThrough`, against as many days from the start of the window before. A window whose
 * last days are still arriving would otherwise read flat spend as a fall. Null when no day of the
 * window has settled, so there is no change to show; the whole windows when the API compared them
 * whole.
 */
export function comparableWindows(
  windows: FigureWindows,
  comparedThrough: string | null,
): FigureWindows | null {
  if (comparedThrough === null) {
    return windows;
  }
  if (comparedThrough < windows.current.startDate) {
    return null;
  }
  const currentEnd =
    comparedThrough < windows.current.endDate
      ? comparedThrough
      : windows.current.endDate;
  const days =
    (Date.parse(`${currentEnd}T00:00:00Z`) -
      Date.parse(`${windows.current.startDate}T00:00:00Z`)) /
    DAY_MS;
  const previousEnd = isoDate(
    Date.parse(`${windows.previous.startDate}T00:00:00Z`) + days * DAY_MS,
  );
  return {
    current: { startDate: windows.current.startDate, endDate: currentEnd },
    previous: {
      startDate: windows.previous.startDate,
      endDate:
        previousEnd < windows.previous.endDate
          ? previousEnd
          : windows.previous.endDate,
    },
  };
}

/** The ungrouped daily rows, by date and then currency. */
export function dailyCosts(rows: readonly CostDataPoint[]): DailyCost[] {
  return rows
    .map(row => ({ date: row.date, cost: row.cost, currency: row.currency }))
    .sort(byDateThenCurrency);
}

/**
 * Each AI model's cost in the two windows, which `comparableWindows` gives, from rows grouped by
 * `tag:ai:model` over both, the `MAX_MODELS` that moved most, largest change first. A row without the
 * tag, which groups under an empty value, is no model, and a model whose cost did not change did not
 * move.
 */
export function modelChanges(
  rows: readonly CostDataPoint[],
  windows: FigureWindows,
): ModelChange[] {
  const byModel = new Map<
    string,
    { model: string; currency: string; current: string[]; previous: string[] }
  >();
  for (const row of rows) {
    const model = row.dimensions[MODEL_DIMENSION] ?? '';
    if (model === '') {
      continue;
    }
    const inCurrent =
      row.date >= windows.current.startDate &&
      row.date <= windows.current.endDate;
    const inPrevious =
      row.date >= windows.previous.startDate &&
      row.date <= windows.previous.endDate;
    if (!inCurrent && !inPrevious) {
      continue;
    }
    const key = JSON.stringify([model, row.currency]);
    const entry = byModel.get(key) ?? {
      model,
      currency: row.currency,
      current: [],
      previous: [],
    };
    (inCurrent ? entry.current : entry.previous).push(row.cost);
    byModel.set(key, entry);
  }
  return [...byModel.values()]
    .map(entry => {
      const current = sumDecimals(entry.current);
      const previous = sumDecimals(entry.previous);
      return {
        model: entry.model,
        currency: entry.currency,
        current,
        previous,
        change: subtractDecimals(current, previous),
      };
    })
    .filter(entry => compareMagnitudeDescending(entry.change, '0') !== 0)
    .sort(
      (a, b) =>
        compareMagnitudeDescending(a.change, b.change) ||
        a.model.localeCompare(b.model) ||
        a.currency.localeCompare(b.currency),
    )
    .slice(0, MAX_MODELS);
}

/** A report's series summed per day and currency, the groups of a grouped report together. */
export function reportDailyCosts(data: CostReportData): DailyCost[] {
  const byDay = new Map<
    string,
    { date: string; currency: string; costs: string[] }
  >();
  for (const point of data.series) {
    for (const group of point.groups) {
      const currency = group.currency ?? data.summary.currency ?? '';
      const key = JSON.stringify([point.date, currency]);
      const entry = byDay.get(key) ?? { date: point.date, currency, costs: [] };
      entry.costs.push(group.cost);
      byDay.set(key, entry);
    }
  }
  return [...byDay.values()]
    .map(entry => ({
      date: entry.date,
      currency: entry.currency,
      cost: sumDecimals(entry.costs),
    }))
    .sort(byDateThenCurrency);
}

/** The newest note: the latest date, and of one day the latest written. */
export function latestNote(annotations: readonly Annotation[]): Note | null {
  const newest = [...annotations].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )[0];
  return newest
    ? { date: newest.date, text: newest.text ?? null, url: newest.url ?? null }
    : null;
}

/**
 * A new report of the scope in the console, as the console's router reads its search back: it
 * JSON-parses every value, so the filter, itself a JSON document, is JSON-encoded once more.
 */
export function newReportUrl(
  consoleUrl: string,
  workspaceId: string,
  scope: Exclude<CostfluentScope, { kind: 'costReport' }>,
  window: DateWindow,
): string {
  const clause =
    scope.kind === 'segment'
      ? { field: 'Segment', operator: 'In', values: [scope.segmentId] }
      : {
          field: 'Tag',
          operator: 'In',
          values: [scope.value],
          tagKey: scope.key,
        };
  return `${consoleUrl}${NEW_REPORT_PATH}?${percentEncodedQuery([
    ['ws', workspaceId],
    ['filter', JSON.stringify(JSON.stringify([clause]))],
    ['interval', 'Custom'],
    ['from', window.startDate],
    ['to', window.endDate],
    ['granularity', 'Day'],
  ])}`;
}

/** A query string percent-encoded throughout: the console decodes a `+` as a plus, not a space. */
function percentEncodedQuery(
  pairs: ReadonlyArray<readonly [string, string]>,
): string {
  return pairs
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
}

export function savedReportUrl(
  consoleUrl: string,
  workspaceId: string,
  costReportId: string,
): string {
  return `${consoleUrl}/cost-reports/${encodeURIComponent(
    costReportId,
  )}?${percentEncodedQuery([['ws', workspaceId]])}`;
}

async function collect<Item>(items: AsyncIterable<Item>): Promise<Item[]> {
  const all: Item[] = [];
  for await (const item of items) {
    all.push(item);
  }
  return all;
}

interface TokenContext {
  workspaceId: string;
  consoleUrl: string;
}

/** The token's own workspace, a workspace token's or an organization token's default. */
async function tokenContext(costfluent: Costfluent): Promise<TokenContext> {
  const { data } = await costfluent.client.GET('/v1/me');
  const workspaceId = data?.workspaceId ?? data?.defaultWorkspaceId;
  if (!data || !workspaceId) {
    throw new Error(
      'The Costfluent token names no workspace; create a workspace token',
    );
  }
  return { workspaceId, consoleUrl: data.consoleUrl.replace(/\/+$/, '') };
}

function costRows(
  costfluent: Costfluent,
  query: {
    workspaceId: string;
    filter: string;
    window: DateWindow;
    groupBy?: string[];
  },
): Promise<CostDataPoint[]> {
  return collect(
    costfluent.paginate(querySerializer =>
      costfluent.client.GET('/v1/costs', {
        params: {
          query: {
            workspaceId: query.workspaceId,
            startDate: query.window.startDate,
            endDate: query.window.endDate,
            granularity: DAY_GRANULARITY,
            filter: query.filter,
            groupBy: query.groupBy,
            limit: COST_PAGE_LIMIT,
          },
        },
        querySerializer,
      }),
    ),
  );
}

async function segmentOwner(
  costfluent: Costfluent,
  workspaceId: string,
  segmentId: string,
): Promise<Owner | null> {
  for await (const segment of costfluent.paginate(querySerializer =>
    costfluent.client.GET('/v1/segments', {
      params: { query: { workspaceId, limit: LIST_PAGE_LIMIT } },
      querySerializer,
    }),
  )) {
    if (segment.id === segmentId) {
      return {
        segment: segment.label,
        team: segment.teamName ?? null,
        product: segment.product,
        costCentre: segment.costCentre,
      };
    }
  }
  return null;
}

async function filteredFigures(
  costfluent: Costfluent,
  context: TokenContext,
  scope: Exclude<CostfluentScope, { kind: 'costReport' }>,
  windows: FigureWindows,
): Promise<EntityCost> {
  const filter = scopeFilter(scope);
  const { workspaceId } = context;
  const [summary, daily, modelRows, owner] = await Promise.all([
    costfluent.client
      .GET('/v1/costs/summary', {
        params: {
          query: {
            workspaceId,
            startDate: windows.current.startDate,
            endDate: windows.current.endDate,
            filter,
          },
        },
      })
      .then(response => response.data),
    costRows(costfluent, { workspaceId, filter, window: windows.current }),
    costRows(costfluent, {
      workspaceId,
      filter,
      window: {
        startDate: windows.previous.startDate,
        endDate: windows.current.endDate,
      },
      groupBy: [MODEL_GROUP],
    }),
    scope.kind === 'segment'
      ? segmentOwner(costfluent, workspaceId, scope.segmentId)
      : Promise.resolve(null),
  ]);
  if (!summary) {
    throw new TypeError('the cost summary answered no body');
  }
  const comparedThrough = summary.comparedThrough ?? null;
  const compared = comparableWindows(windows, comparedThrough);
  return {
    scope,
    window: windows.current,
    previousWindow: compared?.previous ?? null,
    comparedThrough,
    total:
      summary.totalCost && summary.currency
        ? { amount: summary.totalCost, currency: summary.currency }
        : null,
    totalsByCurrency: summary.presentation.totalsByCurrency.map(
      (entry): Amount => ({ amount: entry.amount, currency: entry.currency }),
    ),
    change: {
      amount: summary.costChange ?? null,
      percent: summary.costChangePercent ?? null,
    },
    dataThrough: summary.dataThrough ?? null,
    settledThrough: summary.settledThrough ?? null,
    daily: dailyCosts(daily),
    models: compared ? modelChanges(modelRows, compared) : [],
    unitCost: null,
    owner,
    note: null,
    consoleUrl: newReportUrl(
      context.consoleUrl,
      workspaceId,
      scope,
      windows.current,
    ),
  };
}

async function reportFigures(
  costfluent: Costfluent,
  context: TokenContext,
  scope: Extract<CostfluentScope, { kind: 'costReport' }>,
): Promise<EntityCost> {
  const { workspaceId } = context;
  const { data } = await costfluent.client.GET(
    '/v1/cost-reports/{costReportId}/data',
    {
      params: {
        path: { costReportId: scope.costReportId },
        query: { workspaceId },
      },
    },
  );
  if (!data) {
    throw new TypeError('the cost report answered no data');
  }
  const annotations = await collect(
    costfluent.paginate(querySerializer =>
      costfluent.client.GET('/v1/annotations', {
        params: {
          query: {
            workspaceId,
            costReportId: scope.costReportId,
            startDate: data.startDate,
            endDate: data.endDate,
            limit: LIST_PAGE_LIMIT,
          },
        },
        querySerializer,
      }),
    ),
  );
  const { summary } = data;
  const compared = summary.comparedCost ?? summary.totalCost;
  return {
    scope,
    window: { startDate: data.startDate, endDate: data.endDate },
    // With days compared, a null previousComparedThrough means no day of the window has settled, so
    // nothing was compared; without them the whole comparison window was.
    previousWindow:
      data.comparison &&
      (!summary.comparedThrough || summary.previousComparedThrough)
        ? {
            startDate: data.comparison.startDate,
            endDate: summary.previousComparedThrough ?? data.comparison.endDate,
          }
        : null,
    comparedThrough: summary.comparedThrough ?? null,
    total:
      summary.totalCost && summary.currency
        ? { amount: summary.totalCost, currency: summary.currency }
        : null,
    totalsByCurrency: summary.presentation.totalsByCurrency.map(
      (entry): Amount => ({ amount: entry.amount, currency: entry.currency }),
    ),
    change: {
      amount:
        compared && summary.previousPeriodCost
          ? subtractDecimals(compared, summary.previousPeriodCost)
          : null,
      percent: summary.changePercent ?? null,
    },
    dataThrough: data.dataThrough ?? null,
    settledThrough: data.settledThrough ?? null,
    daily: reportDailyCosts(data),
    models: [],
    unitCost: data.unitCost
      ? {
          name: data.unitCost.name,
          unit: data.unitCost.unit,
          average: data.unitCost.average ?? null,
          currency: data.unitCost.currency ?? null,
          scale: data.unitCost.scale,
        }
      : null,
    owner: null,
    note: latestNote(annotations),
    consoleUrl: savedReportUrl(
      context.consoleUrl,
      workspaceId,
      scope.costReportId,
    ),
  };
}

/**
 * Everything the card shows for one scope, read from the Public API with the plugin's token. A
 * segment or tag reads the last 30 days and the 30 before; a saved report reads itself, over its own
 * window, with its unit cost and latest note.
 */
export async function readEntityCost(
  costfluent: Costfluent,
  scope: CostfluentScope,
  today: Date,
): Promise<EntityCost> {
  const context = await tokenContext(costfluent);
  return scope.kind === 'costReport'
    ? reportFigures(costfluent, context, scope)
    : filteredFigures(costfluent, context, scope, figureWindows(today));
}
