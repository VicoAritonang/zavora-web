import type { LinkPage } from "@/lib/core/links";

/**
 * Halaman tautan contoh untuk showcase. Akun sungguhan menyusunnya sendiri
 * di /pengaturan/tautan (tabel link_pages + link_items).
 */
export const seedLinkPages: Record<string, LinkPage[]> = {
  raka: [
    {
      slug: "utama",
      title: "Raka Pratama",
      bio: "Ilustrator karakter dari Bandung. Komisi dibuka sampai akhir bulan.",
      theme: { preset: "kertas", button: "pil" },
      showSocial: true,
      primary: true,
      items: [
        { id: "l_rakautama2aa", kind: "header", label: "Sedang dikerjakan", enabled: true },
        { id: "l_rakautama2ab", kind: "karya", label: "Gadis Payung", karyaId: "k-gadis-payung", enabled: true },
        { id: "l_rakautama2ac", kind: "karya", label: "Zine: Kota yang Hujan", karyaId: "b-zine-hujan", enabled: true },
        { id: "l_rakautama2ad", kind: "header", label: "Kerja bareng", enabled: true },
        { id: "l_rakautama2ae", kind: "link", label: "Daftar harga komisi", url: "https://zavora.id/@raka/komisi", enabled: true },
        { id: "l_rakautama2af", kind: "link", label: "Toko print (Karyakarsa)", url: "https://karyakarsa.com/raka", enabled: true },
      ],
    },
    {
      slug: "komisi",
      title: "Komisi Raka",
      bio: "Ilustrasi karakter, full color. Antrean 3 slot per bulan.",
      theme: { preset: "senja", button: "kotak" },
      showSocial: false,
      primary: false,
      items: [
        { id: "l_rakakomisiaa", kind: "header", label: "Paket", enabled: true },
        { id: "l_rakakomisiab", kind: "link", label: "Bust-up · mulai Rp350rb", url: "https://forms.gle/zavora-raka-bust", enabled: true },
        { id: "l_rakakomisiac", kind: "link", label: "Full body · mulai Rp750rb", url: "https://forms.gle/zavora-raka-full", enabled: true },
        { id: "l_rakakomisiad", kind: "header", label: "Contoh karya", enabled: true },
        { id: "l_rakakomisiae", kind: "karya", label: "Kurir Malam", karyaId: "k-kurir-malam", enabled: true },
        { id: "l_rakakomisiaf", kind: "link", label: "Tanya dulu lewat WhatsApp", url: "https://wa.me/6281200000000", enabled: true },
      ],
    },
  ],
  dita: [
    {
      slug: "utama",
      title: "Dita Anjani",
      bio: "Lo-fi dari kamar kos di Jogja.",
      theme: { preset: "malam", button: "pil" },
      showSocial: true,
      primary: true,
      items: [
        { id: "l_ditautamaaaa", kind: "karya", label: "Senja di Kaliurang", karyaId: "m-senja-kaliurang", enabled: true },
        { id: "l_ditautamaaab", kind: "karya", label: "Angkot Terakhir", karyaId: "m-angkot-terakhir", enabled: true },
        { id: "l_ditautamaaac", kind: "link", label: "EP Senja: cari vokalis", url: "https://zavora.id/@dita/ep-senja", enabled: true },
      ],
    },
    {
      slug: "ep-senja",
      title: "EP Senja",
      bio: "Lima lagu tentang pulang. Rilis Desember.",
      theme: { preset: "neon", button: "garis" },
      showSocial: true,
      primary: false,
      items: [
        { id: "l_ditaepsenjaa", kind: "karya", label: "Single pertama: Senja di Kaliurang", karyaId: "m-senja-kaliurang", enabled: true },
        { id: "l_ditaepsenjab", kind: "link", label: "Pre-save di Spotify", url: "https://open.spotify.com/search/dita", enabled: true },
        { id: "l_ditaepsenjac", kind: "link", label: "Gabung Crew EP Senja", url: "https://zavora.id/crew/ep-senja", enabled: true },
      ],
    },
  ],
  sekar: [
    {
      slug: "utama",
      title: "Sekar",
      bio: "Batik tulis, pewarna alam.",
      theme: { preset: "kawung", button: "kotak" },
      showSocial: true,
      primary: true,
      items: [
        { id: "l_sekarutamaaa", kind: "karya", label: "Batik Tulis Kawung Hujan", karyaId: "l-kawung-hujan", enabled: true },
        { id: "l_sekarutamaab", kind: "link", label: "Kelas membatik (Sabtu)", url: "https://zavora.id/belajar", enabled: true },
      ],
    },
  ],
};

export const seedLinkPagesOf = (handle: string): LinkPage[] => seedLinkPages[handle] ?? [];
