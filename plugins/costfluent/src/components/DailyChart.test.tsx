import { coreApis } from '@backstage/frontend-plugin-api';
import { renderInTestApp, TestApiProvider } from '@backstage/test-utils';
import { screen } from '@testing-library/react';

import { appLanguage } from '../__testUtils__/apis';
import { DailyChart } from './DailyChart';

async function bars(costs: string[]) {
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
      />
    </TestApiProvider>,
  );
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

  it('draws a window of zero cost flat, without dividing by zero', async () => {
    expect(await bars(['0', '0'])).toEqual([
      { y: 0, height: 0 },
      { y: 0, height: 0 },
    ]);
  });
});
