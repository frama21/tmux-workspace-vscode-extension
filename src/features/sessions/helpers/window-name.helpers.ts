/**
 * Returns an error message when the tmux window name is invalid, otherwise undefined.
 * @param input - Name typed by the user.
 * @returns Error message, or undefined when the name is valid.
 */
export function validateWindowName(input: string): string | undefined {
  if (input.trim() === "") return "Window name cannot be empty."
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(input)) return "Window name cannot contain control characters."
  return undefined
}
