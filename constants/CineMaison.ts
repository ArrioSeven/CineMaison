/**
 * Adresse du serveur Jellyfin de la maison, préremplie à la connexion pour que
 * personne n'ait à la taper. Le nom passe par Tailscale (MagicDNS), il marche
 * donc à la maison comme dehors tant que Tailscale est actif sur le téléphone.
 */
export const DEFAULT_SERVER_URL = "http://nas-clem-et-lau:8096";

/** Seerr de la maison, prérempli pour que les demandes marchent sans réglage. */
export const DEFAULT_SEERR_URL = "http://nas-clem-et-lau:5055";

/** Ids TMDB des genres (films et séries n'ont pas la même liste) et du mot-clé « anime ». */
const MOVIE = {
  action: "28",
  adventure: "12",
  animation: "16",
  comedy: "35",
  crime: "80",
  documentary: "99",
  drama: "18",
  family: "10751",
  fantasy: "14",
  history: "36",
  horror: "27",
  mystery: "9648",
  romance: "10749",
  scifi: "878",
  thriller: "53",
  war: "10752",
  western: "37",
} as const;
const TV = {
  actionAdventure: "10759",
  comedy: "35",
  crime: "80",
  documentary: "99",
  drama: "18",
  kids: "10762",
  mystery: "9648",
  reality: "10764",
  scifiFantasy: "10765",
  warPolitics: "10768",
  western: "37",
} as const;
const ANIME = "210024";
/** Mot-clé « anime » restreint à un genre : lu « mot-clé|genre » par MovieTvSlide. */
const anime = (genre: string) => `${ANIME}|${genre}`;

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
      { title: "Action", type: 14, data: MOVIE.action },
      { title: "Aventure", type: 14, data: MOVIE.adventure },
      { title: "Comédie", type: 14, data: MOVIE.comedy },
      { title: "Drame", type: 14, data: MOVIE.drama },
      { title: "Science-fiction", type: 14, data: MOVIE.scifi },
      { title: "Fantastique", type: 14, data: MOVIE.fantasy },
      { title: "Horreur", type: 14, data: MOVIE.horror },
      { title: "Thriller", type: 14, data: MOVIE.thriller },
      { title: "Policier", type: 14, data: MOVIE.crime },
      { title: "Mystère", type: 14, data: MOVIE.mystery },
      { title: "Romance", type: 14, data: MOVIE.romance },
      { title: "Guerre", type: 14, data: MOVIE.war },
      { title: "Histoire", type: 14, data: MOVIE.history },
      { title: "Western", type: 14, data: MOVIE.western },
      { title: "Documentaire", type: 14, data: MOVIE.documentary },
    ],
  },
  {
    id: "series",
    label: "Séries",
    available: { includeItemTypes: ["Series"] },
    rows: [
      { title: "Séries populaires", type: 9 },
      { title: "Action et aventure", type: 16, data: TV.actionAdventure },
      { title: "Comédie", type: 16, data: TV.comedy },
      { title: "Drame", type: 16, data: TV.drama },
      { title: "Policier", type: 16, data: TV.crime },
      {
        title: "Science-fiction et fantastique",
        type: 16,
        data: TV.scifiFantasy,
      },
      { title: "Mystère", type: 16, data: TV.mystery },
      { title: "Guerre et politique", type: 16, data: TV.warPolitics },
      { title: "Western", type: 16, data: TV.western },
      { title: "Documentaire", type: 16, data: TV.documentary },
      { title: "Téléréalité", type: 16, data: TV.reality },
    ],
  },
  {
    id: "animes",
    label: "Animés",
    available: { includeItemTypes: ["Series", "Movie"], libraryName: "Animés" },
    rows: [
      { title: "Séries animés", type: 15, data: ANIME },
      { title: "Films animés", type: 13, data: ANIME },
      {
        title: "Action et aventure",
        type: 15,
        data: anime(TV.actionAdventure),
      },
      { title: "Comédie", type: 15, data: anime(TV.comedy) },
      { title: "Drame", type: 15, data: anime(TV.drama) },
      {
        title: "Science-fiction et fantastique",
        type: 15,
        data: anime(TV.scifiFantasy),
      },
      { title: "Mystère", type: 15, data: anime(TV.mystery) },
      {
        title: "Films animés : aventure",
        type: 13,
        data: anime(MOVIE.adventure),
      },
      {
        title: "Films animés : fantastique",
        type: 13,
        data: anime(MOVIE.fantasy),
      },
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
      { title: "Dessins animés", type: 14, data: MOVIE.animation },
      { title: "Films en famille", type: 14, data: MOVIE.family },
      { title: "Séries pour enfants", type: 16, data: TV.kids },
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

/**
 * Qualité par défaut sur téléphone : un 4K HDR lu tel quel fige le téléphone (décodage
 * + copie de chaque image), le NAS le convertit mieux. La TV garde Auto.
 */
export const CINEMAISON_PHONE_BITRATE_KEY = "8 Mb/s";
