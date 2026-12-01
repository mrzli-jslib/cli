# Cli

Declare command-line commands once to parse, document and complete them.

## API

- `parse(program, words, width = 80)` reads a program's words by its declaration.
- `usageError(command, prefix, problem, width = 80)` gives a command's own usage error.
- `USAGE_EXIT_CODE` is the exit code of a usage error, 2.
- `usage(command, prefix, width = 80)` and `help(command, prefix, width = 80)`
  give the usage texts, wrapped at the width.
- `complete(command, words)` completes a half-typed line.
- `completionOutput(completion)` formats a completion for Archon's contract.
- The types `Command` and its parts describe a declaration, and `Values`,
  `ParseResult` and `Completion` the results.

## License

MIT. See [LICENSE](LICENSE).
