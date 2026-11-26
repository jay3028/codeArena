const MAX_INT4 = 2_147_483_647;

/** The id as a number, or null if it is not a positive PostgreSQL integer. */
export function parseId(raw: string): number | null {
  const id = Number(raw);
  return /^[1-9]\d*$/.test(raw) && id <= MAX_INT4 ? id : null;
}
