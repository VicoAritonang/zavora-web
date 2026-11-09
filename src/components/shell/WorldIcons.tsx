import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Ikon navigasi dua dunia. Bagian `.lit` adalah "jendela" ikon: di terang jadi
 * goresan tinta, di malam jadi cahaya. Gerak hover per ikon ada di globals.css.
 */
interface IconProps {
  className?: string;
  active?: boolean;
}

function Base({ name, className, active, children }: IconProps & { name: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("wi", `wi-${name}`, active && "wi-on", className)}>
      {children}
    </svg>
  );
}

const ink = { pathLength: 1 } as const;

export const HomeIcon = (p: IconProps) => (
  <Base name="home" {...p}>
    <path {...ink} className="roof" d="M3 11.5 12 4l9 7.5" />
    <path {...ink} d="M5.5 10v9.5h13V10" />
    <rect {...ink} className="lit" x="10" y="13" width="4" height="4.4" rx=".7" />
  </Base>
);

export const CompassIcon = (p: IconProps) => (
  <Base name="compass" {...p}>
    <circle {...ink} cx="12" cy="12" r="9" />
    <path {...ink} className="lit needle" d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z" />
  </Base>
);

export const OrbitIcon = (p: IconProps) => (
  <Base name="orbit" {...p}>
    <circle {...ink} className="lit core" cx="12" cy="12" r="3" />
    <g className="ring">
      <ellipse {...ink} cx="12" cy="12" rx="10" ry="4.4" transform="rotate(-27 12 12)" />
    </g>
  </Base>
);

export const RuangIcon = (p: IconProps) => (
  <Base name="ruang" {...p}>
    <circle {...ink} cx="12" cy="12" r="9" />
    <circle {...ink} className="lit pulse" cx="12" cy="12" r="2.6" />
  </Base>
);

export const JamIcon = (p: IconProps) => (
  <Base name="jam" {...p}>
    <path {...ink} className="lit star" d="M12 3.5 13.9 10l6.6 2-6.6 2-1.9 6.5-1.9-6.5-6.6-2 6.6-2z" />
    <circle className="lit tiny" cx="19.5" cy="5" r="1" />
  </Base>
);

export const CrewIcon = (p: IconProps) => (
  <Base name="crew" {...p}>
    <path {...ink} d="M5 21V4" />
    <path {...ink} className="lit flag" d="M5 4.5c4-2.5 7 2 14 0v10c-7 2-10-2.5-14 0" />
  </Base>
);

export const BelajarIcon = (p: IconProps) => (
  <Base name="belajar" {...p}>
    <path {...ink} className="lit" d="M12 6.5C10 4.8 7 4.5 3.5 5v13.5c3.5-.5 6.5-.2 8.5 1.5 2-1.7 5-2 8.5-1.5V5C17 4.5 14 4.8 12 6.5z" />
    <path {...ink} className="page" d="M12 6.5V20" />
  </Base>
);

export const PeluangIcon = (p: IconProps) => (
  <Base name="peluang" {...p}>
    <rect {...ink} className="lit" x="3.5" y="8" width="17" height="12" rx="2.5" />
    <path {...ink} className="handle" d="M8.5 8V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2" />
  </Base>
);

export const TimerIcon = (p: IconProps) => (
  <Base name="timer" {...p}>
    <circle {...ink} className="lit" cx="12" cy="13.5" r="7.5" />
    <path {...ink} className="hand" d="M12 13.5V9.5" />
    <path {...ink} d="M10 3h4" />
  </Base>
);

export const BellIcon = (p: IconProps) => (
  <Base name="bell" {...p}>
    <path {...ink} className="lit swing" d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15z" />
    <path {...ink} d="M10.3 21a2 2 0 0 0 3.4 0" />
  </Base>
);

export const PlusIcon = (p: IconProps) => (
  <Base name="plus" {...p}>
    <g className="spin">
      <path {...ink} d="M12 5v14M5 12h14" />
    </g>
  </Base>
);

export const ProfilIcon = (p: IconProps) => (
  <Base name="profil" {...p}>
    <circle {...ink} className="lit" cx="12" cy="8.5" r="4" />
    <path {...ink} d="M4.5 20.5c1.4-3.8 4.2-5.5 7.5-5.5s6.1 1.7 7.5 5.5" />
  </Base>
);
