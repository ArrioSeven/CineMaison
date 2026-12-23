import { Ionicons } from "@expo/vector-icons";
import type React from "react";
import { useState } from "react";
import { Alert } from "react-native";
import { toast } from "sonner-native";
import { Button } from "@/components/Button";
import { Text } from "@/components/common/Text";
import { useSeerr } from "@/hooks/useSeerr";
import { requestDeletion } from "@/utils/cinemaison";
import { writeErrorLog } from "@/utils/log";
import type { MediaInfo } from "@/utils/seerr/types";

/** Supprime la demande d'un titre et, si rien n'est encore disponible, le retire de Radarr/Sonarr. */
export const DeleteRequestButton: React.FC<{
  mediaInfo: MediaInfo | undefined;
  title: string;
  /** Relit le titre sur Seerr ; rejette si Seerr ne répond pas. */
  refetch: () => Promise<MediaInfo | undefined>;
}> = ({ mediaInfo, title, refetch }) => {
  const { seerrApi, seerrUser, refreshAfterRequest } = useSeerr();
  const [busy, setBusy] = useState(false);

  if (requestDeletion(mediaInfo, seerrUser).requestIds.length === 0)
    return null;

  const remove = async (
    mediaId: number,
    { requestIds, removeFromArr }: ReturnType<typeof requestDeletion>,
  ) => {
    if (!seerrApi) return;
    setBusy(true);
    try {
      // Radarr/Sonarr d'abord : en cas d'échec la demande reste, on peut réessayer
      if (removeFromArr) await seerrApi.deleteMediaFile(mediaId);
      for (const id of requestIds) await seerrApi.deleteRequest(id);
      toast.success("Demande supprimée");
    } catch (error) {
      toast.error("La demande n'a pas pu être supprimée");
      writeErrorLog("Seerr delete request failed", String(error));
    } finally {
      setBusy(false);
      refetch().catch(() => {});
      refreshAfterRequest();
    }
  };

  const confirm = async () => {
    // Relu avant de décider : un épisode arrivé entre-temps ne doit pas être effacé
    setBusy(true);
    let fresh: MediaInfo | undefined;
    try {
      fresh = await refetch();
    } catch (error) {
      toast.error("Seerr ne répond pas, réessaie plus tard");
      writeErrorLog("Seerr delete request check failed", String(error));
      return;
    } finally {
      setBusy(false);
    }
    const plan = requestDeletion(fresh, seerrUser);
    if (!fresh?.id || plan.requestIds.length === 0) return;
    const mediaId = fresh.id;
    Alert.alert(
      "Supprimer la demande ?",
      [
        plan.requestIds.length > 1
          ? `Les ${plan.requestIds.length} demandes en cours pour « ${title} » seront supprimées.`
          : `La demande pour « ${title} » sera supprimée.`,
        plan.removeFromArr &&
          "Le titre sera aussi retiré de Radarr/Sonarr, avec les fichiers déjà téléchargés.",
        plan.partlyOnNas &&
          "Ce qui est déjà sur le NAS est gardé, et Sonarr continue de suivre la série.",
      ]
        .filter(Boolean)
        .join("\n\n"),
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => remove(mediaId, plan),
        },
      ],
    );
  };

  return (
    <Button
      color='red'
      className='mt-4'
      loading={busy}
      disabled={busy}
      onPress={confirm}
      iconLeft={<Ionicons name='trash-outline' size={20} color='white' />}
    >
      <Text className='text-sm'>Supprimer la demande</Text>
    </Button>
  );
};
