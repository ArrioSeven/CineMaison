/**
 * Adresse du serveur Jellyfin de la maison, préremplie à la connexion pour que
 * personne n'ait à la taper. Le nom passe par Tailscale (MagicDNS), il marche
 * donc à la maison comme dehors tant que Tailscale est actif sur le téléphone.
 */
export const DEFAULT_SERVER_URL = "http://nas-clem-et-lau:8096";

/** Seerr de la maison, prérempli pour que les demandes marchent sans réglage. */
export const DEFAULT_SEERR_URL = "http://nas-clem-et-lau:5055";

/** Ids TMDB des genres et du mot-clé utilisés par les sections. */
const TMDB = {
  animation: "16",
  comedy: "35",
  action: "28",
  drama: "18",
  family: "10751",
  kids: "10762",
  animeKeyword: "210024",
} as const;

export type CineMaisonSectionId =
  | "accueil"
  | "films"
  | "series"
  | "animes"
  | "enfant"
  | "demandes";

/** Ligne « Déjà disponible » : requête Jellyfin de chaque section. */
export interface CineMaisonAvailable {
  includeItemTypes: ("Movie" | "Series")[];
  /** Genres Jellyfin acceptés (OU). Noms anglais et français : la langue des métadonnées peut varier. */
  genres?: string[];
  /** Bibliothèque Jellyfin à lire seule, par son nom. */
  libraryName?: string;
}

export interface CineMaisonRow {
  title: string;
  /** DiscoverSliderType : 5 films populaires, 9 séries populaires, 13/15 mot-clé TMDB, 14/16 genre TMDB */
  type: number;
  data?: string;
}

/**
 * Les rangées de chaque section. Libellés en français en dur : appli familiale
 * à une seule langue, sans passer par les catalogues Crowdin de Streamyfin.
 */
export const CINEMAISON_SECTIONS: {
  id: CineMaisonSectionId;
  label: string;
  available?: CineMaisonAvailable;
  rows: CineMaisonRow[];
}[] = [
  { id: "accueil", label: "Nouveautés", rows: [] },
  { id: "demandes", label: "Mes demandes", rows: [] },
  {
    id: "films",
    label: "Films",
    available: { includeItemTypes: ["Movie"] },
    rows: [
      { title: "Films populaires", type: 5 },
      { title: "Comédies", type: 14, data: TMDB.comedy },
      { title: "Action", type: 14, data: TMDB.action },
    ],
  },
  {
    id: "series",
    label: "Séries",
    available: { includeItemTypes: ["Series"] },
    rows: [
      { title: "Séries populaires", type: 9 },
      { title: "Comédies", type: 16, data: TMDB.comedy },
      { title: "Drames", type: 16, data: TMDB.drama },
    ],
  },
  {
    id: "animes",
    label: "Animés",
    available: { includeItemTypes: ["Series", "Movie"], libraryName: "Animés" },
    rows: [
      { title: "Séries animés", type: 15, data: TMDB.animeKeyword },
      { title: "Films animés", type: 13, data: TMDB.animeKeyword },
    ],
  },
  {
    id: "enfant",
    label: "Enfant",
    available: {
      includeItemTypes: ["Movie", "Series"],
      genres: ["Animation", "Family", "Familial", "Kids", "Enfants"],
    },
    rows: [
      { title: "Dessins animés", type: 14, data: TMDB.animation },
      { title: "Films en famille", type: 14, data: TMDB.family },
      { title: "Séries pour enfants", type: 16, data: TMDB.kids },
    ],
  },
];

/** Taille d'une page de la ligne « Déjà disponible ». */
export const CINEMAISON_AVAILABLE_PAGE_SIZE = 20;

/** Dernière version publiée par la CI (une release GitHub par compilation). */
export const CINEMAISON_LATEST_RELEASE_URL =
  "https://api.github.com/repos/ArrioSeven/CineMaison/releases/latest";

/** Mes demandes : rafraîchies tant que l'écran est ouvert (Seerr suit Radarr/Sonarr chaque minute). */
export const CINEMAISON_REQUESTS_REFRESH_MS = 30_000;
export const CINEMAISON_REQUESTS_PAGE_SIZE = 20;

/** Rangées par genre sous « Déjà disponible » : au plus tant de genres, chacun assez fourni. */
export const CINEMAISON_GENRE_ROWS_MAX = 8;
export const CINEMAISON_GENRE_MIN_ITEMS = 3;
/** Titres lus pour compter les genres d'une section. */
export const CINEMAISON_GENRE_SCAN_LIMIT = 1000;
