import { expect, it } from "vitest";
import { creators } from "@/lib/data/creators";
import { registerCreator } from "@/lib/data/registry";
import { kartuContoh } from "./store";

const url = "https://www.instagram.com/akun.asli";

it("akun database yang didaftarkan halaman tidak pernah dianggap kreator contoh", () => {
  registerCreator({ ...creators[0], handle: "akun.asli", name: "Akun Asli", links: { instagram: url } });
  expect(kartuContoh("akun.asli", "instagram", url)).toBeNull();
});

it("kreator bawaan tetap memakai kartu contoh", () => {
  const c = creators.find((x) => x.links?.instagram)!;
  expect(kartuContoh(c.handle, "instagram", c.links!.instagram!)).toMatchObject({ contoh: true });
  expect(kartuContoh(c.handle, "instagram", "https://www.instagram.com/lainnya")).toBeNull();
});
