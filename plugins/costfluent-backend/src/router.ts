import type {
  CacheService,
  HttpAuthService,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { NotFoundError } from '@backstage/errors';
import type { CatalogService } from '@backstage/plugin-catalog-node';
import express from 'express';
import Router from 'express-promise-router';

import { readScope, scopeKey } from './annotations';
import { readEntityCost } from './figures';
import type { Costfluent } from './sdk';
import type { EntityCost } from './types';

/** How long an answer is served from the cache: the shortest schedule a connection syncs on. */
export const CACHE_TTL = { hours: 1 };
/** The status a refusal from Costfluent answers with: the plugin's upstream failed, not the caller. */
const BAD_GATEWAY = 502;

export interface RouterOptions {
  costfluent: Costfluent;
  catalog: CatalogService;
  httpAuth: HttpAuthService;
  cache: CacheService;
  logger: LoggerService;
  now: () => Date;
}

export async function createRouter(
  options: RouterOptions,
): Promise<express.Router> {
  const { costfluent, catalog, httpAuth, cache, logger, now } = options;
  const router = Router();

  // The scope is read from the entity alone, which the catalog returns only to a caller allowed to
  // see it: nothing in the request can point the plugin's token at another scope.
  router.get('/entity/:namespace/:kind/:name', async (req, res) => {
    const credentials = await httpAuth.credentials(req);
    const entityRef = stringifyEntityRef({
      kind: req.params.kind,
      namespace: req.params.namespace,
      name: req.params.name,
    });
    const entity = await catalog.getEntityByRef(entityRef, { credentials });
    if (!entity) {
      throw new NotFoundError(`No entity ${entityRef}`);
    }
    const scope = readScope(entity.metadata.annotations);
    if (!scope) {
      throw new NotFoundError(`${entityRef} has no Costfluent annotation`);
    }

    const key = `entity:${entityRef}:${scopeKey(scope)}`;
    const cached = await cache.get<EntityCost>(key);
    if (cached) {
      res.json(cached);
      return;
    }

    let figures: EntityCost;
    try {
      figures = await readEntityCost(costfluent, scope, now());
    } catch (error) {
      if (!(error instanceof costfluent.CostfluentError)) {
        throw error;
      }
      logger.warn(`Costfluent refused the figures of ${entityRef}`, {
        status: error.status,
        code: error.code,
        requestId: error.requestId,
      });
      res.status(BAD_GATEWAY).json({
        error: {
          name: 'CostfluentError',
          message: error.message,
          code: error.code,
          status: error.status,
          requestId: error.requestId ?? null,
        },
        request: { method: req.method, url: req.originalUrl },
        response: { statusCode: BAD_GATEWAY },
      });
      return;
    }
    await cache.set(key, figures, { ttl: CACHE_TTL });
    res.json(figures);
  });

  return router;
}
