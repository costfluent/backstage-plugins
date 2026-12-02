import { coreApis } from '@backstage/frontend-plugin-api';
import { renderInTestApp, TestApiProvider } from '@backstage/test-utils';
import { screen } from '@testing-library/react';

import { appLanguage } from '../__testUtils__/apis';
import { DailyChart } from './DailyChart';

async function draw(costs: string[], settledThrough: string | null = null) {
  await renderInTestApp(
    <TestApiProvider apis={[[coreApis.appLanguage, appLanguage('en')]]}>
      <DailyChart
        days={costs.map((cost, index) => ({
          date: `2026-11-0${index + 1}`,
          cost,
          currency: 'EUR',
        }))}
        currency="EUR"
        locale="en"
        settledThrough={settledThrough}
      />
    </TestApiProvider>,
  );
}

async function bars(costs: string[]) {
  await draw(costs);
  return [...screen.getByRole('img').querySelectorAll('rect')].map(rect => ({
    y: Number(rect.getAttribute('y')),
    height: Number(rect.getAttribute('height')),
  }));
}

describe('DailyChart', () => {
  it('draws each day to scale from a zero baseline, the highest full height', async () => {
    expect(await bars(['10', '40'])).toEqual([
      { y: 48, height: 16 },
      { y: 0, height: 64 },
    ]);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Daily cost over 2 days, highest €40.00 on Nov 2, 2026',
    );
  });

  it('draws a credit below the baseline', async () => {
    // Range -16 to 48 over 64 units: the baseline sits at 48.
    expect(await bars(['48', '-16'])).toEqual([
      { y: 0, height: 48 },
      { y: 48, height: 16 },
    ]);
  });

  // A day after the settled one still holds part of its cost, so its bar is hatched and faded
  // rather than read as a drop, and the screen-reader table says so.
  it('hatches and fades the days after the settled day', async () => {
    await draw(['10', '40', '20'], '2026-11-01');

    const chart = screen.getByRole('img');
    const arriving = [...chart.querySelectorAll('[data-arriving="true"]')];
    expect(arriving.map(bar => bar.getAttribute('data-date'))).toEqual([
      '2026-11-02',
      '2026-11-03',
    ]);
    expect(
      chart.querySelectorAll('[data-testid="daily-chart-hatch"]'),
    ).toHaveLength(2);
    expect(arriving.every(bar => bar.getAttribute('opacity') === '0.5')).toBe(
      true,
    );
    const cells = [...document.querySelectorAll('tbody tr')].map(
      row => row.textContent,
    );
    expect(cells).toEqual([
      'Nov 1, 2026€10.00',
      'Nov 2, 2026€40.00 (still arriving)',
      'Nov 3, 2026€20.00 (still arriving)',
    ]);
  });

  it('hatches no day without a settled day', async () => {
    await draw(['10', '40'], null);

    const chart = screen.getByRole('img');
    expect(chart.querySelectorAll('[data-arriving="true"]')).toHaveLength(0);
    expect(
      chart.querySelectorAll('[data-testid="daily-chart-hatch"]'),
    ).toHaveLength(0);
  });

  it('draws a window of zero cost flat, without dividing by zero', async () => {
    expect(await bars(['0', '0'])).toEqual([
      { y: 0, height: 0 },
      { y: 0, height: 0 },
    ]);
  });
});
