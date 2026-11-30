import type { BackstageCredentials } from '@backstage/backend-plugin-api';
import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import type { Entity } from '@backstage/catalog-model';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import request from 'supertest';

import {
  COST_REPORT_ID,
  missingCapability,
  SEGMENT_ID,
  TODAY,
} from './__fixtures__/api';
import { segmentCost as entityCost } from './__fixtures__/entityCost';
import { stubApi, type StubRoute } from './__fixtures__/stubApi';
import {
  COST_REPORT_ID_ANNOTATION,
  SEGMENT_ID_ANNOTATION,
  TAG_ANNOTATION,
} from './annotations';
import { costfluentPlugin } from './plugin';

const ALICE = 'user:default/alice';
const BOB = 'user:default/bob';

function component(name: string, annotations: Record<string, string>): Entity {
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: { name, namespace: 'default', annotations },
    spec: { type: 'service', lifecycle: 'production', owner: 'team-a' },
  };
}

const entities = [
  component('payments', { [SEGMENT_ID_ANNOTATION]: SEGMENT_ID }),
  component('checkout', { [COST_REPORT_ID_ANNOTATION]: COST_REPORT_ID }),
  component('search', { [TAG_ANNOTATION]: "service=o'neil" }),
  component('plain', {}),
  component('broken', { [SEGMENT_ID_ANNOTATION]: "seg_x' OR '1'='1" }),
  component('twice', {
    [SEGMENT_ID_ANNOTATION]: SEGMENT_ID,
    [TAG_ANNOTATION]: 'service=payments',
  }),
];

/** Alice sees every entity; Bob sees none, as a catalog permission policy would answer him. */
function visibleTo(ref: string, credentials: BackstageCredentials) {
  const principal = credentials.principal as { userEntityRef?: string };
  if (principal.userEntityRef !== ALICE) {
    return undefined;
  }
  return entities.find(
    entity =>
      `component:default/${entity.metadata.name}` === ref.toLocaleLowerCase(),
  );
}

async function startBackend(route?: StubRoute) {
  const api = stubApi(route);
  jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(input =>
      input instanceof Request
        ? api.fetch(input)
        : Promise.reject(new TypeError('the SDK sends a Request')),
    );
  const catalog = catalogServiceMock.mock({
    getEntityByRef: jest.fn(async (ref, options) =>
      options && 'credentials' in options
        ? visibleTo(String(ref), options.credentials)
        : undefined,
    ),
  });
  const { server } = await startTestBackend({
    features: [
      costfluentPlugin,
      mockServices.rootConfig.factory({
        data: { costfluent: { token: 'cf_test' } },
      }),
      catalog.factory,
    ],
  });
  return { server, requests: api.requests, catalog };
}

function asUser(user: string) {
  return { Authorization: mockCredentials.user.header(user) };
}

describe('GET /entity/:namespace/:kind/:name', () => {
  beforeEach(() => {
    // Only the clock is fake: the backend's own timers and the client's run for real.
    jest.useFakeTimers({
      now: TODAY,
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("answers a segment's figures, read from the entity with the caller's credentials", async () => {
    const { server, catalog } = await startBackend();

    const response = await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .set(asUser(ALICE));

    expect(response.status).toBe(200);
    expect(response.body).toEqual(entityCost);
    expect(catalog.getEntityByRef).toHaveBeenCalledWith(
      'component:default/payments',
      {
        credentials: expect.objectContaining({
          principal: expect.objectContaining({ userEntityRef: ALICE }),
        }),
      },
    );
  });

  it('answers a saved report and a tag from their annotations', async () => {
    const { server, requests } = await startBackend();

    const report = await request(server)
      .get('/api/costfluent/entity/default/component/checkout')
      .set(asUser(ALICE));
    const tag = await request(server)
      .get('/api/costfluent/entity/default/component/search')
      .set(asUser(ALICE));

    expect(report.status).toBe(200);
    expect(report.body.scope).toEqual({
      kind: 'costReport',
      costReportId: COST_REPORT_ID,
    });
    expect(report.body.unitCost.name).toBe('Orders');
    expect(tag.status).toBe(200);
    expect(
      requests
        .filter(url => url.pathname === '/v1/costs/summary')
        .map(url => url.searchParams.get('filter')),
    ).toEqual(["tags->>'service' = 'o''neil'"]);
  });

  it('answers 404 for an entity the caller may not see, and asks Costfluent nothing', async () => {
    const { server, requests } = await startBackend();

    const response = await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .set(asUser(BOB));

    expect(response.status).toBe(404);
    expect(requests).toEqual([]);
  });

  it('answers 404 for an entity without a Costfluent annotation, or none at all', async () => {
    const { server, requests } = await startBackend();

    const plain = await request(server)
      .get('/api/costfluent/entity/default/component/plain')
      .set(asUser(ALICE));
    const missing = await request(server)
      .get('/api/costfluent/entity/default/component/nothing')
      .set(asUser(ALICE));

    expect(plain.status).toBe(404);
    expect(plain.body.error.message).toContain('no Costfluent annotation');
    expect(missing.status).toBe(404);
    expect(requests).toEqual([]);
  });

  it('takes no scope from the request', async () => {
    const { server, requests } = await startBackend();

    const response = await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .query({
        [SEGMENT_ID_ANNOTATION]: 'seg_OtherSegment0000000000',
        segmentId: 'seg_OtherSegment0000000000',
        filter: "costs.provider = 'aws'",
        workspaceId: 'wsp_BBBBBBBBBBBBBBBBBBBBBB',
      })
      .set(asUser(ALICE));

    expect(response.status).toBe(200);
    const summary = requests.find(url => url.pathname === '/v1/costs/summary');
    expect(summary?.searchParams.get('filter')).toBe(
      `costs.segment = '${SEGMENT_ID}'`,
    );
    expect(summary?.searchParams.get('workspaceId')).toBe(
      'wsp_AAAAAAAAAAAAAAAAAAAAAA',
    );
  });

  it('refuses a segment id outside its form, or two annotations, with 400', async () => {
    const { server, requests } = await startBackend();

    const broken = await request(server)
      .get('/api/costfluent/entity/default/component/broken')
      .set(asUser(ALICE));
    const twice = await request(server)
      .get('/api/costfluent/entity/default/component/twice')
      .set(asUser(ALICE));

    expect(broken.status).toBe(400);
    expect(broken.body.error.message).toContain(SEGMENT_ID_ANNOTATION);
    expect(twice.status).toBe(400);
    expect(requests).toEqual([]);
  });

  it('maps a Costfluent refusal to a 502 naming its code', async () => {
    const { server } = await startBackend(url =>
      url.pathname === '/v1/segments'
        ? { status: 403, body: missingCapability }
        : undefined,
    );

    const response = await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .set(asUser(ALICE));

    expect(response.status).toBe(502);
    expect(response.body.error).toEqual(
      expect.objectContaining({
        name: 'CostfluentError',
        code: 'missing_capability',
        status: 403,
        requestId: 'req_stub',
      }),
    );
    expect(response.body.error.message).toContain('viewCostAllocation');
    expect(response.body.response).toEqual({ statusCode: 502 });
    expect(JSON.stringify(response.body)).not.toContain('cf_test');
  });

  it('answers 500 for a failure that is not a refusal, and caches nothing', async () => {
    let workspace: string | null = null;
    const { server } = await startBackend(url =>
      url.pathname === '/v1/me'
        ? {
            body: {
              organizationId: 'org_AAAAAAAAAAAAAAAAAAAAAA',
              workspaceId: workspace,
              defaultWorkspaceId: null,
              tokenType: 'organization',
              tokenName: 'Backstage',
              capabilities: [],
              agentWritesAllowed: false,
              consoleUrl: 'https://app.costfluent.com',
            },
          }
        : undefined,
    );

    const failed = await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .set(asUser(ALICE));
    workspace = 'wsp_AAAAAAAAAAAAAAAAAAAAAA';
    const retried = await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .set(asUser(ALICE));

    expect(failed.status).toBe(500);
    expect(retried.status).toBe(200);
  });

  it('serves a second read within the hour from the cache, and a read after it afresh', async () => {
    const { server, requests } = await startBackend();
    const read = () =>
      request(server)
        .get('/api/costfluent/entity/default/component/payments')
        .set(asUser(ALICE));
    const meReads = () =>
      requests.filter(url => url.pathname === '/v1/me').length;

    const first = await read();
    jest.setSystemTime(TODAY.getTime() + 59 * 60_000);
    const second = await read();

    expect(first.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(meReads()).toBe(1);

    jest.setSystemTime(TODAY.getTime() + 61 * 60_000);
    await read();
    expect(meReads()).toBe(2);
  });

  it('still asks the catalog before serving a cached answer', async () => {
    const { server, requests } = await startBackend();

    await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .set(asUser(ALICE));
    const bob = await request(server)
      .get('/api/costfluent/entity/default/component/payments')
      .set(asUser(BOB));

    expect(bob.status).toBe(404);
    expect(requests.filter(url => url.pathname === '/v1/me')).toHaveLength(1);
  });
});
