import { isKidAccount, isNewerRelease, releaseBuildNumber } from "./cinemaison";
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
