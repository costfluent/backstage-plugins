import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { EntityCost } from '../api/types';

/**
 * The answer the backend's router test asserts for a segment, so both packages read one answer. It
 * lives outside both packages, since neither may import from the other, and is read rather than
 * imported for the same reason.
 */
export const segmentCost: EntityCost = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../../fixtures/entity-cost.json'),
    'utf8',
  ),
);
