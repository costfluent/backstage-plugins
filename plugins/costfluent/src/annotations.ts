import type { Entity } from '@backstage/catalog-model';

/** A Costfluent segment's id, `seg_...`, whose cost the entity is. */
export const SEGMENT_ID_ANNOTATION = 'costfluent.com/segment-id';
/** A saved Costfluent cost report's id, `crp_...`, whose figures the entity shows. */
export const COST_REPORT_ID_ANNOTATION = 'costfluent.com/cost-report-id';
/** A tag the entity's cost carries, written `key=value`. */
export const TAG_ANNOTATION = 'costfluent.com/tag';

const COSTFLUENT_ANNOTATIONS = [
  SEGMENT_ID_ANNOTATION,
  COST_REPORT_ID_ANNOTATION,
  TAG_ANNOTATION,
];

/** Whether the entity names a Costfluent scope, so the card belongs on its page. */
export function isCostfluentAvailable(entity: Entity): boolean {
  const annotations = entity.metadata.annotations ?? {};
  return COSTFLUENT_ANNOTATIONS.some(
    name => (annotations[name] ?? '').trim() !== '',
  );
}
