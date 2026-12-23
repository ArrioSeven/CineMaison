import type { UserDto } from "@jellyfin/sdk/lib/generated-client/models";
import type { CineMaisonSort } from "@/constants/CineMaison";
import {
  CINEMAISON_SEERR_ALPHA_MIN_VOTES,
  CINEMAISON_SEERR_MIN_VOTES,
} from "@/constants/CineMaison";
import { hasPermission, Permission } from "@/utils/seerr/permissions";
import {
  type MediaInfo,
  MediaRequestStatus,
  MediaStatus,
} from "@/utils/seerr/types";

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

/** Tri Jellyfin d'une grille NAS. */
export const nasSortParams = (sort: CineMaisonSort) => {
  switch (sort) {
    case "alpha":
      return { sortBy: ["SortName"], sortOrder: ["Ascending"] };
    case "rating":
      return {
        sortBy: ["CommunityRating", "SortName"],
        sortOrder: ["Descending", "Ascending"],
      };
    case "release":
      return {
        sortBy: ["PremiereDate", "ProductionYear"],
        sortOrder: ["Descending", "Descending"],
      };
    case "random":
      return { sortBy: ["Random"], sortOrder: ["Ascending"] };
    default:
      return { sortBy: ["DateCreated"], sortOrder: ["Descending"] };
  }
};

/** Paramètres de /discover/movies ou /discover/tv de Seerr pour une page de grille. */
export const seerrDiscoverParams = ({
  kind,
  sort,
  page,
  genre,
  keywords,
  today,
}: {
  kind: "movie" | "tv";
  sort: CineMaisonSort;
  page: number;
  genre?: string;
  keywords?: string;
  /** AAAA-MM-JJ : « sorties récentes » s'arrête à aujourd'hui, pas aux annonces. */
  today: string;
}) => {
  const movie = kind === "movie";
  const params: Record<string, string | number> = { page };
  if (genre) params.genre = genre;
  if (keywords) params.keywords = keywords;
  switch (sort) {
    case "rating":
      params.sortBy = "vote_average.desc";
      params.voteCountGte = CINEMAISON_SEERR_MIN_VOTES;
      break;
    case "release":
      params.sortBy = movie
        ? "primary_release_date.desc"
        : "first_air_date.desc";
      params[movie ? "primaryReleaseDateLte" : "firstAirDateLte"] = today;
      break;
    case "alpha":
      params.sortBy = movie ? "original_title.asc" : "original_name.asc";
      params.voteCountGte = CINEMAISON_SEERR_ALPHA_MIN_VOTES;
      break;
    default:
      params.sortBy = "popularity.desc";
  }
  return params;
};

/**
 * Ce que l'utilisateur peut supprimer sur un titre, selon les règles de Seerr :
 * toutes les demandes non terminées pour un gestionnaire, sinon les siennes
 * tant qu'elles sont en attente.
 */
export const requestDeletion = (
  mediaInfo: MediaInfo | null | undefined,
  user: { id: number; permissions: number } | null | undefined,
) => {
  const canManage =
    !!user && hasPermission(Permission.MANAGE_REQUESTS, user.permissions);
  const requestIds = (mediaInfo?.requests ?? [])
    .filter(
      (r) =>
        !r.is4k &&
        (canManage
          ? r.status !== MediaRequestStatus.COMPLETED
          : !!user &&
            r.requestedBy?.id === user.id &&
            r.status === MediaRequestStatus.PENDING),
    )
    .map((r) => r.id);
  return {
    requestIds,
    // Seerr efface le titre entier avec ses fichiers : seulement si rien n'est
    // encore disponible, sinon les saisons déjà sur le NAS partiraient aussi.
    removeFromArr:
      canManage &&
      requestIds.length > 0 &&
      mediaInfo?.status === MediaStatus.PROCESSING,
    partlyOnNas: mediaInfo?.status === MediaStatus.PARTIALLY_AVAILABLE,
  };
};
