import type { UserDto } from "@jellyfin/sdk/lib/generated-client/models";
import { hasPermission, Permission } from "@/utils/seerr/permissions";

/**
 * Enfant : un compte Jellyfin bridé par le contrôle parental (hors admin),
 * ou un compte Seerr sans aucun droit de demande.
 */
export const isKidAccount = (
  jellyfinUser: Pick<UserDto, "Policy"> | null | undefined,
  seerrPermissions: number | null | undefined,
): boolean => {
  const policy = jellyfinUser?.Policy;
  if (policy && !policy.IsAdministrator && policy.MaxParentalRating != null)
    return true;
  if (seerrPermissions == null) return false;
  return !hasPermission(
    [Permission.REQUEST, Permission.REQUEST_MOVIE, Permission.REQUEST_TV],
    seerrPermissions,
    { type: "or" },
  );
};

/** Numéro de compilation d'une release « build-N », null si autre chose. */
export const releaseBuildNumber = (tag: string | null | undefined) => {
  const m = /^build-(\d+)$/.exec(tag ?? "");
  return m ? Number(m[1]) : null;
};

/** Une release est à proposer si elle vient d'une compilation plus récente que l'appli. */
export const isNewerRelease = (
  tag: string | null | undefined,
  currentRunNumber: string | null | undefined,
) => {
  const latest = releaseBuildNumber(tag);
  const current = Number(currentRunNumber);
  // Appli compilée hors CI (pas de numéro) : on ne sait pas comparer, on ne propose rien
  return (
    latest != null &&
    Number.isFinite(current) &&
    current > 0 &&
    latest > current
  );
};

/**
 * Les genres les plus fournis d'une liste, du plus au moins fourni (à égalité, par nom),
 * en ignorant ceux qui ont moins de `min` titres.
 */
export const topGenres = (
  items: { Genres?: string[] | null }[],
  max: number,
  min: number,
): string[] => {
  const counts = new Map<string, number>();
  for (const item of items)
    for (const g of new Set(item.Genres ?? []))
      counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts]
    .filter(([, n]) => n >= min)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .slice(0, max)
    .map(([g]) => g);
};

/** Paramètres Seerr d'une rangée mot-clé : « mot-clé|genre » la restreint à un genre. */
export const keywordParams = (data: string | null | undefined) => {
  const [keywords, genre] = (data ?? "").split("|");
  return genre ? { keywords, genre } : { keywords };
};
