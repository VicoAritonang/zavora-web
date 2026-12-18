import type { MetadataRoute } from "next";

/**
 * Mesin pencari boleh mengindeks halaman (karya kreator perlu ditemukan),
 * tetapi crawler pelatihan AI ditolak. robots.txt bersifat sukarela; blokir
 * yang ditegakkan ada di Cloudflare AI Crawl Control (lihat docs/PERLINDUNGAN-KONTEN.md).
 */
const AI_TRAINING = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "Claude-Web",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "Meta-ExternalAgent",
  "meta-externalagent",
  "FacebookBot",
  "PerplexityBot",
  "Amazonbot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "img2dataset",
  "omgili",
  "Timpibot",
  "AI2Bot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      ...AI_TRAINING.map((userAgent) => ({ userAgent, disallow: "/" })),
      { userAgent: "*", allow: "/", disallow: ["/api/", "/studio-hours/monitor"] },
    ],
  };
}
