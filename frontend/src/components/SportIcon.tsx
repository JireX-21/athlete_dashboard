import {
  Activity,
  Bike,
  Dumbbell,
  Footprints,
  Mountain,
  Waves,
} from "lucide-react";
import type { SportType } from "../types";

interface SportIconProps {
  sport: SportType;
  className?: string;
}

export function SportIcon({ sport, className = "w-4 h-4" }: SportIconProps) {
  switch (sport) {
    case "running":
      return <Footprints className={className} />;
    case "cycling":
      return <Bike className={className} />;
    case "swimming":
      return <Waves className={className} />;
    case "trail":
      return <Mountain className={className} />;
    case "strength":
      return <Dumbbell className={className} />;
    default:
      return <Activity className={className} />;
  }
}
