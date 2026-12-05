/**
 * Returns the message of a caught value: an `Error`'s message, or the value itself as a string.
 *
 * @param error Value caught in a `catch` block.
 * @returns Message to show the user.
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : /* v8 ignore next */ String(error);
}
