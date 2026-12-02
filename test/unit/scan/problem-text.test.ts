import { describe, expect, it } from 'vitest';

import { plain } from '../../../src/scan/problem-text';

describe('problem-text', () => {
  describe('plain()', () => {
    it('gives a plain problem with the text as it is', () => {
      const actual = plain('Unexpected argument: x');
      expect(actual).toStrictEqual({ kind: 'plain', text: 'Unexpected argument: x' });
    });
  });
});
