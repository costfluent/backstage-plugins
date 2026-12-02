import {
  COST_REPORT_ID,
  CONSOLE_URL,
  me,
  modelPages,
  OTHER_SEGMENT_ID,
  reportData,
  SEGMENT_ID,
  summary,
  TODAY,
  WORKSPACE_ID,
} from './__fixtures__/api';
import { segmentCost as entityCost } from './__fixtures__/entityCost';
import { stubApi, type StubRoute } from './__fixtures__/stubApi';
import {
  comparableWindows,
  figureWindows,
  latestNote,
  modelChanges,
  newReportUrl,
  quoteFilterValue,
  readEntityCost,
  reportDailyCosts,
  savedReportUrl,
  scopeFilter,
} from './figures';
import { connect } from './sdk';

async function client(route?: StubRoute) {
  const api = stubApi(route);
  return {
    client: await connect({
      token: 'cf_test',
      fetch: api.fetch,
      maxRetries: 0,
    }),
    requests: api.requests,
  };
}

describe('the filter text', () => {
  it('quotes a value, writing a quote inside it as two', () => {
    expect(quoteFilterValue("o'neil")).toBe("'o''neil'");
    expect(quoteFilterValue("''")).toBe("''''''");
    expect(quoteFilterValue('plain')).toBe("'plain'");
  });

  it('selects a segment by its id', () => {
    expect(scopeFilter({ kind: 'segment', segmentId: SEGMENT_ID })).toBe(
      `costs.segment = '${SEGMENT_ID}'`,
    );
  });

  it('selects a tag by key and value, both quoted', () => {
    expect(scopeFilter({ kind: 'tag', key: "team's", value: "o'neil" })).toBe(
      "tags->>'team''s' = 'o''neil'",
    );
  });
});

describe('the two 30-day windows', () => {
  it('end on today in UTC and sit back to back', () => {
    expect(figureWindows(TODAY)).toEqual({
      current: { startDate: '2026-10-31', endDate: '2026-11-29' },
      previous: { startDate: '2026-10-01', endDate: '2026-10-30' },
    });
  });

  it('take the UTC day, not the server clock zone', () => {
    // 23:30 at UTC-5 is already the next day in UTC.
    expect(
      figureWindows(new Date('2026-03-01T04:30:00Z')).current.endDate,
    ).toBe('2026-03-01');
    expect(
      figureWindows(new Date('2026-02-28T23:59:59Z')).current.endDate,
    ).toBe('2026-02-28');
  });

  it('cross a leap day and a year with 30 days each', () => {
    expect(figureWindows(new Date('2028-03-15T00:00:00Z'))).toEqual({
      current: { startDate: '2028-02-15', endDate: '2028-03-15' },
      previous: { startDate: '2028-01-16', endDate: '2028-02-14' },
    });
    expect(figureWindows(new Date('2027-01-10T12:00:00Z')).previous).toEqual({
      startDate: '2026-11-12',
      endDate: '2026-12-11',
    });
  });
});

describe('the compared days', () => {
  const windows = figureWindows(TODAY);

  it('are the whole windows when the API compared them whole', () => {
    expect(comparableWindows(windows, null)).toEqual(windows);
  });

  it('end on the last settled day, with as many days from the window before', () => {
    expect(comparableWindows(windows, '2026-11-27')).toEqual({
      current: { startDate: '2026-10-31', endDate: '2026-11-27' },
      previous: { startDate: '2026-10-01', endDate: '2026-10-28' },
    });
    expect(comparableWindows(windows, '2026-10-31')).toEqual({
      current: { startDate: '2026-10-31', endDate: '2026-10-31' },
      previous: { startDate: '2026-10-01', endDate: '2026-10-01' },
    });
  });

  it('never run past either window', () => {
    expect(comparableWindows(windows, '2026-12-05')).toEqual(windows);
  });

  it('are none when no day of the window has settled', () => {
    expect(comparableWindows(windows, '2026-10-30')).toBeNull();
  });
});

describe('the AI model changes', () => {
  const windows = figureWindows(TODAY);
  const rows = modelPages.flatMap(page => page.data);

  it('are the three that moved most, largest change first, either way', () => {
    expect(modelChanges(rows, windows)).toEqual(entityCost.models);
  });

  it('leave out a row without the tag and a model that did not move', () => {
    const models = modelChanges(rows, windows).map(change => change.model);
    expect(models).not.toContain('');
    expect(models).not.toContain('mistral-large');
  });

  it('keep each currency of a model apart', () => {
    const base = rows[0]!;
    const changes = modelChanges(
      [
        { ...base, date: '2026-11-01', cost: '5.00', currency: 'EUR' },
        { ...base, date: '2026-11-01', cost: '7.00', currency: 'USD' },
      ],
      windows,
    );
    expect(changes).toEqual([
      expect.objectContaining({ currency: 'USD', change: '7.00' }),
      expect.objectContaining({ currency: 'EUR', change: '5.00' }),
    ]);
  });

  it('ignore a row outside both windows', () => {
    const base = rows[0]!;
    expect(
      modelChanges([{ ...base, date: '2026-09-30', cost: '99.00' }], windows),
    ).toEqual([]);
  });

  it('sum amounts exactly', () => {
    const base = rows[0]!;
    const changes = modelChanges(
      [
        { ...base, date: '2026-11-01', cost: '0.1' },
        { ...base, date: '2026-11-02', cost: '0.2' },
      ],
      windows,
    );
    expect(changes[0]?.current).toBe('0.3');
  });
});

describe('a report', () => {
  it('sums its groups per day', () => {
    expect(reportDailyCosts(reportData)).toEqual([
      { date: '2026-11-01', cost: '150.00', currency: 'EUR' },
      { date: '2026-11-02', cost: '150.00', currency: 'EUR' },
    ]);
  });

  it('shows its newest note, the later one of a day', () => {
    expect(
      latestNote([
        {
          ...noteBase(),
          date: '2026-11-02',
          createdAt: '2026-11-02T07:00:00Z',
          text: 'early',
        },
        {
          ...noteBase(),
          date: '2026-11-02',
          createdAt: '2026-11-02T09:00:00Z',
          text: 'late',
        },
        {
          ...noteBase(),
          date: '2026-11-01',
          createdAt: '2026-11-03T09:00:00Z',
          text: 'older day',
        },
      ])?.text,
    ).toBe('late');
    expect(latestNote([])).toBeNull();
  });
});

function noteBase() {
  return {
    id: 'ann_AAAAAAAAAAAAAAAAAAAAAA',
    source: 'manual',
    costReportIds: [],
    wholeWorkspace: false,
    tags: [],
    context: [],
  };
}

describe('the console links', () => {
  const window = { startDate: '2026-10-31', endDate: '2026-11-29' };

  it('open a new report whose filter the console parses back to the scope', () => {
    const url = new URL(
      newReportUrl(
        CONSOLE_URL,
        WORKSPACE_ID,
        { kind: 'tag', key: 'team', value: 'Team A+B' },
        window,
      ),
    );
    expect(url.pathname).toBe('/cost-reports/new');
    expect(url.searchParams.get('ws')).toBe(WORKSPACE_ID);
    expect(url.searchParams.get('interval')).toBe('Custom');
    expect(url.searchParams.get('from')).toBe('2026-10-31');
    expect(url.searchParams.get('to')).toBe('2026-11-29');
    expect(url.searchParams.get('granularity')).toBe('Day');
    // The console's router JSON-parses each value, then the report reads the filter document.
    const filter = JSON.parse(JSON.parse(url.searchParams.get('filter') ?? ''));
    expect(filter).toEqual([
      { field: 'Tag', operator: 'In', values: ['Team A+B'], tagKey: 'team' },
    ]);
    // A space is %20 and a plus %2B, as decodeURIComponent reads them.
    expect(url.search).toContain('Team%20A%2BB');
  });

  it('open a saved report in its workspace', () => {
    expect(savedReportUrl(CONSOLE_URL, WORKSPACE_ID, COST_REPORT_ID)).toBe(
      `${CONSOLE_URL}/cost-reports/${COST_REPORT_ID}?ws=${WORKSPACE_ID}`,
    );
  });
});

describe('readEntityCost', () => {
  it('reads a segment over the two windows, with its owner and the console link', async () => {
    const { client: api, requests } = await client();

    const figures = await readEntityCost(
      api,
      { kind: 'segment', segmentId: SEGMENT_ID },
      TODAY,
    );

    expect(figures).toEqual(entityCost);
    const summaryRequest = requests.find(
      url => url.pathname === '/v1/costs/summary',
    );
    expect(Object.fromEntries(summaryRequest?.searchParams ?? [])).toEqual({
      workspaceId: WORKSPACE_ID,
      startDate: '2026-10-31',
      endDate: '2026-11-29',
      filter: `costs.segment = '${SEGMENT_ID}'`,
    });
    const costRequests = requests.filter(url => url.pathname === '/v1/costs');
    const daily = costRequests.find(url => !url.searchParams.has('groupBy'));
    expect(daily?.searchParams.get('granularity')).toBe('day');
    expect(daily?.searchParams.get('startDate')).toBe('2026-10-31');
    const models = costRequests.filter(url => url.searchParams.has('groupBy'));
    expect(models.map(url => url.searchParams.get('page'))).toEqual([
      null,
      '2',
    ]);
    expect(models[0]?.searchParams.getAll('groupBy')).toEqual(['tag:ai:model']);
    expect(models[0]?.searchParams.get('startDate')).toBe('2026-10-01');
    expect(
      requests.filter(url => url.pathname === '/v1/segments'),
    ).toHaveLength(2);
  });

  it('compares only the settled days, as many from the window before, as the summary does', async () => {
    // A model spending a flat 100.00 a day whose last two days have not arrived: compared over the
    // settled days alone it did not move, and the change is against as many days before.
    const flat = (from: string, days: number) =>
      Array.from({ length: days }, (_, index) => {
        const date = new Date(
          Date.parse(`${from}T00:00:00Z`) + index * 86_400_000,
        )
          .toISOString()
          .slice(0, 10);
        return {
          date,
          hour: null,
          cost: '100.00',
          listCost: '100.00',
          amortizedCost: '100.00',
          currency: 'EUR',
          dimensions: { 'Tag:ai:model': 'claude-sonnet-4-5' },
          quantity: null,
          unit: null,
        };
      });
    const { client: api } = await client(url => {
      if (url.pathname === '/v1/costs/summary') {
        return { body: { ...summary, comparedThrough: '2026-11-27' } };
      }
      if (url.pathname === '/v1/costs' && url.searchParams.has('groupBy')) {
        return {
          body: {
            ...modelPages[1],
            // Two days past the settled day, still arriving: left out of the current sum.
            data: [...flat('2026-10-01', 30), ...flat('2026-10-31', 30)],
          },
        };
      }
      return undefined;
    });

    const figures = await readEntityCost(
      api,
      { kind: 'tag', key: 'team', value: 'ai' },
      TODAY,
    );

    expect(figures.models).toEqual([]);
    expect(figures.comparedThrough).toBe('2026-11-27');
    expect(figures.previousWindow).toEqual({
      startDate: '2026-10-01',
      endDate: '2026-10-28',
    });
    expect(figures.window).toEqual({
      startDate: '2026-10-31',
      endDate: '2026-11-29',
    });
  });

  it('shows no change and no models when no day of the window has settled', async () => {
    const { client: api } = await client(url =>
      url.pathname === '/v1/costs/summary'
        ? { body: { ...summary, comparedThrough: '2026-10-30' } }
        : undefined,
    );

    const figures = await readEntityCost(
      api,
      { kind: 'tag', key: 'team', value: 'ai' },
      TODAY,
    );

    expect(figures.models).toEqual([]);
    expect(figures.previousWindow).toBeNull();
  });

  it('reads a tag without a segment lookup and with no owner', async () => {
    const { client: api, requests } = await client();

    const figures = await readEntityCost(
      api,
      { kind: 'tag', key: 'service', value: "o'neil" },
      TODAY,
    );

    expect(figures.owner).toBeNull();
    expect(figures.models).toHaveLength(3);
    expect(requests.some(url => url.pathname === '/v1/segments')).toBe(false);
    expect(
      requests
        .find(url => url.pathname === '/v1/costs/summary')
        ?.searchParams.get('filter'),
    ).toBe("tags->>'service' = 'o''neil'");
  });

  it('answers no owner for a segment the list does not hold', async () => {
    const { client: api } = await client();
    const figures = await readEntityCost(
      api,
      { kind: 'segment', segmentId: 'seg_Deleted00000000000000A' },
      TODAY,
    );
    expect(figures.owner).toBeNull();
  });

  it('reads a saved report itself: its window, unit cost, newest note and link', async () => {
    const { client: api, requests } = await client();

    const figures = await readEntityCost(
      api,
      { kind: 'costReport', costReportId: COST_REPORT_ID },
      TODAY,
    );

    expect(figures).toEqual({
      scope: { kind: 'costReport', costReportId: COST_REPORT_ID },
      window: { startDate: '2026-11-01', endDate: '2026-11-02' },
      previousWindow: { startDate: '2026-10-30', endDate: '2026-10-31' },
      comparedThrough: null,
      total: { amount: '300.00', currency: 'EUR' },
      totalsByCurrency: [{ amount: '300.00', currency: 'EUR' }],
      change: { amount: '50.00', percent: 20 },
      dataThrough: '2026-11-02',
      settledThrough: '2026-11-01',
      daily: [
        { date: '2026-11-01', cost: '150.00', currency: 'EUR' },
        { date: '2026-11-02', cost: '150.00', currency: 'EUR' },
      ],
      models: [],
      unitCost: {
        name: 'Orders',
        unit: 'order',
        average: '0.4200',
        currency: 'EUR',
        scale: 1000,
      },
      owner: null,
      note: {
        date: '2026-11-02',
        text: 'Black Friday load test',
        url: 'https://status.example.com/load-test',
      },
      consoleUrl: `${CONSOLE_URL}/cost-reports/${COST_REPORT_ID}?ws=${WORKSPACE_ID}`,
    });
    expect(
      Object.fromEntries(
        requests.find(url => url.pathname === '/v1/annotations')
          ?.searchParams ?? [],
      ),
    ).toEqual({
      workspaceId: WORKSPACE_ID,
      costReportId: COST_REPORT_ID,
      startDate: '2026-11-01',
      endDate: '2026-11-02',
      limit: '100',
    });
    expect(requests.some(url => url.pathname === '/v1/costs')).toBe(false);
  });

  it("compares a report's settled days, as its summary states them", async () => {
    const { client: api } = await client(url =>
      /\/data$/.test(url.pathname)
        ? {
            body: {
              ...reportData,
              summary: {
                ...reportData.summary,
                comparedThrough: '2026-11-01',
                previousComparedThrough: '2026-10-30',
              },
            },
          }
        : undefined,
    );

    const figures = await readEntityCost(
      api,
      { kind: 'costReport', costReportId: COST_REPORT_ID },
      TODAY,
    );

    expect(figures.comparedThrough).toBe('2026-11-01');
    expect(figures.previousWindow).toEqual({
      startDate: '2026-10-30',
      endDate: '2026-10-30',
    });
  });

  it('names no earlier window for a report whose window has no settled day yet', async () => {
    const { client: api } = await client(url =>
      /\/data$/.test(url.pathname)
        ? {
            body: {
              ...reportData,
              summary: {
                ...reportData.summary,
                changePercent: null,
                comparedThrough: '2026-10-31',
                previousComparedThrough: null,
              },
            },
          }
        : undefined,
    );

    const figures = await readEntityCost(
      api,
      { kind: 'costReport', costReportId: COST_REPORT_ID },
      TODAY,
    );

    expect(figures.previousWindow).toBeNull();
  });

  it("reads an organization token's default workspace", async () => {
    const { client: api, requests } = await client(url =>
      url.pathname === '/v1/me'
        ? {
            body: {
              ...me,
              tokenType: 'organization',
              workspaceId: null,
              defaultWorkspaceId: 'wsp_DefaultWorkspace0000A',
            },
          }
        : undefined,
    );
    await readEntityCost(
      api,
      { kind: 'segment', segmentId: OTHER_SEGMENT_ID },
      TODAY,
    );
    expect(
      requests
        .find(url => url.pathname === '/v1/costs/summary')
        ?.searchParams.get('workspaceId'),
    ).toBe('wsp_DefaultWorkspace0000A');
  });

  it('refuses a token that names no workspace', async () => {
    const { client: api } = await client(url =>
      url.pathname === '/v1/me'
        ? { body: { ...me, workspaceId: null, defaultWorkspaceId: null } }
        : undefined,
    );
    await expect(
      readEntityCost(api, { kind: 'segment', segmentId: SEGMENT_ID }, TODAY),
    ).rejects.toThrow('names no workspace');
  });

  it('passes on a refusal as the client throws it', async () => {
    const { client: api } = await client(url =>
      url.pathname === '/v1/costs/summary'
        ? {
            status: 400,
            body: {
              type: 'about:blank',
              title: 'Bad Request',
              status: 400,
              code: 'validation_failed',
              retryable: false,
            },
          }
        : undefined,
    );
    const error = await readEntityCost(
      api,
      { kind: 'tag', key: 'team', value: 'a' },
      TODAY,
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(api.CostfluentError);
    expect(error).toMatchObject({ status: 400, code: 'validation_failed' });
  });
});
