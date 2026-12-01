import { describe, expect, it } from 'vitest';

import * as library from '../../src';

// Placeholder that lets an empty library pass `bun run verify`. Delete it with
// the first real test.
describe('index', () => {
  it('has no exports yet', () => {
    expect(Object.keys(library)).toEqual([]);
  });
});
