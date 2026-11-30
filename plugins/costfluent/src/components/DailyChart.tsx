import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { makeStyles } from '@material-ui/core/styles';

import type { DailyCost } from '../api/types';
import { costfluentTranslationRef } from '../translation';
import { formatAmount, formatDate } from './format';

const WIDTH = 300;
const HEIGHT = 64;
const GAP = 1;

const useStyles = makeStyles(theme => ({
  chart: { display: 'block', width: '100%', height: HEIGHT },
  bar: { fill: theme.palette.primary.main },
  // Read by screen readers in place of the chart, hidden from sight.
  visuallyHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0,
  },
}));

/** The day's costs in one currency as bars, with a table of the same figures for screen readers. */
export function DailyChart(props: {
  days: DailyCost[];
  currency: string;
  locale: string | undefined;
}) {
  const { days, currency, locale } = props;
  const classes = useStyles();
  const { t } = useTranslationRef(costfluentTranslationRef);
  const values = days.map(day => Number(day.cost));
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const span = high - low || 1;
  const width = WIDTH / days.length;
  const baseline = (high / span) * HEIGHT;
  const highest = days[values.indexOf(Math.max(...values))];
  const summary = t('chart.summary', {
    days: String(days.length),
    high: formatAmount(String(Math.max(...values)), currency, locale),
    date: highest ? formatDate(highest.date, locale) : '',
  });

  return (
    <>
      <svg
        className={classes.chart}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={summary}
      >
        {days.map((day, index) => {
          const height = (Math.abs(values[index] ?? 0) / span) * HEIGHT;
          return (
            <rect
              key={day.date}
              className={classes.bar}
              x={index * width}
              y={(values[index] ?? 0) >= 0 ? baseline - height : baseline}
              width={Math.max(width - GAP, GAP)}
              height={height}
            />
          );
        })}
      </svg>
      <table className={classes.visuallyHidden}>
        <caption>{t('chart.title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('chart.day')}</th>
            <th scope="col">{t('chart.cost')}</th>
          </tr>
        </thead>
        <tbody>
          {days.map(day => (
            <tr key={day.date}>
              <td>{formatDate(day.date, locale)}</td>
              <td>{formatAmount(day.cost, day.currency, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
