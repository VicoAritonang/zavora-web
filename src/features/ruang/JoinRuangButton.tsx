"use client";

import { Button } from "@/components/ui/Button";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";

export function JoinRuangButton({ slug, name, size = "sm", onJoined }: { slug: string; name: string; size?: "sm" | "md"; onJoined?: () => void }) {
  const run = useAuthAction();
  const joined = useSession((s) => s.joinedRooms.includes(slug));
  return (
    <Button
      size={size}
      variant={joined ? "secondary" : "primary"}
      onClick={() =>
        run({ type: "gabung-ruang", slug, name }, () => {
          useSession.getState().toggle("joinedRooms", slug);
          if (!joined) onJoined?.();
        })
      }
    >
      {joined ? "✓ Bergabung" : "Gabung"}
    </Button>
  );
}
