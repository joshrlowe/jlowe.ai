export const minimumPasswordLength = 15;
export const maximumPasswordBytes = 72;

export function passwordError(current: unknown, next: unknown, confirmation: unknown) {
  if (typeof current !== "string" || !current) return "Enter your current password.";
  return newPasswordError(next, confirmation, current);
}

export function newPasswordError(next: unknown, confirmation: unknown, current = "") {
  if (typeof next !== "string" || Array.from(next).length < minimumPasswordLength) {
    return `Use at least ${minimumPasswordLength} characters for your new password.`;
  }
  // bcrypt silently truncates input beyond 72 UTF-8 bytes.
  const bytes = new TextEncoder().encode(next).length;
  if (bytes > maximumPasswordBytes) {
    return `Use ${maximumPasswordBytes} bytes or fewer. Some characters, such as emoji, take more than one byte.`;
  }
  // A longer legacy password may already hash to exactly this 72-byte prefix.
  if (
    !next.trim() ||
    next === current ||
    (bytes === maximumPasswordBytes && current.startsWith(next))
  ) {
    return "Choose a different password.";
  }
  if (next !== confirmation) return "The new passwords don’t match.";
  return null;
}
