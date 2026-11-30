import { InputError } from '@backstage/errors';

import type { EntityCostScope } from './types';

/** A Costfluent segment's id, `seg_...`, whose cost the entity is. */
export const SEGMENT_ID_ANNOTATION = 'costfluent.com/segment-id';
/** A saved Costfluent cost report's id, `crp_...`, whose figures the entity shows. */
export const COST_REPORT_ID_ANNOTATION = 'costfluent.com/cost-report-id';
/** A tag the entity's cost carries, written `key=value`. */
export const TAG_ANNOTATION = 'costfluent.com/tag';

export const COSTFLUENT_ANNOTATIONS = [
  SEGMENT_ID_ANNOTATION,
  COST_REPORT_ID_ANNOTATION,
  TAG_ANNOTATION,
] as const;

// A public id is its prefix and a GUID in unpadded base64url, 22 characters.
const SEGMENT_ID = /^seg_[A-Za-z0-9_-]{22}$/;
const COST_REPORT_ID = /^crp_[A-Za-z0-9_-]{22}$/;
// A tag travels inside the filter text, quoted; control characters have no place in a key or value.
const MAX_TAG_KEY_LENGTH = 128;
const MAX_TAG_VALUE_LENGTH = 256;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

export type CostfluentScope = EntityCostScope;

/**
 * The one scope the entity's annotations name, or undefined when they name none. Two or more, or
 * one outside its form, is refused: the card would otherwise show a cost nobody chose.
 */
export function readScope(
  annotations: Record<string, string> | undefined,
): CostfluentScope | undefined {
  // An empty value names nothing, as the card reads it.
  const present = COSTFLUENT_ANNOTATIONS.filter(
    name => (annotations?.[name] ?? '').trim() !== '',
  );
  if (present.length === 0 || !annotations) {
    return undefined;
  }
  if (present.length > 1) {
    throw new InputError(
      `The entity names ${present.join(
        ' and ',
      )}; give it exactly one Costfluent annotation`,
    );
  }
  const name = present[0];
  const value = (annotations[name] ?? '').trim();
  switch (name) {
    case SEGMENT_ID_ANNOTATION:
      if (!SEGMENT_ID.test(value)) {
        throw new InputError(
          `${SEGMENT_ID_ANNOTATION} must be a segment id such as seg_AbCdEfGhIjKlMnOpQrStUv, not ${JSON.stringify(
            value,
          )}`,
        );
      }
      return { kind: 'segment', segmentId: value };
    case COST_REPORT_ID_ANNOTATION:
      if (!COST_REPORT_ID.test(value)) {
        throw new InputError(
          `${COST_REPORT_ID_ANNOTATION} must be a cost report id such as crp_AbCdEfGhIjKlMnOpQrStUv, not ${JSON.stringify(
            value,
          )}`,
        );
      }
      return { kind: 'costReport', costReportId: value };
    default:
      return readTag(value);
  }
}

function readTag(text: string): CostfluentScope {
  const separator = text.indexOf('=');
  const key = separator < 0 ? '' : text.slice(0, separator).trim();
  const value = separator < 0 ? '' : text.slice(separator + 1).trim();
  if (
    key.length === 0 ||
    value.length === 0 ||
    key.length > MAX_TAG_KEY_LENGTH ||
    value.length > MAX_TAG_VALUE_LENGTH ||
    CONTROL_CHARACTER.test(key) ||
    CONTROL_CHARACTER.test(value)
  ) {
    throw new InputError(
      `${TAG_ANNOTATION} must be key=value, a key of 1 to ${MAX_TAG_KEY_LENGTH} and a value of 1 to ${MAX_TAG_VALUE_LENGTH} characters, not ${JSON.stringify(
        text,
      )}`,
    );
  }
  return { kind: 'tag', key, value };
}

/** The scope as one string, so a changed annotation never reads another scope's cached answer. */
export function scopeKey(scope: CostfluentScope): string {
  switch (scope.kind) {
    case 'segment':
      return `segment:${scope.segmentId}`;
    case 'costReport':
      return `costReport:${scope.costReportId}`;
    default:
      return `tag:${JSON.stringify([scope.key, scope.value])}`;
  }
}
