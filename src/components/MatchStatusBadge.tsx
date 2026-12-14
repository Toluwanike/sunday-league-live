import { Badge } from "@/components/ui/badge";
import type { MatchStatus } from "@/lib/supabase-helpers";

export default function MatchStatusBadge({ status }: { status: MatchStatus }) {
  const statusStr = status as string;

  switch (statusStr) {
    case "live":
      return (
        <Badge className="bg-destructive text-destructive-foreground border-transparent gap-1.5 font-semibold">
          <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
          Live
        </Badge>
      );
    case "halftime":
      return (
        <Badge className="bg-secondary text-foreground border-border font-semibold">
          Half-time
        </Badge>
      );
    case "paused":
      return (
        <Badge className="bg-secondary text-foreground border-border font-semibold">
          Paused
        </Badge>
      );
    case "finished":
      return (
        <Badge className="bg-secondary/80 text-muted-foreground border-transparent font-semibold">
          Full-time
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-muted-foreground font-medium">
          Scheduled
        </Badge>
      );
  }
}