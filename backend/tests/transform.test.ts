import { describe, it, expect } from 'vitest';
import { applyTransform } from '../src/shared/utils/transform';
import type { TransformRule } from '../src/modules/mapping/mapping.types';

describe('transform.ts', () => {
  describe('static_value', () => {
    it('returns the static value regardless of input', async () => {
      const rule: TransformRule = { type: 'static_value', staticValue: 42 };
      expect(await applyTransform(rule, 'anything', {})).toBe(42);
    });

    it('handles null static value', async () => {
      const rule: TransformRule = { type: 'static_value', staticValue: null };
      expect(await applyTransform(rule, 'anything', {})).toBe(null);
    });
  });

  describe('value_map', () => {
    const rule: TransformRule = {
      type: 'value_map',
      valueMap: { active: 1, inactive: 0 },
    };

    it('maps known values', async () => {
      expect(await applyTransform(rule, 'active', {})).toBe(1);
      expect(await applyTransform(rule, 'inactive', {})).toBe(0);
    });

    it('passes through unknown values', async () => {
      expect(await applyTransform(rule, 'pending', {})).toBe('pending');
    });
  });

  describe('split', () => {
    it('splits by space and returns index 0', async () => {
      const rule: TransformRule = { type: 'split', splitBy: ' ', splitIndex: 0 };
      expect(await applyTransform(rule, 'John Doe', {})).toBe('John');
    });

    it('returns index 1', async () => {
      const rule: TransformRule = { type: 'split', splitBy: ' ', splitIndex: 1 };
      expect(await applyTransform(rule, 'John Doe', {})).toBe('Doe');
    });

    it('returns null if index out of range', async () => {
      const rule: TransformRule = { type: 'split', splitBy: ' ', splitIndex: 5 };
      expect(await applyTransform(rule, 'John', {})).toBeNull();
    });

    it('splits by comma', async () => {
      const rule: TransformRule = { type: 'split', splitBy: ',', splitIndex: 2 };
      expect(await applyTransform(rule, 'a,b,c,d', {})).toBe('c');
    });
  });

  describe('concat', () => {
    it('joins fields from the row', async () => {
      const rule: TransformRule = { type: 'concat', concatFields: ['first', 'last'], concatSeparator: ' ' };
      expect(await applyTransform(rule, undefined, { first: 'John', last: 'Doe' })).toBe('John Doe');
    });

    it('uses empty separator by default', async () => {
      const rule: TransformRule = { type: 'concat', concatFields: ['a', 'b'], concatSeparator: '' };
      expect(await applyTransform(rule, undefined, { a: 'foo', b: 'bar' })).toBe('foobar');
    });

    it('handles missing fields gracefully', async () => {
      const rule: TransformRule = { type: 'concat', concatFields: ['x', 'y'], concatSeparator: '-' };
      expect(await applyTransform(rule, undefined, { x: 'hello' })).toBe('hello-');
    });
  });

  describe('expression', () => {
    it('evaluates a simple JS expression', async () => {
      const rule: TransformRule = { type: 'expression', expression: 'value.toUpperCase()' };
      expect(await applyTransform(rule, 'hello', {})).toBe('HELLO');
    });

    it('can access row fields via row object', async () => {
      const rule: TransformRule = { type: 'expression', expression: 'row.first + " " + row.last' };
      expect(await applyTransform(rule, null, { first: 'Jane', last: 'Smith' })).toBe('Jane Smith');
    });

    it('throws on invalid expression', async () => {
      const rule: TransformRule = { type: 'expression', expression: 'undeclaredFunction()' };
      await expect(applyTransform(rule, 'x', {})).rejects.toThrow('Expression evaluation failed');
    });
  });
});
