// A value read from its text, or why it cannot be; the problem names the
// value as subject, such as --kind or target.
export type ReadValue =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly problem: string };
