/** Mock UI untuk wajah Studi Kasus: layar checkout sebelum (6 langkah) & sesudah (2 langkah). */

function Phone({ children, tone }: { children: React.ReactNode; tone: "before" | "after" }) {
  return (
    <div className={`h-full max-h-[260px] w-[150px] rounded-[22px] border-[5px] p-2.5 text-[8.5px] shadow-lg ${tone === "before" ? "border-[#3a3a3a] bg-white text-[#333]" : "border-[#12131a] bg-[#fbfaf7] text-[#12131a]"}`}>
      {children}
    </div>
  );
}

export function CheckoutBefore() {
  return (
    <Phone tone="before">
      <p className="text-[9px] font-bold">Checkout (3/6)</p>
      <div className="mt-1.5 flex gap-0.5">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={`h-1 flex-1 rounded ${i < 3 ? "bg-[#888]" : "bg-[#ddd]"}`} />
        ))}
      </div>
      {["Nama lengkap", "No. HP", "Provinsi", "Kota/Kab.", "Kecamatan", "Kode pos", "Alamat lengkap"].map((f) => (
        <div key={f} className="mt-1.5">
          <p className="text-[7px] text-[#888]">{f} *</p>
          <div className="h-3.5 rounded-sm border border-[#ccc]" />
        </div>
      ))}
      <div className="mt-2 rounded bg-[#999] py-1 text-center text-[8px] font-bold text-white">Lanjut ke langkah 4</div>
    </Phone>
  );
}

export function CheckoutAfter() {
  return (
    <Phone tone="after">
      <p className="text-[9px] font-bold">Bayar · 1/2</p>
      <div className="mt-2 rounded-lg border border-[#e8e5df] bg-white p-2">
        <p className="text-[7px] text-[#71737d]">Kirim ke</p>
        <p className="font-semibold">Rumah · Jl. Cihampelas 12</p>
        <p className="text-[7px] text-[#6b35ff]">Terdeteksi dari pesanan lalu ✓</p>
      </div>
      <div className="mt-2 rounded-lg border border-[#e8e5df] bg-white p-2">
        <div className="flex justify-between"><span>Beras 5kg</span><span className="font-semibold">Rp68.000</span></div>
        <div className="flex justify-between text-[#71737d]"><span>Ongkir</span><span>Rp5.000</span></div>
      </div>
      <div className="mx-auto mt-3 grid h-14 w-14 grid-cols-5 gap-[1.5px] rounded bg-white p-1 shadow-sm" aria-hidden>
        {Array.from({ length: 25 }, (_, i) => (
          <span key={i} className={(i * 7) % 3 === 0 || i % 5 === 0 ? "bg-[#12131a]" : "bg-white"} />
        ))}
      </div>
      <div className="mt-2.5 rounded-full bg-[#6b35ff] py-1.5 text-center text-[8.5px] font-bold text-white">Bayar QRIS · Rp73.000</div>
    </Phone>
  );
}
