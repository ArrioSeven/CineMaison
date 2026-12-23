import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Alert } from "react-native";
import { DeleteRequestButton } from "@/components/seerr/DeleteRequestButton";
import { Permission } from "@/utils/seerr/permissions";
import {
  type MediaInfo,
  MediaRequestStatus,
  MediaStatus,
} from "@/utils/seerr/types";

const mockUser = { id: 1, permissions: Permission.MANAGE_REQUESTS };
const mockCalls: string[] = [];
const mockSeerrApi = {
  deleteMediaFile: jest.fn(async (id: number) => {
    mockCalls.push(`file ${id}`);
  }),
  deleteRequest: jest.fn(async (id: number) => {
    mockCalls.push(`request ${id}`);
  }),
};
jest.mock("@/hooks/useSeerr", () => ({
  useSeerr: () => ({
    seerrApi: mockSeerrApi,
    seerrUser: mockUser,
    refreshAfterRequest: jest.fn(),
  }),
}));

const media = (status: MediaStatus) =>
  ({
    id: 44,
    status,
    requests: [
      {
        id: 7,
        is4k: false,
        status: MediaRequestStatus.APPROVED,
        requestedBy: { id: 1 },
      },
    ],
  }) as unknown as MediaInfo;

/** Touche le bouton, puis « Supprimer » dans la confirmation. */
const deleteWith = async (shown: MediaInfo, fresh: MediaInfo) => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await render(
    <DeleteRequestButton
      mediaInfo={shown}
      title='Dune'
      refetch={async () => fresh}
    />,
  );
  await fireEvent.press(screen.getByText("Supprimer la demande"));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(mockCalls).toEqual([]);
  await act(async () => {
    await alert.mock.calls[0][2]?.[1].onPress?.();
  });
};

beforeEach(() => {
  jest.restoreAllMocks();
  mockCalls.length = 0;
});

test("retire de Radarr/Sonarr puis supprime la demande, après confirmation", async () => {
  await deleteWith(
    media(MediaStatus.PROCESSING),
    media(MediaStatus.PROCESSING),
  );
  expect(mockCalls).toEqual(["file 44", "request 7"]);
});

test("garde les fichiers si un épisode est arrivé depuis l'ouverture de la page", async () => {
  await deleteWith(
    media(MediaStatus.PROCESSING),
    media(MediaStatus.PARTIALLY_AVAILABLE),
  );
  expect(mockCalls).toEqual(["request 7"]);
});

test("garde la demande si Radarr/Sonarr refuse, pour pouvoir réessayer", async () => {
  mockSeerrApi.deleteMediaFile.mockRejectedValueOnce(new Error("500"));
  await deleteWith(
    media(MediaStatus.PROCESSING),
    media(MediaStatus.PROCESSING),
  );
  expect(mockCalls).toEqual([]);
});

test("ne propose rien à supprimer si Seerr ne répond pas", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const refetch = jest.fn().mockRejectedValue(new Error("Network Error"));
  await render(
    <DeleteRequestButton
      mediaInfo={media(MediaStatus.PROCESSING)}
      title='Dune'
      refetch={refetch}
    />,
  );
  await fireEvent.press(screen.getByText("Supprimer la demande"));
  await waitFor(() => expect(refetch).toHaveBeenCalled());
  expect(alert).not.toHaveBeenCalled();
});
