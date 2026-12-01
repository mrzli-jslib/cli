# Backlog

Potential work, found by comparing the code with `docs/conventions/shared/`.

## 1. Check a declaration's consistency

The exported functions check a declaration's shape, but not its consistency.
These mistakes pass the check and give confusing behavior:

- two options or two subcommands with the same name,
- an option named `help` or `h`, which the help option shadows,
- a required positional argument after an optional one,
- a subcommand named `__complete`, which `read` takes as the completion
  request,
- a declaration that contains itself, on which the shape check overflows the
  stack instead of naming the part at fault.

A check would throw with the path of the part at fault, as the shape check
does.

## 2. Completion of comma lists

Added on 2026-12-01, from moving `.meta`'s `bin/dev` onto `cli`. A
suggestion function receives the values given before the word being
completed, but not the typed text of that word, so a text value that takes a
comma list, such as `--only a,b`, completes only a single name. `.meta`'s
completion used to complete each name in the list.
