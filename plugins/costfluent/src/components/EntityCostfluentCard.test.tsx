import type { Entity } from '@backstage/catalog-model';
import { ResponseError } from '@backstage/errors';
import { coreApis, translationApiRef } from '@backstage/frontend-plugin-api';
import { EntityProvider } from '@backstage/plugin-catalog-react';
import { renderInTestApp, TestApiProvider } from '@backstage/test-utils';
import { fireEvent, screen, within } from '@testing-library/react';

import { appLanguage, germanTranslationApi } from '../__testUtils__/apis';
import { segmentCost } from '../__testUtils__/entityCost';
import { type CostfluentApi, costfluentApiRef } from '../api/CostfluentClient';
import type { EntityCost } from '../api/types';
import { EntityCostfluentCard } from './EntityCostfluentCard';

const filled = segmentCost;

const entity: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'payments',
    namespace: 'default',
    annotations: { 'costfluent.com/segment-id': 'seg_PaymentsSegment000000A' },
  },
  spec: { type: 'service', lifecycle: 'production', owner: 'team-a' },
};

const report: EntityCost = {
  ...filled,
  scope: { kind: 'costReport', costReportId: 'crp_CheckoutReport0000000A' },
  window: { startDate: '2026-11-01', endDate: '2026-11-02' },
  previousWindow: null,
  comparedThrough: null,
  change: { amount: null, percent: 20 },
  models: [],
  owner: null,
  unitCost: {
    name: 'Orders',
    unit: 'order',
    average: '0.4200',
    currency: 'EUR',
    scale: 1000,
  },
  note: {
    date: '2026-11-02',
    text: 'Black Friday load test',
    url: 'https://status.example.com/load-test',
  },
  consoleUrl:
    'https://app.costfluent.com/cost-reports/crp_CheckoutReport0000000A?ws=wsp_AAAAAAAAAAAAAAAAAAAAAA',
};

function apiAnswering(
  ...answers: Array<EntityCost | Error | 'pending'>
): jest.Mocked<CostfluentApi> {
  const getEntityCost = jest.fn();
  for (const answer of answers) {
    getEntityCost.mockImplementationOnce(() => {
      if (answer === 'pending') {
        return new Promise(() => undefined);
      }
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    });
  }
  return { getEntityCost };
}

async function renderCard(api: CostfluentApi, language: 'en' | 'de' = 'en') {
  const card = (
    <EntityProvider entity={entity}>
      <EntityCostfluentCard />
    </EntityProvider>
  );
  return renderInTestApp(
    language === 'de' ? (
      <TestApiProvider
        apis={[
          [costfluentApiRef, api],
          [coreApis.appLanguage, appLanguage('de')],
          [translationApiRef, germanTranslationApi()],
        ]}
      >
        {card}
      </TestApiProvider>
    ) : (
      <TestApiProvider
        apis={[
          [costfluentApiRef, api],
          [coreApis.appLanguage, appLanguage('en')],
        ]}
      >
        {card}
      </TestApiProvider>
    ),
  );
}

async function refusal(): Promise<ResponseError> {
  return ResponseError.fromResponse(
    new Response(
      JSON.stringify({
        error: {
          name: 'CostfluentError',
          message:
            'Costfluent API answered 403 missing_capability: The API token lacks the capability viewCostAllocation.',
        },
        request: {
          method: 'GET',
          url: '/api/costfluent/entity/default/component/payments',
        },
        response: { statusCode: 502 },
      }),
      { status: 502, headers: { 'Content-Type': 'application/json' } },
    ),
  );
}

describe('EntityCostfluentCard', () => {
  it("reads the entity's own cost by its reference", async () => {
    const api = apiAnswering(filled);
    await renderCard(api);
    expect(api.getEntityCost).toHaveBeenCalledWith({
      kind: 'Component',
      namespace: 'default',
      name: 'payments',
    });
  });

  it('shows progress while the cost loads', async () => {
    await renderCard(apiAnswering('pending'));
    expect(screen.getByTestId('progress')).toBeInTheDocument();
  });

  it('shows the error and reads again on retry', async () => {
    const api = apiAnswering(await refusal(), filled);
    await renderCard(api);

    expect(
      await screen.findByText('Could not read the cost', { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/missing_capability/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('€1,234.56')).toBeInTheDocument();
    expect(api.getEntityCost).toHaveBeenCalledTimes(2);
  });

  it('says so when the window holds no cost, and still links to the console', async () => {
    await renderCard(
      apiAnswering({
        ...filled,
        total: { amount: '0', currency: 'EUR' },
        totalsByCurrency: [{ amount: '0.0000', currency: 'EUR' }],
        daily: [],
        models: [],
      }),
    );

    expect(
      await screen.findByText('No cost in this window'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open in Costfluent/ }),
    ).toHaveAttribute('href', filled.consoleUrl);
  });

  it("shows a segment's total, change, chart, models and owner", async () => {
    await renderCard(apiAnswering(filled));

    expect(await screen.findByText('€1,234.56')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(
      screen.getByText('Last 30 days, through Nov 29, 2026'),
    ).toBeInTheDocument();
    expect(screen.getByText(/\+€234\.56 \(\+23\.5%\)/)).toBeInTheDocument();
    expect(
      screen.getByText('against Oct 1, 2026 to Oct 30, 2026'),
    ).toBeInTheDocument();
    expect(screen.getByText('Data through Nov 28, 2026')).toBeInTheDocument();

    const chart = screen.getByRole('img', { name: /Daily cost over 2 days/ });
    expect(chart.querySelectorAll('rect')).toHaveLength(2);
    const days = screen.getByRole('table', { name: 'Daily cost' });
    expect(within(days).getByText('Nov 1, 2026')).toBeInTheDocument();
    expect(within(days).getByText('€40.05')).toBeInTheDocument();

    const models = screen.getByText('AI models that moved')
      .parentElement as HTMLElement;
    const rows = within(models).getAllByRole('row').slice(1);
    expect(rows.map(row => row.textContent)).toEqual([
      'claude-sonnet-4-5+€70.15',
      'nova-pro-€45.00',
      'gpt-5+€1.00',
    ]);

    expect(screen.getByText('Team: Payments team')).toBeInTheDocument();
    expect(screen.getByText('Cost centre: CC-200')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open in Costfluent/ }),
    ).toHaveAttribute('href', filled.consoleUrl);
  });

  it('names the last day the change compares while the window is still arriving', async () => {
    await renderCard(
      apiAnswering({
        ...filled,
        comparedThrough: '2026-11-27',
        previousWindow: { startDate: '2026-10-01', endDate: '2026-10-28' },
      }),
    );
    expect(
      await screen.findByText(
        'Compared through Nov 27, 2026, the last day whose cost has settled',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('against Oct 1, 2026 to Oct 28, 2026'),
    ).toBeInTheDocument();
  });

  it('names no compared day when nothing was compared', async () => {
    await renderCard(
      apiAnswering({
        ...filled,
        comparedThrough: '2026-10-31',
        previousWindow: null,
        change: { amount: null, percent: null },
      }),
    );
    expect(await screen.findByText('€1,234.56')).toBeInTheDocument();
    expect(screen.queryByText(/Compared through/)).not.toBeInTheDocument();
    expect(screen.getByText(/No earlier cost to compare/)).toBeInTheDocument();
  });

  it('names no compared day when the whole window is compared', async () => {
    await renderCard(apiAnswering(filled));
    expect(await screen.findByText('€1,234.56')).toBeInTheDocument();
    expect(screen.queryByText(/Compared through/)).not.toBeInTheDocument();
  });

  it("shows a report's own window, unit cost and latest note", async () => {
    await renderCard(apiAnswering(report));

    expect(
      await screen.findByText('Nov 1, 2026 to Nov 2, 2026'),
    ).toBeInTheDocument();
    expect(screen.getByText('€0.42 per 1,000 order')).toBeInTheDocument();
    expect(screen.getByText('Black Friday load test')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the link' })).toHaveAttribute(
      'href',
      'https://status.example.com/load-test',
    );
    expect(screen.getByText(/\(\+20%\)/)).toBeInTheDocument();
    expect(screen.queryByText('AI models that moved')).not.toBeInTheDocument();
  });

  it('does not make a link of a note address that is not a web address', async () => {
    await renderCard(
      apiAnswering({
        ...report,
        // Written in two parts, since a script address in the source is itself a lint error.
        note: {
          date: '2026-11-02',
          text: 'x',
          url: ['javascript', 'alert(1)'].join(':'),
        },
      }),
    );
    expect(await screen.findByText('x')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Open the link' }),
    ).not.toBeInTheDocument();
  });

  it('shows each amount in its own currency, and every total when there is no one', async () => {
    await renderCard(
      apiAnswering({
        ...filled,
        total: null,
        totalsByCurrency: [
          { amount: '10.00', currency: 'USD' },
          { amount: '20.00', currency: 'EUR' },
        ],
        change: { amount: null, percent: null },
        daily: [
          { date: '2026-11-01', cost: '10.00', currency: 'USD' },
          { date: '2026-11-01', cost: '20.00', currency: 'EUR' },
        ],
        models: [
          {
            model: 'gpt-5',
            currency: 'USD',
            current: '3.00',
            previous: '1.00',
            change: '2.00',
          },
        ],
      }),
    );

    expect(
      await screen.findByText('In several currencies'),
    ).toBeInTheDocument();
    const totals = screen.getByText('In several currencies')
      .parentElement as HTMLElement;
    expect(within(totals).getByText('$10.00')).toBeInTheDocument();
    expect(within(totals).getByText('€20.00')).toBeInTheDocument();
    expect(screen.getByText(/No earlier cost to compare/)).toBeInTheDocument();
    expect(screen.getByText('+$2.00')).toBeInTheDocument();
    // The chart draws the first total's currency alone.
    expect(
      screen.getByRole('img', { name: /over 1 days/ }).querySelectorAll('rect'),
    ).toHaveLength(1);
  });

  it('speaks German, with amounts and dates as German writes them', async () => {
    await renderCard(apiAnswering(filled), 'de');

    expect(await screen.findByText('1.234,56 €')).toBeInTheDocument();
    expect(screen.getByText('Summe')).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: 'Tägliche Kosten' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Letzte 30 Tage, bis 29.11.2026'),
    ).toBeInTheDocument();
    expect(screen.getByText(/\+234,56 € \(\+23,5 %\)/)).toBeInTheDocument();
    expect(screen.getByText('KI-Modelle mit Veränderung')).toBeInTheDocument();
    expect(screen.getByText('Team: Payments team')).toBeInTheDocument();
    expect(screen.getByText('Kostenstelle: CC-200')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /In Costfluent öffnen/ }),
    ).toHaveAttribute('href', filled.consoleUrl);
  });

  it('shows its error in German', async () => {
    await renderCard(apiAnswering(await refusal()), 'de');
    expect(
      await screen.findByText('Die Kosten konnten nicht gelesen werden', {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Erneut versuchen' }),
    ).toBeInTheDocument();
  });
});
