import { describe, it, expect } from 'vitest';
import { checkTypeCompatibility } from '../src/shared/utils/type-mapper';

describe('type-mapper.ts', () => {
  describe('compatible pairs', () => {
    it('VARCHAR → TEXT is compatible', () => {
      expect(checkTypeCompatibility('varchar', 'text').status).toBe('compatible');
    });

    it('INT → BIGINT is compatible', () => {
      expect(checkTypeCompatibility('int', 'bigint').status).toBe('compatible');
    });

    it('JSON → JSONB is compatible', () => {
      expect(checkTypeCompatibility('json', 'jsonb').status).toBe('compatible');
    });

    it('same type is always compatible', () => {
      expect(checkTypeCompatibility('text', 'text').status).toBe('compatible');
      expect(checkTypeCompatibility('int', 'int').status).toBe('compatible');
      expect(checkTypeCompatibility('boolean', 'boolean').status).toBe('compatible');
    });

    it('BOOLEAN → INT is compatible', () => {
      expect(checkTypeCompatibility('boolean', 'int').status).toBe('compatible');
    });
  });

  describe('warn pairs', () => {
    it('TINYINT(1) → BOOLEAN is warn', () => {
      expect(checkTypeCompatibility('tinyint', 'boolean').status).toBe('warn');
    });

    it('DATETIME → TIMESTAMP is warn', () => {
      expect(checkTypeCompatibility('datetime', 'timestamp').status).toBe('warn');
    });

    it('INT → BOOLEAN is warn (auto-convert)', () => {
      expect(checkTypeCompatibility('int', 'boolean').status).toBe('warn');
    });

    it('FLOAT → INT is warn (truncation)', () => {
      expect(checkTypeCompatibility('float', 'integer').status).toBe('warn');
    });
  });

  describe('incompatible pairs', () => {
    it('TEXT → INTEGER is incompatible', () => {
      expect(checkTypeCompatibility('text', 'integer').status).toBe('incompatible');
    });

    it('TEXT → INT is incompatible', () => {
      expect(checkTypeCompatibility('varchar', 'int').status).toBe('incompatible');
    });

    it('BLOB → TEXT is incompatible', () => {
      expect(checkTypeCompatibility('blob', 'text').status).toBe('incompatible');
    });
  });
});
