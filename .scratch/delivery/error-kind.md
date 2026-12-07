# Queue: the kind of a read error

## 1. The error outcome names its kind

From trading-lab's handoff (report which required positional argument is
missing), passed in by the owner on 2026-12-07; the owner chose the design
(CN P1c) over a second one-off field (`missingPositional`) and over showing
the whole help for a missing positional.

`read`'s error outcome gets one field that says what went wrong, a
discriminated union, in place of `missingSubcommand`:
`problem?: { kind: 'missing-subcommand' } | { kind: 'missing-positional';
name: string }`, where `name` is the argument's name as the command declares
it (such as `'app'`). It is set only when that is the only thing wrong, as
`missingSubcommand` is today, and left out for other errors; later cases
become new kinds, not new fields. `missingSubcommand` is removed (a breaking
change the owner accepts; trading-lab, its one user, gets a handoff).
Messages and exit codes stay as they are: a missing subcommand still shows
the command's whole help, a missing positional still shows its problem and
usage. The README's `read` section documents the field and its kinds where it
documents `missingSubcommand` today, with how a program adds to the help or
the error by kind. Tests: each kind, including a command with options given
and one with passed-on words after `--`; that `problem` is left out when
something else is wrong too.

Model: Sonnet (a decided interface change in one unit); review on Opus.
Branch `error-kind`. Status: in progress, started 2026-12-07 06:10.
