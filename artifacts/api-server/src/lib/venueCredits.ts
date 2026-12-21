// Bind the grant to both immutable IDs. A renamed venue keeps it, but a
// transfer to another organization and a sibling venue do not inherit it.
export function hasUnlimitedCredits(
  venueId: number,
  clerkOrgId: string,
  setting = process.env.UNLIMITED_CREDIT_VENUES,
): boolean {
  if (!/^org_[a-zA-Z0-9]+$/.test(clerkOrgId) || !Number.isSafeInteger(venueId) || venueId <= 0) return false;
  const key = `${clerkOrgId}:${venueId}`;
  return setting?.split(",").some((entry) => entry.trim() === key) ?? false;
}
