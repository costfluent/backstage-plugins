import { readFileSync } from 'node:fs';

import { resolvePackagePath } from '@backstage/backend-plugin-api';

import type { EntityCost } from '../types';

/**
 * The answer for the segment of `api.ts` on its day, which the router test asserts and the card's
 * tests render. It lives outside both packages, since neither may import from the other, and is read
 * rather than imported for the same reason.
 */
export const segmentCost: EntityCost = JSON.parse(
  readFileSync(
    resolvePackagePath(
      '@costfluent/backstage-plugin-backend',
      '../../fixtures/entity-cost.json',
    ),
    'utf8',
  ),
);
