# Cli

Declare command-line commands once to parse, document and complete them.

## API

- `parse(command, words, prefix)` reads a command's words by its declaration.
- `usageError(command, prefix, problem)` gives a command's own usage error.
- `USAGE_EXIT_CODE` is the exit code of a usage error, 2.
- `usage(command, prefix)` and `help(command, prefix)` give the usage texts.
- `complete(command, words)` completes a half-typed line.
- `completionOutput(completion)` formats a completion for Archon's contract.
- The types `Command` and its parts describe a declaration, and `Values`,
  `ParseResult` and `Completion` the results.

## License

MIT. See [LICENSE](LICENSE).
