import { Ionicons } from "@expo/vector-icons";
import type { Api } from "@jellyfin/sdk";
import type {
  ItemSortBy,
  SortOrder,
} from "@jellyfin/sdk/lib/generated-client/models";
import {
  getGenreApi,
  getLibraryApi,
  getUserViewApi,
} from "@jellyfin/sdk/lib/utils/api";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import uniqBy from "lodash/uniqBy";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { posterGridColumns } from "@/components/cards/posterGridColumns";
import { useCardGrid } from "@/components/cards/useCardGrid";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import {
  type OptionGroup,
  PlatformDropdown,
} from "@/components/PlatformDropdown";
import SeerrPoster from "@/components/posters/SeerrPoster";
import { RequestCard } from "@/components/seerr/discover/RequestCard";
import Slide from "@/components/seerr/discover/Slide";
import {
  CINEMAISON_ANIME_GENRE,
  CINEMAISON_ANIME_KEYWORD,
  CINEMAISON_ANIME_LIBRARY,
  CINEMAISON_BROWSE_PAGE_SIZE,
  CINEMAISON_REQUESTS_PAGE_SIZE,
  CINEMAISON_REQUESTS_REFRESH_MS,
  CINEMAISON_SECTIONS,
  CINEMAISON_SORTS,
  type CineMaisonBrowse,
  type CineMaisonSectionId,
  type CineMaisonSort,
  type CineMaisonSource,
} from "@/constants/CineMaison";
import { SEERR_DISCOVER_ROW_GAP } from "@/constants/Seerr";
import { Endpoints, useSeerr } from "@/hooks/useSeerr";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import {
  isKidAccount,
  nasSortParams,
  seerrDiscoverParams,
} from "@/utils/cinemaison";
import {
  type DiscoverSlider,
  type MediaRequest,
  MediaStatus,
} from "@/utils/seerr/types";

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

/** Bibliothèque Jellyfin par son nom ; null si elle n'existe pas. */
const libraryIdByName = async (api: Api, userId: string, name: string) => {
  const views = await getUserViewApi(api).getUserViews({ userId });
  return views.data.Items?.find((v) => v.Name === name)?.Id ?? null;
};

interface BrowseFilter {
  source: CineMaisonSource;
  sort: CineMaisonSort;
  /** Nom du genre choisi (Jellyfin ou Seerr selon la source) ; null : tous. */
  genre: string | null;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Genres proposés par le filtre : ceux du NAS, ou ceux de TMDB via Seerr (avec leur id). */
const useBrowseGenres = (
  id: CineMaisonSectionId,
  browse: CineMaisonBrowse,
  source: CineMaisonSource,
) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { seerrApi } = useSeerr();
  return useQuery({
    queryKey: ["cinemaison", "genres", id, source, user?.Id],
    queryFn: async (): Promise<{ name: string; id?: number }[]> => {
      const anime = browse.anime ? [{ name: CINEMAISON_ANIME_GENRE }] : [];
      if (source === "seerr") {
        if (!seerrApi || !browse.seerr) return [];
        const genres = await seerrApi.getGenreSliders(
          browse.seerr === "movie" ? Endpoints.MOVIE : Endpoints.TV,
        );
        return [...anime, ...genres.map((g) => ({ name: g.name, id: g.id }))];
      }
      if (!api || !user?.Id) return [];
      const res = await getGenreApi(api).getGenres({
        userId: user.Id,
        includeItemTypes: browse.includeItemTypes,
        sortBy: ["SortName"],
      });
      const names = (res.data.Items ?? []).flatMap((g) =>
        g.Name ? [g.Name] : [],
      );
      // Enfant : seulement ses genres, s'ils existent sur le NAS
      const kept = browse.genres
        ? names.filter((n) => browse.genres?.includes(n))
        : names;
      return [...anime, ...kept.map((name) => ({ name }))];
    },
    enabled: source === "seerr" ? !!seerrApi : !!api && !!user?.Id,
  });
};

/** Grille NAS : les cartes de Jellyfin, une page de plus à chaque fin de défilement. */
const NasGrid: React.FC<{
  id: CineMaisonSectionId;
  browse: CineMaisonBrowse;
  filter: BrowseFilter;
  endTick: number;
}> = ({ id, browse, filter, endTick }) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { width } = useWindowDimensions();
  const columns = posterGridColumns(width);
  const { data, fetchNextPage, hasNextPage, isFetching, isLoading } =
    useInfiniteQuery({
      queryKey: ["cinemaison", "browse", "nas", id, filter, user?.Id],
      queryFn: async ({ pageParam }) => {
        if (!api || !user?.Id) return [];
        const anime = filter.genre === CINEMAISON_ANIME_GENRE && browse.anime;
        const parentId = anime
          ? await libraryIdByName(api, user.Id, CINEMAISON_ANIME_LIBRARY)
          : undefined;
        // Pas de bibliothèque Animés : rien plutôt que tout le serveur
        if (parentId === null) return [];
        const res = await getLibraryApi(api).getItems({
          userId: user.Id,
          parentId,
          includeItemTypes: browse.includeItemTypes,
          genres: anime
            ? undefined
            : filter.genre
              ? [filter.genre]
              : browse.genres,
          recursive: true,
          ...(nasSortParams(filter.sort) as {
            sortBy: ItemSortBy[];
            sortOrder: SortOrder[];
          }),
          fields: ["PrimaryImageAspectRatio"],
          startIndex: pageParam,
          limit: CINEMAISON_BROWSE_PAGE_SIZE,
        });
        return res.data.Items ?? [];
      },
      initialPageParam: 0,
      getNextPageParam: (last, all) =>
        last.length < CINEMAISON_BROWSE_PAGE_SIZE
          ? undefined
          : all.length * CINEMAISON_BROWSE_PAGE_SIZE,
      enabled: !!api && !!user?.Id,
    });
  const items = useMemo(() => data?.pages.flat() ?? [], [data]);
  const grid = useCardGrid({ items, columns });

  useEffect(() => {
    if (endTick && hasNextPage && !isFetching) fetchNextPage();
  }, [endTick]);

  if (isLoading) return <Loader />;
  if (items.length === 0)
    return (
      <Text className='px-4 opacity-70'>Rien sur le NAS avec ce filtre.</Text>
    );
  return (
    <View>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", rowGap: grid.rowGap }}
      >
        {grid.data.map((card, index) => (
          <View
            key={grid.keyExtractor(card)}
            style={{ width: `${100 / columns}%` }}
          >
            {grid.renderItem({ item: card, index })}
          </View>
        ))}
      </View>
      {isFetching && <Loader />}
      {grid.actionSheet}
    </View>
  );
};

/** Grille « à demander » : découverte TMDB via Seerr, sans ce qui est déjà disponible. */
const SeerrGrid: React.FC<{
  id: CineMaisonSectionId;
  browse: CineMaisonBrowse;
  filter: BrowseFilter;
  genres: { name: string; id?: number }[];
  endTick: number;
}> = ({ id, browse, filter, genres, endTick }) => {
  const { seerrApi, isSeerrMovieOrTvResult } = useSeerr();
  const { width } = useWindowDimensions();
  const columns = posterGridColumns(width);
  const kind = browse.seerr ?? "movie";
  const anime = filter.genre === CINEMAISON_ANIME_GENRE && browse.anime;
  const genreId = genres.find((g) => g.name === filter.genre)?.id;
  const { data, fetchNextPage, hasNextPage, isFetching, isLoading } =
    useInfiniteQuery({
      queryKey: ["cinemaison", "browse", "seerr", id, filter],
      queryFn: async ({ pageParam }) =>
        seerrApi?.discover(
          kind === "movie" ? Endpoints.DISCOVER_MOVIES : Endpoints.DISCOVER_TV,
          seerrDiscoverParams({
            kind,
            sort: filter.sort,
            page: pageParam,
            genre: genreId?.toString(),
            keywords: anime ? CINEMAISON_ANIME_KEYWORD : undefined,
            today: today(),
          }),
        ),
      initialPageParam: 1,
      getNextPageParam: (last, all) =>
        last && all.length < (last.totalPages ?? 0)
          ? all.length + 1
          : undefined,
      enabled: !!seerrApi,
    });
  const items = useMemo(
    () =>
      uniqBy(
        data?.pages.flatMap((p) =>
          (p?.results ?? [])
            .filter((r) => isSeerrMovieOrTvResult(r))
            .filter((r) => r.mediaInfo?.status !== MediaStatus.AVAILABLE),
        ) ?? [],
        "id",
      ),
    [data],
  );

  useEffect(() => {
    if (endTick && hasNextPage && !isFetching) fetchNextPage();
  }, [endTick]);

  if (isLoading) return <Loader />;
  if (items.length === 0)
    return (
      <Text className='px-4 opacity-70'>Rien à demander avec ce filtre.</Text>
    );
  return (
    <View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 12 }}>
        {items.map((item) => (
          <View
            key={item.id}
            style={{ width: `${100 / columns}%`, alignItems: "center" }}
          >
            <SeerrPoster item={item} />
          </View>
        ))}
      </View>
      {isFetching && <Loader />}
    </View>
  );
};

/** Page « Parcourir » d'une section : bouton Filtre (source, tri, genre) puis la grille. */
const BrowseSection: React.FC<{
  id: CineMaisonSectionId;
  browse: CineMaisonBrowse;
  endTick: number;
}> = ({ id, browse, endTick }) => {
  const { seerrApi } = useSeerr();
  const isKid = useIsKidAccount();
  const canRequest = !!browse.seerr && !!seerrApi && !isKid;
  const [filter, setFilter] = useState<BrowseFilter>({
    source: "nas",
    sort: CINEMAISON_SORTS.nas[0].key,
    genre: null,
  });
  const source = canRequest ? filter.source : "nas";
  const { data: genres = [] } = useBrowseGenres(id, browse, source);
  const sorts = CINEMAISON_SORTS[source];
  const sortLabel = sorts.find((s) => s.key === filter.sort)?.label;

  const groups: OptionGroup[] = [
    ...(canRequest
      ? [
          {
            title: "Afficher",
            options: (["nas", "seerr"] as const).map((src) => ({
              type: "radio" as const,
              label: src === "nas" ? "Sur le NAS" : "À demander",
              value: src,
              selected: source === src,
              // Les tris et les genres diffèrent d'une source à l'autre
              onPress: () =>
                setFilter({
                  source: src,
                  sort: CINEMAISON_SORTS[src][0].key,
                  genre: null,
                }),
            })),
          },
        ]
      : []),
    {
      title: "Trier par",
      options: sorts.map((s) => ({
        type: "radio" as const,
        label: s.label,
        value: s.key,
        selected: filter.sort === s.key,
        onPress: () => setFilter((f) => ({ ...f, sort: s.key })),
      })),
    },
    {
      title: "Genre",
      options: [{ name: null as string | null }, ...genres].map((g) => ({
        type: "radio" as const,
        label: g.name ?? "Tous",
        value: g.name,
        selected: filter.genre === g.name,
        onPress: () => setFilter((f) => ({ ...f, genre: g.name })),
      })),
    },
  ];

  return (
    <View style={{ gap: 12, marginBottom: 32 }}>
      <View className='px-4 flex-row items-center' style={{ gap: 10 }}>
        <PlatformDropdown
          title='Filtre'
          groups={groups}
          trigger={
            <View
              className='flex-row items-center bg-neutral-800 rounded-full px-4'
              style={{ minHeight: 44, gap: 6 }}
            >
              <Ionicons name='options-outline' size={18} color='white' />
              <Text className='font-semibold'>Filtre</Text>
            </View>
          }
        />
        <Text className='opacity-70 flex-1' numberOfLines={1}>
          {[
            source === "nas" ? "Sur le NAS" : "À demander",
            sortLabel,
            filter.genre,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      </View>
      {source === "nas" ? (
        <NasGrid
          id={id}
          browse={browse}
          filter={{ ...filter, source }}
          endTick={endTick}
        />
      ) : (
        <SeerrGrid
          id={id}
          browse={browse}
          filter={filter}
          genres={genres}
          endTick={endTick}
        />
      )}
    </View>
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
        Touche une carte pour l'ouvrir ou supprimer la demande.
      </Text>
    </View>
  );
};

export const CineMaisonSection: React.FC<{
  id: CineMaisonSectionId;
  /** Incrémenté par l'accueil quand on arrive en bas : la grille charge la suite. */
  endTick: number;
}> = ({ id, endTick }) => {
  const section = CINEMAISON_SECTIONS.find((s) => s.id === id);
  if (id === "demandes") return <MyRequests />;
  if (!section?.browse) return null;
  // key : chaque section repart de son filtre par défaut
  return (
    <BrowseSection key={id} id={id} browse={section.browse} endTick={endTick} />
  );
};
