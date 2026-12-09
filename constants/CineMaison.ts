/**
 * Adresse du serveur Jellyfin de la maison, préremplie à la connexion pour que
 * personne n'ait à la taper. Le nom passe par Tailscale (MagicDNS), il marche
 * donc à la maison comme dehors tant que Tailscale est actif sur le téléphone.
 */
export const DEFAULT_SERVER_URL = "http://nas-clem-et-lau:8096";

/** Seerr de la maison, prérempli pour que les demandes marchent sans réglage. */
export const DEFAULT_SEERR_URL = "http://nas-clem-et-lau:5055";

export type CineMaisonSectionId =
  | "accueil"
  | "films"
  | "series"
  | "enfant"
  | "demandes";

/** Ce qu'une section « Parcourir » liste, côté NAS et côté Seerr. */
export interface CineMaisonBrowse {
  includeItemTypes: ("Movie" | "Series")[];
  /** Découverte Seerr ; absente : section NAS seulement. */
  seerr?: "movie" | "tv";
  /** Genres Jellyfin acceptés (OU) quand aucun n'est choisi. Noms anglais et français : la langue des métadonnées peut varier. */
  genres?: string[];
  /** Ajoute le genre « Animés » : la bibliothèque Jellyfin de ce nom, le mot-clé anime côté Seerr. */
  anime?: boolean;
}

/** Bibliothèque Jellyfin des animés et mot-clé TMDB « anime ». */
export const CINEMAISON_ANIME_LIBRARY = "Animés";
export const CINEMAISON_ANIME_KEYWORD = "210024";
export const CINEMAISON_ANIME_GENRE = "Animés";

/**
 * Les sections. Libellés en français en dur : appli familiale à une seule
 * langue, sans passer par les catalogues Crowdin de Streamyfin.
 */
export const CINEMAISON_SECTIONS: {
  id: CineMaisonSectionId;
  label: string;
  browse?: CineMaisonBrowse;
}[] = [
  { id: "accueil", label: "Nouveautés" },
  {
    id: "films",
    label: "Films",
    browse: { includeItemTypes: ["Movie"], seerr: "movie" },
  },
  {
    id: "series",
    label: "Séries/Animés",
    browse: { includeItemTypes: ["Series"], seerr: "tv", anime: true },
  },
  {
    id: "enfant",
    label: "Enfant",
    browse: {
      includeItemTypes: ["Movie", "Series"],
      genres: ["Animation", "Family", "Familial", "Kids", "Enfants"],
    },
  },
  { id: "demandes", label: "Mes demandes" },
];

export type CineMaisonSource = "nas" | "seerr";
export type CineMaisonSort =
  | "recent"
  | "alpha"
  | "rating"
  | "release"
  | "random"
  | "popular";

/** Tris proposés par source, le premier par défaut. */
export const CINEMAISON_SORTS: Record<
  CineMaisonSource,
  { key: CineMaisonSort; label: string }[]
> = {
  nas: [
    { key: "recent", label: "Ajouts récents" },
    { key: "alpha", label: "A → Z" },
    { key: "rating", label: "Mieux notés" },
    { key: "release", label: "Date de sortie" },
    { key: "random", label: "Au hasard" },
  ],
  seerr: [
    { key: "popular", label: "Populaires" },
    { key: "rating", label: "Mieux notés" },
    { key: "release", label: "Sorties récentes" },
    { key: "alpha", label: "A → Z (titre original)" },
  ],
};

/** Un « mieux noté » TMDB sans ce nombre de votes est du bruit (une note de 10 sur 2 votes). */
export const CINEMAISON_SEERR_MIN_VOTES = 300;
/** Pareil pour l'ordre alphabétique : sinon des milliers de titres inconnus. */
export const CINEMAISON_SEERR_ALPHA_MIN_VOTES = 50;

/** Taille d'une page de la grille « Parcourir » côté NAS. */
export const CINEMAISON_BROWSE_PAGE_SIZE = 30;
/** Charger la suite quand il reste moins que ça à défiler (px). */
export const CINEMAISON_BROWSE_END_THRESHOLD = 800;

/** Dernière version publiée par la CI (une release GitHub par compilation). */
export const CINEMAISON_LATEST_RELEASE_URL =
  "https://api.github.com/repos/ArrioSeven/CineMaison/releases/latest";

/** Mes demandes : rafraîchies tant que l'écran est ouvert (Seerr suit Radarr/Sonarr chaque minute). */
export const CINEMAISON_REQUESTS_REFRESH_MS = 30_000;
export const CINEMAISON_REQUESTS_PAGE_SIZE = 20;

/**
 * Qualité par défaut sur téléphone : un 4K HDR lu tel quel fige le téléphone (décodage
 * + copie de chaque image), le NAS le convertit mieux. La TV garde Auto.
 */
export const CINEMAISON_PHONE_BITRATE_KEY = "8 Mb/s";
