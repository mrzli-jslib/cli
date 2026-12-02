// Completing a half-typed line, and the text that Archon's completion contract
// prints for it.

export { complete, completeWords, completionOutput, formatCompletion } from './complete';
export { COMPLETION_KINDS } from './completion';
export type {
  Completion,
  CompletionBase,
  CompletionFiles,
  CompletionKind,
  CompletionWords,
} from './completion';
