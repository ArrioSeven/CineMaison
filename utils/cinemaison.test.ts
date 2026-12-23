import {
  isKidAccount,
  isNewerRelease,
  nasSortParams,
  releaseBuildNumber,
  requestDeletion,
  seerrDiscoverParams,
} from "./cinemaison";
import { Permission } from "./seerr/permissions";
import { type MediaInfo, MediaRequestStatus, MediaStatus } from "./seerr/types";

describe("isKidAccount", () => {
  it("bascule sur un compte Jellyfin avec contrôle parental", () => {
    expect(
      isKidAccount({ Policy: { MaxParentalRating: 7 } as never }, null),
    ).toBe(true);
  });
  it("ignore le contrôle parental d'un admin", () => {
    expect(
      isKidAccount(
        { Policy: { MaxParentalRating: 7, IsAdministrator: true } as never },
        null,
      ),
    ).toBe(false);
  });
  it("bascule sur un compte Seerr sans droit de demande", () => {
    expect(isKidAccount(null, 0)).toBe(true);
    expect(isKidAccount(null, Permission.REQUEST)).toBe(false);
  });
  it("ne sait pas sans compte Seerr ni contrôle parental", () => {
    expect(isKidAccount({ Policy: {} as never }, undefined)).toBe(false);
  });
});

describe("mises à jour", () => {
  it("lit le numéro des tags build-N seulement", () => {
    expect(releaseBuildNumber("build-12")).toBe(12);
    expect(releaseBuildNumber("v1.0")).toBeNull();
  });
  it("propose une compilation plus récente uniquement", () => {
    expect(isNewerRelease("build-12", "11")).toBe(true);
    expect(isNewerRelease("build-12", "12")).toBe(false);
    expect(isNewerRelease("build-12", null)).toBe(false);
  });
});

describe("qualité par défaut", () => {
  it("vise 8 Mb/s sur téléphone, que le NAS convertit au lieu d'un 4K brut", () => {
    const { defaultValues } = require("@/utils/atoms/settings");
    expect(defaultValues.defaultBitrate.key).toBe("8 Mb/s");
  });
});

describe("tris de la grille Parcourir", () => {
  it("NAS : ajouts récents par défaut, mieux notés départagés par nom", () => {
    expect(nasSortParams("recent")).toEqual({
      sortBy: ["DateCreated"],
      sortOrder: ["Descending"],
    });
    expect(nasSortParams("rating").sortBy).toEqual([
      "CommunityRating",
      "SortName",
    ]);
  });
  it("Seerr : mieux notés exige assez de votes, sorties récentes s'arrêtent à aujourd'hui", () => {
    const today = "2026-12-09";
    expect(
      seerrDiscoverParams({
        kind: "movie",
        sort: "rating",
        page: 2,
        genre: "28",
        today,
      }),
    ).toEqual({
      page: 2,
      genre: "28",
      sortBy: "vote_average.desc",
      voteCountGte: 300,
    });
    expect(
      seerrDiscoverParams({
        kind: "tv",
        sort: "release",
        page: 1,
        keywords: "210024",
        today,
      }),
    ).toEqual({
      page: 1,
      keywords: "210024",
      sortBy: "first_air_date.desc",
      firstAirDateLte: today,
    });
    expect(
      seerrDiscoverParams({ kind: "tv", sort: "alpha", page: 1, today }).sortBy,
    ).toBe("original_name.asc");
  });
});

describe("requestDeletion", () => {
  const admin = { id: 1, permissions: Permission.MANAGE_REQUESTS };
  const member = { id: 2, permissions: Permission.REQUEST };
  const media = (status: MediaStatus, ...requests: [number, number][]) =>
    ({
      id: 9,
      status,
      requests: requests.map(([userId, s], i) => ({
        id: i + 1,
        is4k: false,
        status: s,
        requestedBy: { id: userId },
      })),
    }) as unknown as MediaInfo;
  const { PENDING, APPROVED, COMPLETED } = MediaRequestStatus;

  it("retire aussi de Radarr/Sonarr un titre validé dont rien n'est disponible", () => {
    expect(
      requestDeletion(media(MediaStatus.PROCESSING, [2, APPROVED]), admin),
    ).toMatchObject({ requestIds: [1], removeFromArr: true });
  });
  it("garde les fichiers d'une série déjà en partie sur le NAS", () => {
    expect(
      requestDeletion(
        media(MediaStatus.PARTIALLY_AVAILABLE, [1, COMPLETED], [1, APPROVED]),
        admin,
      ),
    ).toEqual({ requestIds: [2], removeFromArr: false, partlyOnNas: true });
  });
  it("un membre ne supprime que ses demandes en attente", () => {
    expect(
      requestDeletion(
        media(
          MediaStatus.PROCESSING,
          [2, APPROVED],
          [2, PENDING],
          [1, PENDING],
        ),
        member,
      ),
    ).toMatchObject({ requestIds: [2], removeFromArr: false });
  });
  it("rien à supprimer sans demande ni compte", () => {
    expect(requestDeletion(undefined, admin).requestIds).toEqual([]);
    expect(
      requestDeletion(media(MediaStatus.PENDING, [2, PENDING]), undefined)
        .requestIds,
    ).toEqual([]);
  });
});
