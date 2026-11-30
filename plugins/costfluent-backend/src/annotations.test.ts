import { InputError } from '@backstage/errors';

import {
  COST_REPORT_ID_ANNOTATION,
  readScope,
  scopeKey,
  SEGMENT_ID_ANNOTATION,
  TAG_ANNOTATION,
} from './annotations';

describe('readScope', () => {
  it('reads none from an entity without a Costfluent annotation', () => {
    expect(readScope(undefined)).toBeUndefined();
    expect(readScope({ 'backstage.io/techdocs-ref': 'dir:.' })).toBeUndefined();
  });

  it('reads a segment id', () => {
    expect(
      readScope({ [SEGMENT_ID_ANNOTATION]: ' seg_PaymentsSegment000000A ' }),
    ).toEqual({ kind: 'segment', segmentId: 'seg_PaymentsSegment000000A' });
  });

  it('reads a cost report id', () => {
    expect(
      readScope({ [COST_REPORT_ID_ANNOTATION]: 'crp_CheckoutReport0000000A' }),
    ).toEqual({
      kind: 'costReport',
      costReportId: 'crp_CheckoutReport0000000A',
    });
  });

  it('reads a tag, split at the first equals sign', () => {
    expect(readScope({ [TAG_ANNOTATION]: 'service = a=b ' })).toEqual({
      kind: 'tag',
      key: 'service',
      value: 'a=b',
    });
    expect(readScope({ [TAG_ANNOTATION]: "owner=o'neil" })).toEqual({
      kind: 'tag',
      key: 'owner',
      value: "o'neil",
    });
  });

  it.each([
    [SEGMENT_ID_ANNOTATION, 'seg_short'],
    [SEGMENT_ID_ANNOTATION, 'crp_CheckoutReport0000000A'],
    [SEGMENT_ID_ANNOTATION, "seg_PaymentsSegment00000' OR"],
    [SEGMENT_ID_ANNOTATION, 'seg_PaymentsSegment000000AB'],
    [COST_REPORT_ID_ANNOTATION, 'seg_PaymentsSegment000000A'],
    [COST_REPORT_ID_ANNOTATION, 'crp_Checkout/Report000000A'],
    [TAG_ANNOTATION, 'service'],
    [TAG_ANNOTATION, '=payments'],
    [TAG_ANNOTATION, 'service='],
    [TAG_ANNOTATION, 'service=a\nb'],
    [TAG_ANNOTATION, `${'k'.repeat(129)}=v`],
    [TAG_ANNOTATION, `k=${'v'.repeat(257)}`],
  ])('refuses %s: %j', (name, value) => {
    expect(() => readScope({ [name]: value })).toThrow(InputError);
  });

  it('takes a tag at its longest allowed key and value', () => {
    expect(
      readScope({ [TAG_ANNOTATION]: `${'k'.repeat(128)}=${'v'.repeat(256)}` }),
    ).toEqual(expect.objectContaining({ kind: 'tag' }));
  });

  it('reads an empty annotation as none, as the card does', () => {
    expect(readScope({ [SEGMENT_ID_ANNOTATION]: '  ' })).toBeUndefined();
    expect(
      readScope({
        [SEGMENT_ID_ANNOTATION]: '',
        [TAG_ANNOTATION]: 'service=payments',
      }),
    ).toEqual({ kind: 'tag', key: 'service', value: 'payments' });
  });

  it('refuses two annotations, naming both', () => {
    expect(() =>
      readScope({
        [SEGMENT_ID_ANNOTATION]: 'seg_PaymentsSegment000000A',
        [TAG_ANNOTATION]: 'service=payments',
      }),
    ).toThrow(`${SEGMENT_ID_ANNOTATION} and ${TAG_ANNOTATION}`);
  });
});

describe('scopeKey', () => {
  it('differs for every scope, a tag containing a colon included', () => {
    const keys = [
      scopeKey({ kind: 'segment', segmentId: 'seg_PaymentsSegment000000A' }),
      scopeKey({
        kind: 'costReport',
        costReportId: 'crp_CheckoutReport0000000A',
      }),
      scopeKey({ kind: 'tag', key: 'a:b', value: 'c' }),
      scopeKey({ kind: 'tag', key: 'a', value: 'b:c' }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });
});
