export class CliError extends Error {
  constructor(message: string, readonly exitCode = 1) {
    super(message);
    this.name = "CliError";
  }
}

export function reportError(error: unknown): never {
  const message = error instanceof Error ? error.message : "An unexpected error occurred.";
  process.stderr.write(`Error: ${message}\n`);
  process.exit(error instanceof CliError ? error.exitCode : 1);
}
