import type React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/common/Text";
import MovieTvSlide from "@/components/seerr/discover/MovieTvSlide";
import {
  CINEMAISON_SECTIONS,
  type CineMaisonSectionId,
} from "@/constants/CineMaison";
import { SEERR_DISCOVER_ROW_GAP } from "@/constants/Seerr";
import { useSeerr } from "@/hooks/useSeerr";
import { hasPermission, Permission } from "@/utils/seerr/permissions";
import type { DiscoverSlider } from "@/utils/seerr/types";

/**
 * Un compte Seerr sans droit de demande (un enfant) ne voit que la section
 * Enfant. Sans compte Seerr connecté, on ne sait pas : on montre tout.
 */
export const useIsKidAccount = (): boolean => {
  const { seerrUser } = useSeerr();
  if (!seerrUser) return false;
  return !hasPermission(
    [Permission.REQUEST, Permission.REQUEST_MOVIE, Permission.REQUEST_TV],
    seerrUser.permissions ?? 0,
    { type: "or" },
  );
};

export const CineMaisonSectionPicker: React.FC<{
  value: CineMaisonSectionId;
  onChange: (id: CineMaisonSectionId) => void;
}> = ({ value, onChange }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
  >
    {CINEMAISON_SECTIONS.map((s) => {
      const selected = s.id === value;
      return (
        <Pressable
          key={s.id}
          onPress={() => onChange(s.id)}
          accessibilityRole='tab'
          accessibilityState={{ selected }}
          className={`px-4 py-2 rounded-full ${selected ? "bg-purple-600" : "bg-neutral-800"}`}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text className='font-semibold'>{s.label}</Text>
        </Pressable>
      );
    })}
  </ScrollView>
);

export const CineMaisonSection: React.FC<{ id: CineMaisonSectionId }> = ({
  id,
}) => {
  const index = CINEMAISON_SECTIONS.findIndex((s) => s.id === id);
  const section = CINEMAISON_SECTIONS[index];
  const { seerrApi } = useSeerr();
  if (!section) return null;
  if (!seerrApi)
    return (
      <Text className='px-4 opacity-70'>
        Connecte-toi à Seerr (Plus → Réglages → Plugins → Seerr) pour voir
        cette section.
      </Text>
    );
  return (
    <View style={{ gap: SEERR_DISCOVER_ROW_GAP, marginBottom: 32 }}>
      {section.rows.map((row, i) => {
        // Un slider « maison » au format de ceux que Seerr renvoie, pour réutiliser ses rangées
        const slide = {
          // id unique par section et par rangée : MovieTvSlide en fait sa clé de cache
          id: 9000 + index * 10 + i,
          type: row.type,
          title: row.title,
          data: row.data,
          isBuiltIn: false,
          enabled: true,
        } as DiscoverSlider;
        return (
          <MovieTvSlide
            key={`${id}-${i}`}
            slide={slide}
            availableOnly={id === "enfant"}
          />
        );
      })}
    </View>
  );
};
