import {
  ApiBlueprint,
  createFrontendPlugin,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/frontend-plugin-api';
import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';

import { isCostfluentAvailable } from './annotations';
import { costfluentApiRef, CostfluentClient } from './api/CostfluentClient';

const costfluentApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: costfluentApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: deps => new CostfluentClient(deps),
    }),
});

/** The card on an entity's overview page, shown only for an entity with a Costfluent annotation. */
export const costfluentEntityCard = EntityCardBlueprint.make({
  name: 'cost',
  params: {
    filter: isCostfluentAvailable,
    loader: () =>
      import('./components/EntityCostfluentCard').then(m => (
        <m.EntityCostfluentCard />
      )),
  },
});

/** The Costfluent plugin for apps on Backstage's new frontend system. */
export default createFrontendPlugin({
  pluginId: 'costfluent',
  extensions: [costfluentApi, costfluentEntityCard],
});

export { costfluentTranslationRef } from './translation';
