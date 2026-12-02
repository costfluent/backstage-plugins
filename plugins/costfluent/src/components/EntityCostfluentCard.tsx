import { getCompoundEntityRef } from '@backstage/catalog-model';
import {
  EmptyState,
  InfoCard,
  Progress,
  ResponseErrorPanel,
} from '@backstage/core-components';
import {
  coreApis,
  useApi,
  useApiHolder,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import Box from '@material-ui/core/Box';
import Button from '@material-ui/core/Button';
import MuiLink from '@material-ui/core/Link';
import Typography from '@material-ui/core/Typography';
import useAsyncRetry from 'react-use/esm/useAsyncRetry';

import { costfluentApiRef } from '../api/CostfluentClient';
import type { DailyCost, EntityCost } from '../api/types';
import { costfluentTranslationRef } from '../translation';
import { DailyChart } from './DailyChart';
import { formatAmount, formatDate, formatPercent } from './format';

/** The app's language where the app has a language API, else the browser's. */
function useLocale(): string | undefined {
  return useApiHolder().get(coreApis.appLanguage)?.getLanguage().language;
}

/** A note's link is text someone wrote: only a web address becomes a link. */
function isWebAddress(url: string): boolean {
  try {
    return ['https:', 'http:'].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

function isEmpty(cost: EntityCost): boolean {
  return (
    cost.daily.length === 0 &&
    cost.totalsByCurrency.every(total => Number(total.amount) === 0)
  );
}

/** The days of the headline currency, so one chart never mixes two. */
function chartDays(cost: EntityCost): { days: DailyCost[]; currency: string } {
  const currency =
    cost.total?.currency ??
    cost.totalsByCurrency[0]?.currency ??
    cost.daily[0]?.currency ??
    '';
  return {
    currency,
    days: cost.daily.filter(day => day.currency === currency),
  };
}

/**
 * The cost of the current catalog entity in Costfluent: the window's total and change, a daily chart,
 * the AI models that moved most, the owning team, unit cost and the latest note, with a link to the
 * same scope in the console.
 */
export function EntityCostfluentCard() {
  const { entity } = useEntity();
  const api = useApi(costfluentApiRef);
  const { t } = useTranslationRef(costfluentTranslationRef);
  const locale = useLocale();
  const { kind, namespace, name } = getCompoundEntityRef(entity);
  const { value, loading, error, retry } = useAsyncRetry(
    () => api.getEntityCost({ kind, namespace, name }),
    [api, kind, namespace, name],
  );

  if (loading) {
    return (
      <InfoCard title={t('card.title')}>
        <Progress />
      </InfoCard>
    );
  }
  if (error || !value) {
    return (
      <InfoCard title={t('card.title')}>
        {error && <ResponseErrorPanel error={error} title={t('error.title')} />}
        <Box mt={2}>
          <Button variant="outlined" onClick={retry}>
            {t('error.retry')}
          </Button>
        </Box>
      </InfoCard>
    );
  }

  const subheader =
    value.scope.kind === 'costReport'
      ? t('card.reportWindow', {
          start: formatDate(value.window.startDate, locale),
          end: formatDate(value.window.endDate, locale),
        })
      : t('card.lastDays', { end: formatDate(value.window.endDate, locale) });
  const deepLink = { link: value.consoleUrl, title: t('card.link') };

  if (isEmpty(value)) {
    return (
      <InfoCard
        title={t('card.title')}
        subheader={subheader}
        deepLink={deepLink}
      >
        <EmptyState
          missing="data"
          title={t('empty.title')}
          description={t('empty.description')}
        />
      </InfoCard>
    );
  }

  const chart = chartDays(value);
  return (
    <InfoCard title={t('card.title')} subheader={subheader} deepLink={deepLink}>
      <Headline cost={value} locale={locale} />
      {chart.days.length > 0 && (
        <Section title={t('chart.title')}>
          <DailyChart
            days={chart.days}
            currency={chart.currency}
            locale={locale}
            settledThrough={value.settledThrough}
          />
        </Section>
      )}
      {value.models.length > 0 && (
        <Section title={t('models.title')}>
          <table>
            <thead>
              <tr>
                <th scope="col" align="left">
                  {t('models.model')}
                </th>
                <th scope="col" align="right">
                  {t('models.change')}
                </th>
              </tr>
            </thead>
            <tbody>
              {value.models.map(model => (
                <tr key={`${model.model}:${model.currency}`}>
                  <td>{model.model}</td>
                  <td align="right">
                    {formatAmount(model.change, model.currency, locale, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
      {value.unitCost?.average && value.unitCost.currency && (
        <Section title={t('unitCost.title')}>
          <Typography>
            {t('unitCost.value', {
              amount: formatAmount(
                value.unitCost.average,
                value.unitCost.currency,
                locale,
              ),
              scale: new Intl.NumberFormat(locale).format(value.unitCost.scale),
              unit: value.unitCost.unit,
            })}
          </Typography>
        </Section>
      )}
      {value.owner && (
        <Section title={t('owner.title')}>
          <Typography>
            {t('owner.segment')}: {value.owner.segment}
          </Typography>
          <Typography>
            {t('owner.team')}: {value.owner.team ?? t('owner.noTeam')}
          </Typography>
          {value.owner.product && (
            <Typography>
              {t('owner.product')}: {value.owner.product}
            </Typography>
          )}
          {value.owner.costCentre && (
            <Typography>
              {t('owner.costCentre')}: {value.owner.costCentre}
            </Typography>
          )}
        </Section>
      )}
      {value.note && (
        <Section title={t('note.title')}>
          <Typography variant="body2" color="textSecondary">
            {formatDate(value.note.date, locale)}
          </Typography>
          {value.note.text && <Typography>{value.note.text}</Typography>}
          {value.note.url && isWebAddress(value.note.url) && (
            <MuiLink
              href={value.note.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('note.link')}
            </MuiLink>
          )}
        </Section>
      )}
    </InfoCard>
  );
}

function Headline(props: { cost: EntityCost; locale: string | undefined }) {
  const { cost, locale } = props;
  const { t } = useTranslationRef(costfluentTranslationRef);
  const currency = cost.total?.currency;
  return (
    <Box mb={2}>
      <Typography variant="body2" color="textSecondary">
        {t('total.label')}
      </Typography>
      {cost.total ? (
        <Typography variant="h4" component="p">
          {formatAmount(cost.total.amount, cost.total.currency, locale)}
        </Typography>
      ) : (
        <>
          <Typography variant="body2">{t('total.byCurrency')}</Typography>
          {cost.totalsByCurrency.map(total => (
            <Typography key={total.currency} variant="h5" component="p">
              {formatAmount(total.amount, total.currency, locale)}
            </Typography>
          ))}
        </>
      )}
      <Typography>
        {t('change.label')}:{' '}
        {cost.change.amount !== null && currency
          ? formatAmount(cost.change.amount, currency, locale, true)
          : null}
        {cost.change.percent !== null
          ? ` (${formatPercent(cost.change.percent, locale)})`
          : null}
        {cost.change.amount === null && cost.change.percent === null
          ? t('change.none')
          : null}
      </Typography>
      {cost.previousWindow && (
        <Typography variant="body2" color="textSecondary">
          {t('change.against', {
            start: formatDate(cost.previousWindow.startDate, locale),
            end: formatDate(cost.previousWindow.endDate, locale),
          })}
        </Typography>
      )}
      {cost.comparedThrough && cost.previousWindow && (
        <Typography variant="body2" color="textSecondary">
          {t('change.through', {
            date: formatDate(cost.comparedThrough, locale),
          })}
        </Typography>
      )}
      {cost.dataThrough && (
        <Typography variant="body2" color="textSecondary">
          {t('dataThrough', { date: formatDate(cost.dataThrough, locale) })}
        </Typography>
      )}
    </Box>
  );
}

function Section(props: { title: string; children: React.ReactNode }) {
  return (
    <Box mt={2}>
      <Typography variant="subtitle2" component="h3">
        {props.title}
      </Typography>
      {props.children}
    </Box>
  );
}
