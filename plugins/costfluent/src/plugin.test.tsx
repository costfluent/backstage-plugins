import type { Entity } from '@backstage/catalog-model';
import { discoveryApiRef, fetchApiRef } from '@backstage/core-plugin-api';
import { coreApis } from '@backstage/frontend-plugin-api';
import { EntityProvider } from '@backstage/plugin-catalog-react';
import { renderInTestApp, TestApiProvider } from '@backstage/test-utils';
import { screen } from '@testing-library/react';

import { appLanguage } from './__testUtils__/apis';
import { segmentCost } from './__testUtils__/entityCost';
import { costfluentApiRef, CostfluentClient } from './api/CostfluentClient';
import { costfluentPlugin, EntityCostfluentCard } from './plugin';

const entity: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'payments',
    annotations: { 'costfluent.com/segment-id': 'seg_PaymentsSegment000000A' },
  },
};

describe('the legacy frontend system', () => {
  it('registers the client the card calls, on discovery and the signed-in fetch', () => {
    const factory = [...costfluentPlugin.getApis()].find(
      api => api.api.id === costfluentApiRef.id,
    );
    expect(costfluentPlugin.getId()).toBe('costfluent');
    expect(factory?.deps).toEqual({
      discoveryApi: discoveryApiRef,
      fetchApi: fetchApiRef,
    });
    expect(
      factory?.factory({
        discoveryApi: { getBaseUrl: async () => '' },
        fetchApi: { fetch: async () => new Response() },
      }),
    ).toBeInstanceOf(CostfluentClient);
  });

  it('renders the card as an extension on an entity page', async () => {
    await renderInTestApp(
      <TestApiProvider
        apis={[
          [costfluentApiRef, { getEntityCost: async () => segmentCost }],
          [coreApis.appLanguage, appLanguage('en')],
        ]}
      >
        <EntityProvider entity={entity}>
          <EntityCostfluentCard />
        </EntityProvider>
      </TestApiProvider>,
    );
    expect(await screen.findByText('€1,234.56')).toBeInTheDocument();
  });
});
