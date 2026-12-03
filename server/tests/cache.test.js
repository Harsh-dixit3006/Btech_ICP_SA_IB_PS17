import assert from 'node:assert/strict';
import test from 'node:test';
import { keyFor } from '../src/generator/cache.js';

test('Generation cache keys are stable and change with generated inputs', () => {
  const first = {
    config: {
      store: { name: 'Chrono Lab', currency: 'USD' },
      options: { payments: { provider: 'mock' } },
    },
  };
  const reordered = {
    config: {
      options: { payments: { provider: 'mock' } },
      store: { currency: 'USD', name: 'Chrono Lab' },
    },
  };

  assert.equal(keyFor(first), keyFor(reordered));
  assert.notEqual(
    keyFor(first),
    keyFor({ ...first, config: { ...first.config, store: { name: 'Different Store' } } })
  );
});
