import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Alert, Linking, Platform } from "react-native";
import { CINEMAISON_LATEST_RELEASE_URL } from "@/constants/CineMaison";
import { isNewerRelease } from "@/utils/cinemaison";
import { getVersionInfo } from "@/utils/version";

interface Release {
  tag_name?: string;
  assets?: { name: string; browser_download_url: string }[];
}

/** Au lancement : propose l'APK de la dernière compilation s'il est plus récent. */
export const CineMaisonUpdate = () => {
  const asked = useRef(false);
  const { data } = useQuery({
    queryKey: ["cinemaison", "latestRelease"],
    queryFn: async (): Promise<Release> => {
      const res = await fetch(CINEMAISON_LATEST_RELEASE_URL);
      if (!res.ok) throw new Error(`GitHub ${res.status}`);
      return res.json();
    },
    enabled: Platform.OS === "android",
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

  useEffect(() => {
    if (asked.current || !data) return;
    const apk = data.assets?.find((a) => a.name.endsWith(".apk"));
    if (!apk || !isNewerRelease(data.tag_name, getVersionInfo().runNumber))
      return;
    asked.current = true;
    Alert.alert(
      "Nouvelle version de CinéMaison",
      "Une mise à jour est prête. Elle se télécharge, puis touche la notification pour l'installer.",
      [
        { text: "Plus tard", style: "cancel" },
        {
          text: "Mettre à jour",
          onPress: () => Linking.openURL(apk.browser_download_url),
        },
      ],
    );
  }, [data]);

  return null;
};
