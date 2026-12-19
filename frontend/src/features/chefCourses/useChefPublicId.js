import { useEffect, useState } from "react";
import { chefProfileService } from "./chefProfileService";

export default function useChefPublicId(userId, enabled) {
  const [profile, setProfile] = useState(null);
  const publicId = profile?.userId === userId ? profile.publicId : null;

  useEffect(() => {
    if (!userId || !enabled || publicId) return;
    const controller = new AbortController();
    chefProfileService.get(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && data.public_id) {
          setProfile({ userId, publicId: data.public_id });
        }
      })
      .catch(() => {
        // The private profile link remains available if the public profile cannot be loaded.
      });
    return () => controller.abort();
  }, [userId, enabled, publicId]);

  return publicId;
}
