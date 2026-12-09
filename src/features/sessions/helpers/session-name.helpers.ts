/**
 * Returns an error message when the tmux session name is invalid, otherwise undefined.
 * @param input - Name typed by the user.
 * @returns Error message, or undefined when the name is valid.
 */
export function validateSessionName(input: string): string | undefined {
  if (input.trim() === "") return "Session name cannot be empty."
  if (/[:.]/.test(input)) return 'Session name cannot contain ":" or ".".'
  if (input.trim().startsWith("$")) return 'Session name cannot start with "$".'
  if (/#[{([]/.test(input)) return 'Session name cannot contain "#{", "#(" or "#[".'
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(input)) return "Session name cannot contain control characters."
  return undefined
}
