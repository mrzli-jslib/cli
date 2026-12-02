import type { ProblemText } from '../scan';
import { wrapWords } from './wrap';

// A problem's text, wrapped at the width. For values outside the choices, the
// list of choices follows on the same line when it fits and otherwise wraps
// on lines of their own, indented by two spaces.
export function formatProblem(problem: ProblemText, width: number): string {
  if (problem.kind === 'plain') {
    return problem.text;
  }
  const { subject, values, choices } = problem;
  const head = `Invalid ${subject}: ${values.join(', ')}; the choices:`;
  const line = `${head} ${choices.join(', ')}.`;
  if (line.length <= width) {
    return line;
  }
  const items = choices.map((choice, index) =>
    index < choices.length - 1 ? `${choice},` : `${choice}.`,
  );
  const lines = wrapWords(items, width, '  ', '  ');
  return [head, ...lines].join('\n');
}
