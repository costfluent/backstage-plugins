import type { Entity } from '@backstage/catalog-model';
import {
  ApiBlueprint,
  coreApis,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/frontend-plugin-api';
import {
  createExtensionTester,
  renderInTestApp,
} from '@backstage/frontend-test-utils';
import { EntityProvider } from '@backstage/plugin-catalog-react';
import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { screen } from '@testing-library/react';

import { appLanguage } from './__testUtils__/apis';
import { segmentCost } from './__testUtils__/entityCost';
import plugin, { costfluentEntityCard } from './alpha';
import { costfluentApiRef, CostfluentClient } from './api/CostfluentClient';

function component(annotations: Record<string, string>): Entity {
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: { name: 'payments', annotations },
    spec: { type: 'service', lifecycle: 'production', owner: 'team-a' },
  };
}

describe('the new frontend system', () => {
  const shows = createExtensionTester(costfluentEntityCard).get(
    EntityCardBlueprint.dataRefs.filterFunction,
  );

  it.each([
    [
      'a segment',
      { 'costfluent.com/segment-id': 'seg_PaymentsSegment000000A' },
    ],
    [
      'a saved report',
      { 'costfluent.com/cost-report-id': 'crp_CheckoutReport0000000A' },
    ],
    ['a tag', { 'costfluent.com/tag': 'service=payments' }],
  ])('shows the card on an entity annotated with %s', (_, annotations) => {
    expect(shows?.(component(annotations))).toBe(true);
  });

  it('hides the card on an entity without a Costfluent annotation', () => {
    expect(shows?.(component({}))).toBe(false);
    expect(shows?.(component({ 'costfluent.com/segment-id': '' }))).toBe(false);
    expect(shows?.({ ...component({}), metadata: { name: 'bare' } })).toBe(
      false,
    );
  });

  it('hides the card when the only annotation is empty, as the backend reads it', () => {
    expect(shows?.(component({ 'costfluent.com/tag': '  ' }))).toBe(false);
    expect(
      shows?.(
        component({
          'costfluent.com/segment-id': '',
          'costfluent.com/tag': 'service=payments',
        }),
      ),
    ).toBe(true);
  });

  it('is an entity card of the costfluent plugin, with the API it calls', () => {
    expect(plugin.pluginId).toBe('costfluent');
    expect(plugin.getExtension('api:costfluent')).toBeDefined();
    expect(plugin.getExtension('entity-card:costfluent/cost')).toBeDefined();
  });

  it('provides the client the card calls, on discovery and the signed-in fetch', () => {
    const factory = createExtensionTester(
      plugin.getExtension('api:costfluent'),
    ).get(ApiBlueprint.dataRefs.factory);
    expect(factory.api.id).toBe(costfluentApiRef.id);
    expect(factory.deps).toEqual({
      discoveryApi: discoveryApiRef,
      fetchApi: fetchApiRef,
    });
    expect(
      factory.factory({
        discoveryApi: { getBaseUrl: async () => '' },
        fetchApi: { fetch: async () => new Response() },
      }),
    ).toBeInstanceOf(CostfluentClient);
  });

  it("loads the card, which shows the entity's cost", async () => {
    const element =
      await createExtensionTester(costfluentEntityCard).reactElement();
    renderInTestApp(
      <EntityProvider
        entity={component({ 'costfluent.com/tag': 'service=payments' })}
      >
        {element}
      </EntityProvider>,
      {
        apis: [
          [costfluentApiRef, { getEntityCost: async () => segmentCost }],
          [coreApis.appLanguage, appLanguage('en')],
        ],
      },
    );
    expect(await screen.findByText('€1,234.56')).toBeInTheDocument();
  });
});
