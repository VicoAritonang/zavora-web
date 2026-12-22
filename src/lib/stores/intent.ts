"use client";

import { useCallback } from "react";
import { useSession, type Intent } from "./session";
import { useUI } from "./ui";

/**
 * Intent preservation (plan/07 §3): aksi visitor disimpan, lalu dijalankan
 * otomatis setelah daftar & onboarding. Satu util untuk semua aksi menulis.
 */

const KEY: Partial<Record<Intent["type"], "appreciated" | "following" | "joinedRooms" | "rak" | "meToo" | "jams">> = {
  apresiasi: "appreciated",
  ikuti: "following",
  "gabung-ruang": "joinedRooms",
  "simpan-rak": "rak",
  "aku-juga-mau": "meToo",
  "ikut-jam": "jams",
};

function idOf(i: Intent): string {
  switch (i.type) {
    case "apresiasi":
    case "simpan-rak":
    case "komentar":
    case "kritik":
      return i.karyaId;
    case "ikuti":
      return i.handle;
    case "gabung-ruang":
    case "ikut-jam":
      return i.slug;
    case "aku-juga-mau":
      return i.id;
    case "lamar-crew":
    case "kirim-kartu":
      return `${i.crew}:${i.role}`;
    case "buku-tamu":
      return i.handle;
    case "buka-crew":
      return i.title;
    case "tiru-tata":
      return i.handle;
    case "beli-barang":
      return i.id;
    case "buka-rumah":
      return i.kode ?? "rumahku";
    case "langit":
      return i.ruang;
  }
}

export function intentDoneCopy(i: Intent): string {
  switch (i.type) {
    case "apresiasi":
      return `Apresiasi terkirim ke ${i.to} ✓`;
    case "komentar":
      return `Komentarmu untuk ${i.to} sudah tayang ✓`;
    case "kritik":
      return `Form kritik untuk ${i.to} siap diisi`;
    case "ikuti":
      return `Kamu sekarang mengikuti ${i.to} ✓`;
    case "gabung-ruang":
      return `Kamu bergabung ke Ruang ${i.name} ✓`;
    case "lamar-crew":
      return `Lamaranmu ke ${i.crewTitle} (${i.role}) terkirim ✓`;
    case "ikut-jam":
      return `Kamu ikut ${i.label} ✓`;
    case "simpan-rak":
      return `"${i.title}" tersimpan di Rak-mu ✓`;
    case "aku-juga-mau":
      return `Ditandai "aku juga mau" ✓`;
    case "buku-tamu":
      return `Catatanmu tertempel di rumah ${i.to} ✓`;
    case "kirim-kartu":
      return `Kartu kreatormu siap dikirim ke ${i.crewTitle}`;
    case "buka-crew":
      return "Markasmu siap. Lanjut susun kursinya.";
    case "tiru-tata":
      return `Tata letak ${i.to} siap kamu ubah`;
    case "beli-barang":
      return `Membeli ${i.nama}…`;
    case "buka-rumah":
      return i.kode ? `Membuka pintu ${i.to}…` : "Tinggal beri nama rumahmu, lalu bangun";
    case "langit":
      return `Langit ${i.name} menunggu cahayamu`;
  }
}

export function gateCopy(i: Intent): { title: string; body: string } {
  switch (i.type) {
    case "apresiasi":
      return { title: `Apresiasimu untuk ${i.to} akan tersampaikan.`, body: "Gabung dulu, 30 detik saja." };
    case "komentar":
      return { title: "Komentarmu sudah kami simpan.", body: `Gabung untuk mengirimnya ke ${i.to}.` };
    case "kritik":
      return { title: `${i.to} sedang menunggu kritik.`, body: "Gabung untuk memberi kritik terstruktur." };
    case "ikuti":
      return { title: `Ikuti perjalanan ${i.to}.`, body: "Karyanya akan muncul di beranda-mu." };
    case "gabung-ruang":
      return { title: `Kamu akan bergabung ke Ruang ${i.name}.`, body: "Host akan menyapamu di thread Sambutan." };
    case "lamar-crew":
      return { title: `Lamaranmu ke ${i.crewTitle} menunggu.`, body: `Slot ${i.role} masih terbuka.` };
    case "ikut-jam":
      return { title: `${i.label} menunggu entrimu.`, body: "Gabung untuk ikut dan dapat pengingat tenggat." };
    case "simpan-rak":
      return { title: `Simpan "${i.title}" ke Rak.`, body: "Rak-mu bisa diikuti orang lain." };
    case "aku-juga-mau":
      return { title: "Kamu juga mau belajar ini?", body: "Mentor akan melihat berapa banyak yang menunggu." };
    case "buku-tamu":
      return { title: `Catatanmu untuk ${i.to} sudah kami simpan.`, body: "Gabung untuk menempelkannya di buku tamu." };
    case "kirim-kartu":
      return { title: `Kursi ${i.role} di ${i.crewTitle} masih kosong.`, body: "Gabung dulu, lalu kartu kreatormu langsung dikirim ke ketua." };
    case "buka-crew":
      return { title: "Kumpulkan Crew-mu sendiri.", body: "Gabung dulu supaya kartu kreator yang masuk sampai ke mejamu." };
    case "tiru-tata":
      return { title: `Pakai tata letak ${i.to} untuk profilmu.`, body: "Gaya dan susunannya ikut, isinya kamu isi sendiri." };
    case "beli-barang":
      return { title: `${i.nama} menunggu di Toko.`, body: "Gabung dulu: setiap akun baru mendapat 500 Koin Zavora." };
    case "buka-rumah":
      return i.kode ? { title: `Belajar bareng di ${i.to}.`, body: "Gabung dulu supaya tuan rumah tahu siapa yang mengetuk pintunya." } : { title: "Bangun rumah belajarmu.", body: "Meja belajar, meja kerja, dan teman yang kamu undang sendiri." };
    case "langit":
      return { title: i.niat === "rasi" ? `Isi titik berikutnya di langit ${i.name}.` : i.niat === "sinar" ? `Sinari bintang di langit ${i.name}.` : `Nyalakan bintang pertamamu di ${i.name}.`, body: "Gabung dulu, 30 detik saja. Kamu sekaligus menjadi anggota Ruang-nya." };
  }
}

export function executeIntent(i: Intent) {
  const key = KEY[i.type];
  if (key) useSession.getState().toggle(key, idOf(i), true);
  if (i.type === "lamar-crew") useSession.getState().apply(i.crew, i.role);
  if (i.type === "komentar") useSession.getState().addComment(i.karyaId, i.body);
  if (i.type === "buku-tamu" || i.type === "kirim-kartu" || i.type === "tiru-tata" || i.type === "beli-barang" || i.type === "buka-rumah" || i.type === "langit") window.dispatchEvent(new CustomEvent("zavora:intent", { detail: i }));
  useUI.getState().toast({ title: intentDoneCopy(i), tone: "success" });
}

/** `withAuthIntent`: jalankan bila sudah masuk, atau buka soft-gate dengan niat tersimpan. */
export function useAuthAction() {
  const user = useSession((s) => s.user);
  const openGate = useUI((s) => s.openGate);
  const setPending = useSession((s) => s.setPendingIntent);
  return useCallback(
    (intent: Intent, run?: () => void) => {
      if (user) {
        if (run) run();
        else executeIntent(intent);
        return true;
      }
      setPending(intent);
      try {
        sessionStorage.setItem("zavora-intent", JSON.stringify(intent));
      } catch {}
      openGate(intent);
      return false;
    },
    [user, openGate, setPending],
  );
}

export function isOn(list: string[], i: Intent) {
  return list.includes(idOf(i));
}
