import { type CompoundEntityRef } from '@backstage/catalog-model';
import { ResponseError } from '@backstage/errors';
import {
  createApiRef,
  type DiscoveryApi,
  type FetchApi,
} from '@backstage/frontend-plugin-api';

import type { EntityCost } from './types';

export interface CostfluentApi {
  getEntityCost(entity: CompoundEntityRef): Promise<EntityCost>;
}

export const costfluentApiRef = createApiRef<CostfluentApi>({
  id: 'plugin.costfluent.service',
});

/** Reads an entity's cost from the Costfluent backend plugin, as the signed-in user. */
export class CostfluentClient implements CostfluentApi {
  private readonly discoveryApi: DiscoveryApi;
  private readonly fetchApi: FetchApi;

  constructor(options: { discoveryApi: DiscoveryApi; fetchApi: FetchApi }) {
    this.discoveryApi = options.discoveryApi;
    this.fetchApi = options.fetchApi;
  }

  async getEntityCost(entity: CompoundEntityRef): Promise<EntityCost> {
    const baseUrl = await this.discoveryApi.getBaseUrl('costfluent');
    const path = [entity.namespace, entity.kind, entity.name]
      .map(part => encodeURIComponent(part))
      .join('/');
    const response = await this.fetchApi.fetch(`${baseUrl}/entity/${path}`);
    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }
    // The answer comes from this plugin's own backend, in the shape `src/api/types.ts` states.
    return response.json();
  }
}
