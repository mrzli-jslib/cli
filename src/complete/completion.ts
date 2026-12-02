/** The kinds of completion. */
export const COMPLETION_KINDS = ['files', 'words'] as const;
/** A kind of completion, such as `'words'`. */
export type CompletionKind = (typeof COMPLETION_KINDS)[number];

/** The field that every completion has. */
export interface CompletionBase {
  /** Which completion it is. */
  readonly kind: CompletionKind;
}

/**
 * The shell completes file names, for a path.
 *
 * @example
 * const completion: CompletionFiles = { kind: 'files' };
 */
export interface CompletionFiles extends CompletionBase {
  readonly kind: 'files';
}

/**
 * The whole words that can replace the word being typed.
 *
 * @example
 * const completion: CompletionWords = { kind: 'words', words: ['--kind=code'] };
 */
export interface CompletionWords extends CompletionBase {
  readonly kind: 'words';
  readonly words: readonly string[];
}

/** What can come next on a half-typed line. */
export type Completion = CompletionFiles | CompletionWords;
