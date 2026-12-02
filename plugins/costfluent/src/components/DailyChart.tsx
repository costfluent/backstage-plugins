import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { makeStyles } from '@material-ui/core/styles';
import { useId } from 'react';

import type { DailyCost } from '../api/types';
import { costfluentTranslationRef } from '../translation';
import { formatAmount, formatDate } from './format';

const WIDTH = 300;
const HEIGHT = 64;
const GAP = 1;
/** A day still arriving is drawn at this opacity under its hatch, so it never reads as a drop. */
const ARRIVING_OPACITY = 0.5;

const useStyles = makeStyles(theme => ({
  chart: { display: 'block', width: '100%', height: HEIGHT },
  bar: { fill: theme.palette.primary.main },
  hatch: { stroke: theme.palette.text.secondary, strokeOpacity: 0.4 },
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

/**
 * The day's costs in one currency as bars, with a table of the same figures for screen readers. A day
 * after `settledThrough` still holds part of its cost: it is hatched and faded, and the table says it
 * is still arriving, as the console marks it.
 */
export function DailyChart(props: {
  days: DailyCost[];
  currency: string;
  locale: string | undefined;
  settledThrough: string | null;
}) {
  const { days, currency, locale, settledThrough } = props;
  const classes = useStyles();
  // SVG ids are document-wide, and a page can hold more than one card.
  const hatchId = `${useId()}arriving`;
  const arriving = (day: DailyCost) =>
    settledThrough !== null && day.date > settledThrough;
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
        {days.some(arriving) && (
          <defs>
            <pattern
              id={hatchId}
              patternUnits="userSpaceOnUse"
              width={6}
              height={6}
              patternTransform="rotate(45)"
            >
              <path className={classes.hatch} d="M0 0V6" strokeWidth={2} />
            </pattern>
          </defs>
        )}
        {days.map((day, index) => {
          const height = (Math.abs(values[index] ?? 0) / span) * HEIGHT;
          const x = index * width;
          const barWidth = Math.max(width - GAP, GAP);
          return (
            <g key={day.date}>
              <rect
                className={classes.bar}
                data-date={day.date}
                data-arriving={arriving(day)}
                opacity={arriving(day) ? ARRIVING_OPACITY : undefined}
                x={x}
                y={(values[index] ?? 0) >= 0 ? baseline - height : baseline}
                width={barWidth}
                height={height}
              />
              {arriving(day) && (
                <rect
                  data-testid="daily-chart-hatch"
                  x={x}
                  y={0}
                  width={barWidth}
                  height={HEIGHT}
                  fill={`url(#${hatchId})`}
                />
              )}
            </g>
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
              <td>
                {formatAmount(day.cost, day.currency, locale)}
                {arriving(day) && ` ${t('chart.arriving')}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
