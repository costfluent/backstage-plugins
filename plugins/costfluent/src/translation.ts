import { createTranslationRef } from '@backstage/frontend-plugin-api';

/** The card's text, English by default; an app adds a language through its translation API. */
export const costfluentTranslationRef = createTranslationRef({
  id: 'costfluent',
  messages: {
    card: {
      title: 'Cost',
      lastDays: 'Last 30 days, through {{end}}',
      reportWindow: '{{start}} to {{end}}',
      link: 'Open in Costfluent',
    },
    total: {
      label: 'Total',
      byCurrency: 'In several currencies',
    },
    change: {
      label: 'Change',
      against: 'against {{start}} to {{end}}',
      none: 'No earlier cost to compare',
      through: 'Compared through {{date}}, the last day whose cost has settled',
    },
    dataThrough: 'Data through {{date}}',
    chart: {
      title: 'Daily cost',
      summary: 'Daily cost over {{days}} days, highest {{high}} on {{date}}',
      day: 'Day',
      cost: 'Cost',
      arriving: '(still arriving)',
    },
    models: {
      title: 'AI models that moved',
      model: 'Model',
      change: 'Change',
    },
    unitCost: {
      title: 'Unit cost',
      value: '{{amount}} per {{scale}} {{unit}}',
    },
    owner: {
      title: 'Owner',
      segment: 'Segment',
      team: 'Team',
      product: 'Product',
      costCentre: 'Cost centre',
      noTeam: 'No team',
    },
    note: {
      title: 'Latest note',
      link: 'Open the link',
    },
    empty: {
      title: 'No cost in this window',
      description:
        "Costfluent recorded no cost for this entity's scope in the window. Check the annotation, and that the scope's connections have synced.",
    },
    error: {
      title: 'Could not read the cost',
      retry: 'Retry',
    },
  },
  translations: {
    de: () => import('./translations/de'),
  },
});
