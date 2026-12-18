/**
 * Tema visual satu galaksi. Setiap tema satu modul (dimuat lewat
 * `loadTheme`, jadi satu chunk per galaksi): langit, lengan debu, inti, dan
 * partikel suasana dengan sprite yang dilukis sendiri. Mesin scene
 * (GalaxyScene) sama untuk semua galaksi; tema hanya data + pelukis sprite.
 */
export interface GalaxyTheme {
  /** tiga warna langit (shader Sky) */
  sky: [string, string, string];
  background: string;
  /** jarak kabut: dekat, jauh */
  fog: [number, number];
  dust: {
    count: number;
    arms: number;
    /** warna debu, dicampur per lengan */
    colors: string[];
    /** kelengkungan lengan spiral */
    twist: number;
    thickness: number;
  };
  core: { inner: string; outer: string; size: number };
  ambient: {
    count: number;
    colors: string[];
    size: number;
    /** satuan per detik; positif = naik */
    rise: number;
    drift: number;
    /** pelukis sprite partikel di kanvas `s`×`s`, latar transparan */
    paint: (g: CanvasRenderingContext2D, s: number) => void;
    additive: boolean;
  };
  /** warna garis orbit & label */
  accent: string;
}

/** Bintik bercahaya lembut: sprite bawaan banyak tema. */
export function softDot(g: CanvasRenderingContext2D, s: number) {
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
}
