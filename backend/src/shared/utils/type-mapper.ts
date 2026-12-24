type CompatStatus = 'compatible' | 'warn' | 'incompatible';

interface CompatResult {
  status: CompatStatus;
  message?: string;
}

// Normalize DB-specific type strings to canonical groups
function normalizeType(rawType: string): string {
  const t = rawType.toLowerCase().replace(/\s*\(.*\)/, '');
  if (['varchar', 'text', 'char', 'tinytext', 'mediumtext', 'longtext', 'character varying'].includes(t)) return 'text';
  if (['int', 'integer', 'bigint', 'smallint', 'tinyint', 'mediumint', 'serial', 'bigserial'].includes(t)) return 'int';
  if (['float', 'double', 'decimal', 'numeric', 'real', 'double precision'].includes(t)) return 'float';
  if (['boolean', 'bool'].includes(t)) return 'boolean';
  if (['date'].includes(t)) return 'date';
  // Keep MySQL DATETIME and PostgreSQL TIMESTAMP distinct so cross-DB mapping warns on TZ differences
  if (['datetime'].includes(t)) return 'datetime';
  if (['timestamp', 'timestamp without time zone', 'timestamp with time zone'].includes(t)) return 'timestamp';
  if (['json', 'jsonb'].includes(t)) return 'json';
  if (['blob', 'binary', 'varbinary', 'bytea'].includes(t)) return 'binary';
  if (t === 'tinyint(1)' || t === 'tinyint') return 'tinyint1';
  return t;
}

// Compatibility matrix: [source, dest] -> result
const MATRIX: Record<string, Record<string, CompatResult>> = {
  text: {
    text: { status: 'compatible' },
    int: { status: 'incompatible', message: 'TEXT cannot be cast to INTEGER' },
    float: { status: 'incompatible', message: 'TEXT cannot be cast to FLOAT' },
    boolean: { status: 'incompatible', message: 'TEXT cannot be cast to BOOLEAN' },
    date: { status: 'warn', message: 'TEXT→DATE: only valid if value is ISO date string' },
    datetime: { status: 'warn', message: 'TEXT→DATETIME: only valid if value is ISO datetime string' },
    json: { status: 'warn', message: 'TEXT→JSON: value must be valid JSON string' },
  },
  int: {
    int: { status: 'compatible' },
    float: { status: 'compatible' },
    text: { status: 'compatible' },
    boolean: { status: 'warn', message: 'INT→BOOLEAN: 0=false, non-zero=true (auto-convert)' },
    date: { status: 'incompatible', message: 'INT cannot be cast to DATE' },
    datetime: { status: 'incompatible', message: 'INT cannot be cast to DATETIME' },
    json: { status: 'incompatible', message: 'INT cannot be cast to JSON' },
  },
  float: {
    float: { status: 'compatible' },
    int: { status: 'warn', message: 'FLOAT→INT: decimal part will be truncated' },
    text: { status: 'compatible' },
    boolean: { status: 'incompatible', message: 'FLOAT cannot be cast to BOOLEAN' },
  },
  boolean: {
    boolean: { status: 'compatible' },
    int: { status: 'compatible' },
    text: { status: 'compatible' },
    tinyint1: { status: 'compatible' },
  },
  tinyint1: {
    boolean: { status: 'warn', message: 'MySQL TINYINT(1)→BOOLEAN: auto-convert (0=false, 1=true)' },
    int: { status: 'compatible' },
    text: { status: 'compatible' },
    tinyint1: { status: 'compatible' },
  },
  datetime: {
    datetime: { status: 'compatible' },
    timestamp: { status: 'warn', message: 'DATETIME→TIMESTAMP: timezone differences may apply' },
    date: { status: 'warn', message: 'DATETIME→DATE: time part will be dropped' },
    text: { status: 'compatible' },
  },
  timestamp: {
    timestamp: { status: 'compatible' },
    datetime: { status: 'warn', message: 'TIMESTAMP→DATETIME: timezone information may be lost' },
    date: { status: 'warn', message: 'TIMESTAMP→DATE: time part will be dropped' },
    text: { status: 'compatible' },
  },
  date: {
    date: { status: 'compatible' },
    datetime: { status: 'compatible' },
    text: { status: 'compatible' },
  },
  json: {
    json: { status: 'compatible' },
    text: { status: 'compatible' },
  },
  binary: {
    binary: { status: 'compatible' },
    text: { status: 'incompatible', message: 'Binary data cannot be cast to TEXT' },
  },
};

export function checkTypeCompatibility(
  sourceType: string,
  destType: string
): CompatResult {
  const src = normalizeType(sourceType);
  const dst = normalizeType(destType);

  if (src === dst) return { status: 'compatible' };

  const row = MATRIX[src];
  if (!row) return { status: 'warn', message: `Unknown source type: ${sourceType}` };

  return row[dst] ?? { status: 'warn', message: `No explicit rule for ${sourceType}→${destType}` };
}

export function normalizeDbType(
  rawType: string
): 'string' | 'number' | 'boolean' | 'date' | 'json' {
  const n = normalizeType(rawType);
  if (['text'].includes(n)) return 'string';
  if (['int', 'float', 'tinyint1'].includes(n)) return 'number';
  if (n === 'boolean') return 'boolean';
  if (['date', 'datetime', 'timestamp'].includes(n)) return 'date';
  if (n === 'json') return 'json';
  return 'string';
}
