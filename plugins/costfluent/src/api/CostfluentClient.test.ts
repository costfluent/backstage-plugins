import { ResponseError } from '@backstage/errors';

import { segmentCost as entityCost } from '../__testUtils__/entityCost';
import { CostfluentClient } from './CostfluentClient';

function client(response: Response) {
  const fetch = jest.fn<Promise<Response>, Parameters<typeof globalThis.fetch>>(
    async () => response,
  );
  return {
    fetch,
    client: new CostfluentClient({
      discoveryApi: {
        getBaseUrl: async (pluginId: string) =>
          `https://backstage.example.com/api/${pluginId}`,
      },
      fetchApi: { fetch },
    }),
  };
}

describe('CostfluentClient', () => {
  it("asks the backend plugin for the entity's cost, its reference in the path", async () => {
    const { client: api, fetch } = client(
      new Response(JSON.stringify(entityCost), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const cost = await api.getEntityCost({
      kind: 'component',
      namespace: 'default',
      name: 'pay/ments',
    });

    expect(cost).toEqual(entityCost);
    expect(fetch).toHaveBeenCalledWith(
      'https://backstage.example.com/api/costfluent/entity/default/component/pay%2Fments',
    );
  });

  it("throws the backend's error, with its message and status", async () => {
    const { client: api } = client(
      new Response(
        JSON.stringify({
          error: {
            name: 'CostfluentError',
            message: 'Costfluent API answered 403 missing_capability',
          },
          request: { method: 'GET', url: '/entity/default/component/x' },
          response: { statusCode: 502 },
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const error = await api
      .getEntityCost({ kind: 'component', namespace: 'default', name: 'x' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ResponseError);
    expect((error as ResponseError).statusCode).toBe(502);
    expect((error as ResponseError).body.error.message).toContain(
      'missing_capability',
    );
  });
});
