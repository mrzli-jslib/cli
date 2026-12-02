import { describe, expect, it } from 'vitest';

import { wrapWords } from '../../../src/usage/wrap';

describe('wrap', () => {
  describe('wrapWords()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly words: readonly string[];
        readonly width: number;
        readonly first: string;
        readonly rest: string;
        readonly expected: readonly string[];
      }
      const EXAMPLES: readonly Example[] = [
        {
          description: 'puts all the words on one line when they fit',
          words: ['a', 'b', 'c'],
          width: 10,
          first: '',
          rest: '',
          expected: ['a b c'],
        },
        {
          description: 'keeps a line whose length is exactly the width',
          words: ['ab', 'cd'],
          width: 5,
          first: '',
          rest: '',
          expected: ['ab cd'],
        },
        {
          description: 'starts the next line with the rest prefix when a word would pass the width',
          words: ['aaa', 'bbb', 'ccc'],
          width: 7,
          first: '',
          rest: '  ',
          expected: ['aaa bbb', '  ccc'],
        },
        {
          description: 'counts the rest prefix in the width of each further line',
          words: ['aaa', 'bbb', 'ccc', 'ddd'],
          width: 7,
          first: '',
          rest: '  ',
          expected: ['aaa bbb', '  ccc', '  ddd'],
        },
        {
          description: 'starts the first line with the first prefix',
          words: ['a', 'b'],
          width: 10,
          first: '> ',
          rest: '  ',
          expected: ['> a b'],
        },
        {
          description: 'counts the first prefix in the width of the first line',
          words: ['aaa', 'bbb'],
          width: 7,
          first: '> ',
          rest: '  ',
          expected: ['> aaa', '  bbb'],
        },
        {
          description: 'keeps a word wider than the width whole, on a line of its own',
          words: ['x', 'abcdefghij', 'y'],
          width: 5,
          first: '',
          rest: '  ',
          expected: ['x', '  abcdefghij', '  y'],
        },
        {
          description: 'keeps a first word wider than the width whole',
          words: ['abcdefghij', 'y'],
          width: 5,
          first: '',
          rest: '  ',
          expected: ['abcdefghij', '  y'],
        },
        {
          description:
            'keeps a first word wider than the width on the first line, after the first prefix',
          words: ['abcdefghij', 'y'],
          width: 5,
          first: '> ',
          rest: '  ',
          expected: ['> abcdefghij', '  y'],
        },
        {
          description: 'gives only the first prefix for no words',
          words: [],
          width: 10,
          first: 'Usage: ',
          rest: '',
          expected: ['Usage: '],
        },
      ];
      for (const { description, words, width, first, rest, expected } of EXAMPLES) {
        it(description, () => {
          const actual = wrapWords(words, width, first, rest);
          expect(actual).toEqual(expected);
        });
      }
    });
  });
});
