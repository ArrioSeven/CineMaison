import type { Api } from "@jellyfin/sdk";
import { getLibraryApi, getUserViewApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import type React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/common/Text";
import { InfiniteScrollingCollectionList } from "@/components/home/InfiniteScrollingCollectionList";
import MovieTvSlide from "@/components/seerr/discover/MovieTvSlide";
import { RequestCard } from "@/components/seerr/discover/RequestCard";
import Slide from "@/components/seerr/discover/Slide";
import {
  CINEMAISON_AVAILABLE_PAGE_SIZE,
  CINEMAISON_GENRE_MIN_ITEMS,
  CINEMAISON_GENRE_ROWS_MAX,
  CINEMAISON_GENRE_SCAN_LIMIT,
  CINEMAISON_REQUESTS_PAGE_SIZE,
  CINEMAISON_REQUESTS_REFRESH_MS,
  CINEMAISON_SECTIONS,
  type CineMaisonAvailable,
  type CineMaisonSectionId,
} from "@/constants/CineMaison";
import { SEERR_DISCOVER_ROW_GAP } from "@/constants/Seerr";
import { useSeerr } from "@/hooks/useSeerr";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { isKidAccount, topGenres } from "@/utils/cinemaison";
import type { DiscoverSlider, MediaRequest } from "@/utils/seerr/types";

/** Compte enfant : ne voit que la section Enfant et ne peut rien demander. */
export const useIsKidAccount = (): boolean => {
  const { seerrUser } = useSeerr();
  const user = useAtomValue(userAtom);
  return isKidAccount(user, seerrUser?.permissions);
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

/** Bibliothèque de la section, si elle en vise une ; null si elle n'existe pas. */
const resolveParentId = async (
  api: Api,
  userId: string,
  available: CineMaisonAvailable,
): Promise<string | undefined | null> => {
  if (!available.libraryName) return undefined;
  const views = await getUserViewApi(api).getUserViews({ userId });
  return (
    views.data.Items?.find((v) => v.Name === available.libraryName)?.Id ?? null
  );
};

/** Ce qui est déjà sur le NAS, du plus récent au plus ancien, jouable tout de suite. */
const AvailableRow: React.FC<{
  id: CineMaisonSectionId;
  available: CineMaisonAvailable;
  title?: string;
  genre?: string;
}> = ({ id, available, title = "Déjà disponible", genre }) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const userId = user?.Id;
  if (!api || !userId) return null;
  return (
    <InfiniteScrollingCollectionList
      title={title}
      hideIfEmpty
      queryKey={["cinemaison", "available", id, genre ?? "", userId]}
      pageSize={CINEMAISON_AVAILABLE_PAGE_SIZE}
      queryFn={async ({ pageParam = 0 }) => {
        const parentId = await resolveParentId(api, userId, available);
        // Pas de bibliothèque de ce nom : rien plutôt que tout le serveur
        if (parentId === null) return [];
        const res = await getLibraryApi(api).getItems({
          userId,
          parentId,
          includeItemTypes: available.includeItemTypes,
          genres: genre ? [genre] : available.genres,
          recursive: true,
          sortBy: ["DateCreated"],
          sortOrder: ["Descending"],
          fields: ["PrimaryImageAspectRatio"],
          startIndex: pageParam,
          limit: CINEMAISON_AVAILABLE_PAGE_SIZE,
        });
        return res.data.Items ?? [];
      }}
    />
  );
};

/** Une rangée par genre présent sur le NAS, les plus fournis d'abord (noms tels que Jellyfin les a). */
const GenreRows: React.FC<{
  id: CineMaisonSectionId;
  available: CineMaisonAvailable;
}> = ({ id, available }) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { data: genres } = useQuery({
    queryKey: ["cinemaison", "genres", id, user?.Id],
    queryFn: async () => {
      if (!api || !user?.Id) return [];
      const parentId = await resolveParentId(api, user.Id, available);
      if (parentId === null) return [];
      const res = await getLibraryApi(api).getItems({
        userId: user.Id,
        parentId,
        includeItemTypes: available.includeItemTypes,
        recursive: true,
        fields: ["Genres"],
        enableImages: false,
        limit: CINEMAISON_GENRE_SCAN_LIMIT,
      });
      return topGenres(
        res.data.Items ?? [],
        CINEMAISON_GENRE_ROWS_MAX,
        CINEMAISON_GENRE_MIN_ITEMS,
      );
    },
    enabled: !!api && !!user?.Id,
  });
  return (
    <>
      {genres?.map((g) => (
        <AvailableRow
          key={g}
          id={id}
          available={available}
          title={g}
          genre={g}
        />
      ))}
    </>
  );
};

const REQUEST_ROWS = [
  { filter: "processing", title: "Validées : recherche ou téléchargement" },
  { filter: "pending", title: "En attente de validation" },
] as const;

/** Une rangée de mes demandes ; chaque carte montre la progression du téléchargement. */
const RequestsRow: React.FC<{
  filter: (typeof REQUEST_ROWS)[number]["filter"];
  title: string;
  index: number;
}> = ({ filter, title, index }) => {
  const { seerrApi } = useSeerr();
  const { data, isSuccess } = useQuery({
    queryKey: ["seerr", "requests", "cinemaison", filter],
    queryFn: async () =>
      (
        await seerrApi?.requests({
          filter,
          take: CINEMAISON_REQUESTS_PAGE_SIZE,
          sort: "added",
          skip: 0,
        })
      )?.results ?? [],
    enabled: !!seerrApi,
    refetchInterval: CINEMAISON_REQUESTS_REFRESH_MS,
    // Pas de place dans le cache persisté pour une requête qui se rafraîchit
    gcTime: 0,
  });
  if (!isSuccess || data.length === 0) return null;
  return (
    <Slide
      slide={
        {
          id: 9900 + index,
          type: 0,
          title,
          isBuiltIn: false,
          enabled: true,
        } as DiscoverSlider
      }
      data={data}
      keyExtractor={(item: MediaRequest) => item.id.toString()}
      renderItem={(item: MediaRequest) => <RequestCard request={item} />}
    />
  );
};

const MyRequests: React.FC = () => {
  const { seerrApi } = useSeerr();
  if (!seerrApi)
    return (
      <Text className='px-4 opacity-70'>
        Connexion à Seerr en cours… Si rien n'apparaît, reconnecte-toi à l'appli
        avec ton compte Jellyfin.
      </Text>
    );
  return (
    <View style={{ gap: SEERR_DISCOVER_ROW_GAP, marginBottom: 32 }}>
      {REQUEST_ROWS.map((r, i) => (
        <RequestsRow key={r.filter} index={i} {...r} />
      ))}
      <Text className='px-4 opacity-60 text-xs'>
        Une demande disponible quitte cette page et arrive dans Nouveautés.
        Touche une carte pour l'ouvrir ou l'annuler.
      </Text>
    </View>
  );
};

export const CineMaisonSection: React.FC<{ id: CineMaisonSectionId }> = ({
  id,
}) => {
  const index = CINEMAISON_SECTIONS.findIndex((s) => s.id === id);
  const section = CINEMAISON_SECTIONS[index];
  const { seerrApi } = useSeerr();
  if (!section) return null;
  if (id === "demandes") return <MyRequests />;
  return (
    <View style={{ gap: SEERR_DISCOVER_ROW_GAP, marginBottom: 32 }}>
      {section.available && (
        <AvailableRow id={id} available={section.available} />
      )}
      {/* Enfant a déjà son filtre de genres : pas de sous-rangées */}
      {section.available && !section.available.genres && (
        <GenreRows id={id} available={section.available} />
      )}
      {/* L'enfant ne demande rien : sa section se limite à ce qui est sur le NAS */}
      {id !== "enfant" && !seerrApi && (
        <Text className='px-4 opacity-70'>
          Connexion à Seerr en cours… Si rien n'apparaît, reconnecte-toi à
          l'appli avec ton compte Jellyfin.
        </Text>
      )}
      {id !== "enfant" &&
        seerrApi &&
        section.rows.map((row, i) => {
          // Un slider « maison » au format de ceux que Seerr renvoie, pour réutiliser ses rangées
          const slide = {
            // id unique par section et par rangée : MovieTvSlide en fait sa clé de cache
            id: 9000 + index * 100 + i,
            type: row.type,
            title: row.title,
            data: row.data,
            isBuiltIn: false,
            enabled: true,
          } as DiscoverSlider;
          return <MovieTvSlide key={`${id}-${i}`} slide={slide} />;
        })}
    </View>
  );
};
