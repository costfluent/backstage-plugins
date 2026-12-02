import type { components } from '@costfluent/sdk';

type Schemas = components['schemas'];

/**
 * Public API answers as the contract types them, so the type check against the in-repo client fails
 * a fixture that names a field the contract does not have. The figures read on 2026-11-29: the
 * windows are 2026-10-31 to 2026-11-29 and 2026-10-01 to 2026-10-30.
 */
export const TODAY = new Date('2026-11-29T10:00:00Z');
export const WORKSPACE_ID = 'wsp_AAAAAAAAAAAAAAAAAAAAAA';
export const SEGMENT_ID = 'seg_PaymentsSegment000000A';
export const OTHER_SEGMENT_ID = 'seg_OtherSegment0000000000';
export const COST_REPORT_ID = 'crp_CheckoutReport0000000A';
export const CONSOLE_URL = 'https://app.costfluent.com';

export const me: Schemas['MeResponse'] = {
  organizationId: 'org_AAAAAAAAAAAAAAAAAAAAAA',
  workspaceId: WORKSPACE_ID,
  defaultWorkspaceId: null,
  tokenType: 'workspace',
  tokenName: 'Backstage',
  clusterId: null,
  capabilities: ['viewCosts', 'viewCostReports', 'viewCostAllocation'],
  agentWritesAllowed: false,
  consoleUrl: `${CONSOLE_URL}/`,
};

const presentation = (
  amount: string,
  currency: string,
): Schemas['CurrencyPresentation'] => ({
  conversions: [],
  unconverted: [],
  totalsByCurrency: [{ amount, currency }],
});

export const summary: Schemas['CostSummaryResponse'] = {
  startDate: '2026-10-31',
  endDate: '2026-11-29',
  dateInterval: null,
  timeZone: 'UTC',
  totalCost: '1234.5600',
  totalListCost: '1300.0000',
  totalAmortizedCost: '1234.5600',
  currency: 'EUR',
  costChange: '234.5600',
  costChangePercent: 23.46,
  presentation: presentation('1234.5600', 'EUR'),
  commitmentDiscounts: 'asApplied',
  idleCapacitySpread: 'off',
  topServices: [],
  byProvider: [],
  historyFloor: null,
  dataThrough: '2026-11-28',
  settledThrough: '2026-11-27',
  includesSampleData: false,
  comparedThrough: null,
};

const point = (
  date: string,
  cost: string,
  dimensions: Record<string, string> = {},
): Schemas['CostDataPoint'] => ({
  date,
  hour: null,
  cost,
  listCost: cost,
  amortizedCost: cost,
  currency: 'EUR',
  dimensions,
  quantity: null,
  unit: null,
});

const meta = (totalRecords: number): Schemas['CostDataMeta'] => ({
  startDate: '2026-10-31',
  endDate: '2026-11-29',
  dateInterval: null,
  timeZone: 'UTC',
  granularity: 'day',
  measure: 'cost',
  totalRecords,
  totalCost: null,
  currency: 'EUR',
  presentation: presentation('0', 'EUR'),
  commitmentDiscounts: 'asApplied',
  idleCapacitySpread: 'off',
  historyFloor: null,
  connectionsWithoutHours: [],
  dataThrough: '2026-11-28',
  settledThrough: '2026-11-27',
  includesSampleData: false,
  dataVersion: 'v1',
});

/** The ungrouped daily read: two days, out of order as a page may hold them. */
export const dailyPage: Schemas['CostDataResponse'] = {
  links: { self: 'https://api.costfluent.com/v1/costs?page=1' },
  data: [point('2026-11-02', '41.10'), point('2026-11-01', '40.05')],
  meta: meta(2),
};

const model = (date: string, cost: string, name: string) =>
  point(date, cost, { 'Tag:ai:model': name });

/** The grouped read over both windows, on two pages, so the reader follows `links.next`. */
export const modelPages: Schemas['CostDataResponse'][] = [
  {
    links: {
      self: 'https://api.costfluent.com/v1/costs?page=1',
      // The API's next link carries the whole query of the first page.
      next: 'https://api.costfluent.com/v1/costs?workspaceId=wsp_AAAAAAAAAAAAAAAAAAAAAA&startDate=2026-10-01&endDate=2026-11-29&granularity=day&filter=costs.segment%20%3D%20%27seg_PaymentsSegment000000A%27&groupBy=tag%3Aai%3Amodel&page=2&limit=5000',
    },
    data: [
      // claude-sonnet: 30.10 before, 90.25 + 10.00 now: up 70.15
      model('2026-10-05', '30.10', 'claude-sonnet-4-5'),
      model('2026-11-03', '90.25', 'claude-sonnet-4-5'),
      model('2026-11-29', '10.00', 'claude-sonnet-4-5'),
      // nova-pro: 50.00 before, 5.00 now: down 45.00
      model('2026-10-30', '50.00', 'nova-pro'),
      model('2026-10-31', '5.00', 'nova-pro'),
    ],
    meta: meta(9),
  },
  {
    links: { self: 'https://api.costfluent.com/v1/costs?page=2' },
    data: [
      // gpt-5: 1.00 now only: up 1.00
      model('2026-11-10', '1.00', 'gpt-5'),
      // mistral: unchanged, so not a mover
      model('2026-10-10', '2.00', 'mistral-large'),
      model('2026-11-10', '2.00', 'mistral-large'),
      // o4: 0.50 now: up 0.50, fourth, so left out
      model('2026-11-11', '0.50', 'o4-mini'),
      // a row without the tag is no model
      model('2026-11-12', '500.00', ''),
    ],
    meta: meta(9),
  },
];

const segment = (
  id: string,
  label: string,
  teamName: string | null,
): Schemas['SegmentResponse'] => ({
  id,
  teamId: null,
  teamLabel: teamName ?? '',
  teamName,
  product: 'Checkout',
  costCentre: 'CC-200',
  isShared: false,
  label,
  split: null,
  createdAt: '2026-09-01T00:00:00Z',
  updatedAt: null,
});

export const segmentPages: Schemas['PaginatedResponseOfSegmentResponse'][] = [
  {
    links: {
      self: 'https://api.costfluent.com/v1/segments?page=1',
      next: 'https://api.costfluent.com/v1/segments?workspaceId=wsp_AAAAAAAAAAAAAAAAAAAAAA&page=2&limit=100',
    },
    data: [segment(OTHER_SEGMENT_ID, 'Search', 'Discovery')],
  },
  {
    links: { self: 'https://api.costfluent.com/v1/segments?page=2' },
    data: [segment(SEGMENT_ID, 'Payments', 'Payments team')],
  },
];

const reportSummary: Schemas['ReportSummaryResponse'] = {
  totalCost: '300.00',
  previousPeriodCost: '250.00',
  changePercent: 20,
  comparedThrough: null,
  comparedCost: '300.00',
  previousComparedThrough: null,
  currency: 'EUR',
  presentation: presentation('300.00', 'EUR'),
  measure: 'cost',
  totalsByUnit: [],
};

const group = (
  cost: string,
  keys: string[],
): Schemas['ReportGroupResponse'] => ({
  keys,
  currency: 'EUR',
  isOther: false,
  cost,
  unit: null,
});

export const reportData: Schemas['CostReportDataResponse'] = {
  summary: reportSummary,
  series: [
    {
      date: '2026-11-02',
      hour: null,
      groups: [group('100.10', ['EC2']), group('49.90', ['S3'])],
    },
    { date: '2026-11-01', hour: null, groups: [group('150.00', ['EC2'])] },
  ],
  breakdown: [],
  startDate: '2026-11-01',
  endDate: '2026-11-02',
  historyFloor: null,
  comparison: {
    startDate: '2026-10-30',
    endDate: '2026-10-31',
    series: [],
    samePeriodLastYear: false,
  },
  comparisonHistoryFloor: null,
  connectionsWithoutHours: [],
  forecast: null,
  dataThrough: '2026-11-02',
  settledThrough: '2026-11-01',
  includesSampleData: false,
  unitCost: {
    metricId: 'bmt_AAAAAAAAAAAAAAAAAAAAAA',
    name: 'Orders',
    unit: 'order',
    calculation: 'perUnit',
    scale: 1000,
    currency: 'EUR',
    average: '0.4200',
    metricChangePercent: null,
    series: [],
  },
  resourceNames: null,
  accountNames: null,
  clusterNames: null,
};

const annotation = (
  id: string,
  date: string,
  text: string,
  createdAt: string,
): Schemas['AnnotationResponse'] => ({
  id,
  date,
  source: 'manual',
  text,
  category: null,
  costReportIds: [COST_REPORT_ID],
  budgetId: null,
  costAlertId: null,
  sourceName: null,
  thresholdPercent: null,
  thresholdBasis: null,
  createdByUserId: null,
  resolvedAt: null,
  resolvedByUserId: null,
  createdAt,
  updatedAt: null,
  wholeWorkspace: false,
  tags: [],
  url: null,
  context: [],
  occurredAt: null,
  appliesTo: null,
});

export const annotationsPage: Schemas['PaginatedResponseOfAnnotationResponse'] =
  {
    links: { self: 'https://api.costfluent.com/v1/annotations?page=1' },
    data: [
      annotation(
        'ann_AAAAAAAAAAAAAAAAAAAAAA',
        '2026-11-01',
        'Moved to Graviton',
        '2026-11-01T08:00:00Z',
      ),
      {
        ...annotation(
          'ann_BBBBBBBBBBBBBBBBBBBBBB',
          '2026-11-02',
          'Black Friday load test',
          '2026-11-02T09:00:00Z',
        ),
        url: 'https://status.example.com/load-test',
      },
      annotation(
        'ann_CCCCCCCCCCCCCCCCCCCCCC',
        '2026-11-02',
        'Earlier note of the same day',
        '2026-11-02T07:00:00Z',
      ),
    ],
  };

export const missingCapability: Schemas['ApiError'] = {
  type: 'https://docs.costfluent.com/errors/missing_capability',
  title: 'Forbidden',
  status: 403,
  code: 'missing_capability',
  retryable: false,
  detail: 'The API token lacks the capability viewCostAllocation.',
  errors: [{ name: 'capability', reason: 'viewCostAllocation' }],
};
