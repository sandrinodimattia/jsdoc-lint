import fs from 'node:fs';

/**
 * Reads a JSON file from the user's workspace. Its values are unchecked, so callers check the type
 * of each value they read.
 *
 * @param filePath Absolute path of the JSON file.
 * @returns The parsed object (arrays included), or null when the file holds `null` or a primitive.
 * @throws When the file cannot be read or does not contain valid JSON.
 */
export function readJsonObject(filePath: string): Record<string, unknown> | null {
  const value: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return isJsonObject(value) ? value : null;
}

/**
 * Checks whether a parsed JSON value is an object (arrays included) whose properties can be read.
 *
 * @param value Parsed JSON value.
 * @returns True for objects and arrays, false for `null` and primitives.
 */
function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
