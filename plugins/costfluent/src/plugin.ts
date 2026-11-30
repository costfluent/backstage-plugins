import {
  createApiFactory,
  createComponentExtension,
  createPlugin,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/core-plugin-api';

import { costfluentApiRef, CostfluentClient } from './api/CostfluentClient';

/** The Costfluent plugin for apps on Backstage's legacy frontend system. */
export const costfluentPlugin = createPlugin({
  id: 'costfluent',
  apis: [
    createApiFactory({
      api: costfluentApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: deps => new CostfluentClient(deps),
    }),
  ],
});

/** The card for an entity's overview page; show it where `isCostfluentAvailable` holds. */
export const EntityCostfluentCard = costfluentPlugin.provide(
  createComponentExtension({
    name: 'EntityCostfluentCard',
    component: {
      lazy: () =>
        import('./components/EntityCostfluentCard').then(
          m => m.EntityCostfluentCard,
        ),
    },
  }),
);
