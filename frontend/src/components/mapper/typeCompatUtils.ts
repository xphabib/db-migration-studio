// A minimal browser-side type-compat check used for line coloring.
// The authoritative check runs on the backend during /validate.
type CompatStatus = 'compatible' | 'warn' | 'incompatible';

const compatMatrix: Record<string, Record<string, CompatStatus>> = {
  string: { string: 'compatible', number: 'incompatible', boolean: 'incompatible', date: 'warn', json: 'warn' },
  number: { string: 'compatible', number: 'compatible', boolean: 'warn', date: 'incompatible', json: 'incompatible' },
  boolean: { string: 'compatible', number: 'compatible', boolean: 'compatible', date: 'incompatible', json: 'incompatible' },
  date: { string: 'compatible', number: 'incompatible', boolean: 'incompatible', date: 'compatible', json: 'incompatible' },
  json: { string: 'compatible', number: 'incompatible', boolean: 'incompatible', date: 'incompatible', json: 'compatible' },
};

export function checkTypeCompatibilityFrontend(
  srcNormalized: string,
  dstNormalized: string
): CompatStatus {
  return compatMatrix[srcNormalized]?.[dstNormalized] ?? 'warn';
}
