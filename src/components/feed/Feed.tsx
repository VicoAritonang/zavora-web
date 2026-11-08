"use client";

import { motion } from "motion/react";
import { karya } from "@/lib/data/karya";
import type { FeedItem } from "@/lib/core/types";
import { FeedProvider } from "./FeedContext";
import { KaryaCard } from "./KaryaCard";
import {
  CatatanCard,
  JejakCard,
  OrbitCard,
  PenutupCard,
  PersilanganCard,
  PertanyaanCard,
  PeluangCard,
  PosterCard,
  RakCard,
  SesiCard,
} from "./CommunityCards";

function keyOf(it: FeedItem, i: number) {
  switch (it.kind) {
    case "karya":
    case "tunas":
    case "jejak":
      return `${it.kind}-${it.karya.id}`;
    case "crew":
      return `crew-${it.crew.slug}`;
    case "jam":
      return `jam-${it.jam.slug}`;
    case "belajar":
      return `lr-${it.request.id}`;
    case "peluang":
      return `pl-${it.peluang.id}`;
    case "sesi":
      return `s-${it.sesi.id}`;
    case "rak":
    case "catatan":
      return `${it.kind}-${it.id}`;
    case "persilangan":
      return `x-${it.a.id}-${it.b.id}`;
    case "penutup":
      return `end-${i}`;
  }
}

/** Satu aliran scroll, setiap item tampil dengan wajahnya sendiri. */
export function FeedItemView({ item }: { item: FeedItem }) {
  switch (item.kind) {
    case "karya":
      return <KaryaCard karya={item.karya} />;
    case "tunas":
      return <KaryaCard karya={item.karya} variant="tunas" />;
    case "jejak":
      return <JejakCard karya={item.karya} />;
    case "crew":
      return <OrbitCard crew={item.crew} />;
    case "jam":
      return <PosterCard jam={item.jam} karyaList={karya.filter((k) => k.jam === item.jam.slug)} />;
    case "belajar":
      return <PertanyaanCard r={item.request} />;
    case "peluang":
      return <PeluangCard p={item.peluang} />;
    case "sesi":
      return <SesiCard s={item.sesi} />;
    case "rak":
      return <RakCard {...item} />;
    case "catatan":
      return <CatatanCard {...item} />;
    case "persilangan":
      return <PersilanganCard {...item} />;
    case "penutup":
      return <PenutupCard />;
    default: {
      const never: never = item;
      return never;
    }
  }
}

export function Feed({ items }: { items: FeedItem[] }) {
  return (
    <FeedProvider>
      <div className="space-y-5">
        {items.map((it, i) => (
          <motion.div
            key={keyOf(it, i)}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
          >
            <FeedItemView item={it} />
          </motion.div>
        ))}
      </div>
    </FeedProvider>
  );
}
