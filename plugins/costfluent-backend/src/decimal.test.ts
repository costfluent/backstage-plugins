import {
  compareMagnitudeDescending,
  subtractDecimals,
  sumDecimals,
} from './decimal';

describe('sumDecimals', () => {
  it('adds exactly at the largest scale', () => {
    expect(sumDecimals(['0.1', '0.2'])).toBe('0.3');
    expect(sumDecimals(['1.005', '2', '-0.5'])).toBe('2.505');
    expect(sumDecimals(['99999999999999999999.99', '0.01'])).toBe(
      '100000000000000000000.00',
    );
  });

  it('is 0 for no terms', () => {
    expect(sumDecimals([])).toBe('0');
  });

  it('keeps a sign below one', () => {
    expect(sumDecimals(['-0.05'])).toBe('-0.05');
  });

  it('refuses text that is not a decimal', () => {
    expect(() => sumDecimals(['1e3'])).toThrow(TypeError);
    expect(() => sumDecimals(['NaN'])).toThrow(TypeError);
  });
});

describe('subtractDecimals', () => {
  it('subtracts exactly, either sign', () => {
    expect(subtractDecimals('100.25', '30.10')).toBe('70.15');
    expect(subtractDecimals('5.00', '50.00')).toBe('-45.00');
    expect(subtractDecimals('1.00', '0')).toBe('1.00');
    expect(subtractDecimals('0.3', '0.30')).toBe('0.00');
  });
});

describe('compareMagnitudeDescending', () => {
  it('orders by absolute value, largest first', () => {
    expect(
      ['1.00', '-45.00', '70.15', '0'].sort(compareMagnitudeDescending),
    ).toEqual(['70.15', '-45.00', '1.00', '0']);
    expect(compareMagnitudeDescending('-2.0', '2')).toBe(0);
  });
});
