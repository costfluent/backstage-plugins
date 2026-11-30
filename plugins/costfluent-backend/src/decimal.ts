/**
 * Exact arithmetic on the Public API's decimal strings, so a sum of amounts never passes through a
 * binary float and drifts from what the console shows.
 */
interface Fixed {
  units: bigint;
  scale: number;
}

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

function parse(text: string): Fixed {
  const match = DECIMAL.exec(text);
  if (!match) {
    throw new TypeError(`${JSON.stringify(text)} is not a decimal amount`);
  }
  const [, sign, whole, fraction = ''] = match;
  const units = BigInt(`${whole}${fraction}`);
  return { units: sign === '-' ? -units : units, scale: fraction.length };
}

function align(value: Fixed, scale: number): bigint {
  return value.units * 10n ** BigInt(scale - value.scale);
}

function format({ units, scale }: Fixed): string {
  const negative = units < 0n;
  const digits = (negative ? -units : units)
    .toString()
    .padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const fraction = scale > 0 ? `.${digits.slice(digits.length - scale)}` : '';
  return `${negative ? '-' : ''}${whole}${fraction}`;
}

/** The exact sum, at the largest scale of its terms; `0` for none. */
export function sumDecimals(values: readonly string[]): string {
  const parsed = values.map(parse);
  const scale = Math.max(0, ...parsed.map(value => value.scale));
  const units = parsed.reduce(
    (total, value) => total + align(value, scale),
    0n,
  );
  return format({ units, scale });
}

/** `minuend - subtrahend`, exactly. */
export function subtractDecimals(minuend: string, subtrahend: string): string {
  const a = parse(minuend);
  const b = parse(subtrahend);
  const scale = Math.max(a.scale, b.scale);
  return format({ units: align(a, scale) - align(b, scale), scale });
}

/** Orders two decimal strings by their absolute value, largest first. */
export function compareMagnitudeDescending(
  left: string,
  right: string,
): number {
  const a = parse(left);
  const b = parse(right);
  const scale = Math.max(a.scale, b.scale);
  const x = align(a, scale);
  const y = align(b, scale);
  const absX = x < 0n ? -x : x;
  const absY = y < 0n ? -y : y;
  if (absX === absY) {
    return 0;
  }
  return absX > absY ? -1 : 1;
}
