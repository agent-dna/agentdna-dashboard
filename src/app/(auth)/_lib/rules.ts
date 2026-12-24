/** The rules for what people type, used by the forms and checked again on the server. */

export const PASSWORD_MIN = 12;
/** The API can't store longer ones (bcrypt's limit, in bytes). */
export const PASSWORD_MAX_BYTES = 72;

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

export const isTooLong = (password: string) =>
  new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES;

/** What is wrong with a new password, or `""`. */
export function newPasswordError(password: string) {
  if (!password) return "Choose a password.";
  const missing = PASSWORD_MIN - password.length;
  if (missing > 0) return `${missing} more ${missing === 1 ? "character" : "characters"} needed.`;
  return isTooLong(password) ? "That password is too long." : "";
}
