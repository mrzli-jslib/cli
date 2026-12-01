// The words on lines of at most width characters, one space between two
// words: the first line starts with first, each further line with rest. A word
// wider than its line stays whole, on a line of its own.
export function wrapWords(
  words: readonly string[],
  width: number,
  first: string,
  rest: string,
): readonly string[] {
  return words.reduce<readonly string[]>(
    (lines, word) => {
      const last = lines[lines.length - 1] ?? '';
      if (lines.length === 1 && last === first) {
        return [`${first}${word}`];
      }
      return last.length + 1 + word.length > width
        ? [...lines, `${rest}${word}`]
        : [...lines.slice(0, -1), `${last} ${word}`];
    },
    [first],
  );
}
