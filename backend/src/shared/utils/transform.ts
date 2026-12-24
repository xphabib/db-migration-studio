import { runInNewContext } from 'vm';
import type { TransformRule } from '../../modules/mapping/mapping.types';
import { AppError } from '../errors/AppError';

export async function applyTransform(
  rule: TransformRule,
  value: unknown,
  row: Record<string, unknown>
): Promise<unknown> {
  switch (rule.type) {
    case 'static_value':
      return rule.staticValue;

    case 'value_map': {
      if (!rule.valueMap) return value;
      const key = String(value);
      return Object.prototype.hasOwnProperty.call(rule.valueMap, key)
        ? rule.valueMap[key]
        : value;
    }

    case 'expression': {
      if (!rule.expression) return value;
      return runSandboxedExpression(rule.expression, value, row);
    }

    case 'split': {
      if (!rule.splitBy) return value;
      const parts = String(value ?? '').split(rule.splitBy);
      return parts[rule.splitIndex ?? 0] ?? null;
    }

    case 'concat': {
      if (!rule.concatFields) return value;
      const sep = rule.concatSeparator ?? '';
      return rule.concatFields.map(f => String(row[f] ?? '')).join(sep);
    }

    default:
      return value;
  }
}

function runSandboxedExpression(
  expression: string,
  value: unknown,
  row: Record<string, unknown>
): unknown {
  // Sandbox: only exposes `value` and `row` — no access to require, process, etc.
  const sandbox = Object.freeze({ value, row });
  try {
    const result = runInNewContext(
      `(function(value, row) { return (${expression}); })(value, row)`,
      sandbox,
      { timeout: 1000, filename: 'transform-expression' }
    );
    return result;
  } catch (err) {
    throw AppError.badRequest(
      `Expression evaluation failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}
