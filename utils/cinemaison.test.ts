import {
  isKidAccount,
  isNewerRelease,
  keywordParams,
  releaseBuildNumber,
  topGenres,
} from "./cinemaison";
import { Permission } from "./seerr/permissions";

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

describe("topGenres", () => {
  it("classe par nombre de titres, garde les genres assez fournis", () => {
    const items = [
      { Genres: ["Drame", "Action"] },
      { Genres: ["Action"] },
      { Genres: ["Action", "Comédie", "Action"] },
      { Genres: ["Comédie", "Drame"] },
      { Genres: null },
      { Genres: ["Western"] },
    ];
    expect(topGenres(items, 10, 2)).toEqual(["Action", "Comédie", "Drame"]);
    expect(topGenres(items, 1, 2)).toEqual(["Action"]);
  });
});

describe("keywordParams", () => {
  it("lit un mot-clé seul ou restreint à un genre", () => {
    expect(keywordParams("210024")).toEqual({ keywords: "210024" });
    expect(keywordParams("210024|35")).toEqual({
      keywords: "210024",
      genre: "35",
    });
  });
});

describe("qualité par défaut", () => {
  it("vise 8 Mb/s sur téléphone, que le NAS convertit au lieu d'un 4K brut", () => {
    const { defaultValues } = require("@/utils/atoms/settings");
    expect(defaultValues.defaultBitrate.key).toBe("8 Mb/s");
  });
});
