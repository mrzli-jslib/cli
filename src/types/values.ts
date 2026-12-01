// A problem's text as data, so that the width it wraps at is chosen only when
// it is printed.
export interface ProblemTextBase {
  readonly kind: 'plain' | 'choices';
}

// A sentence that does not wrap.
export interface ProblemTextPlain extends ProblemTextBase {
  readonly kind: 'plain';
  readonly text: string;
}

// Values outside the choices, whose list of choices may wrap.
export interface ProblemTextChoices extends ProblemTextBase {
  readonly kind: 'choices';
  // The value's name, such as --kind or target.
  readonly subject: string;
  readonly values: readonly string[];
  readonly choices: readonly string[];
}

export type ProblemText = ProblemTextPlain | ProblemTextChoices;

export interface ReadValueBase {
  readonly kind: 'value' | 'problem';
}

export interface ReadValueValue extends ReadValueBase {
  readonly kind: 'value';
  readonly value: unknown;
}

// Why the text is not a value; the problem names the value as subject.
export interface ReadValueProblem extends ReadValueBase {
  readonly kind: 'problem';
  readonly problem: ProblemText;
}

// A value read from its text, or why it cannot be.
export type ReadValue = ReadValueValue | ReadValueProblem;
