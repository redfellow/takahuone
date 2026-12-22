import type { FoodId, Gull } from "../rules/cards";

/** The address of one of the game's own files: `public/` is served under the game's name. */
export function asset(path: string): string { return `/games/snagari/${path}`; }
/** Every picture of the game. To replace one, add the new file and change its name here; the stylesheet names only the scene, `art/hero.webp`. */
export const ART = {
	foods: {
		ranskalaiset: "art/food-ranskalaiset.webp", nakki: "art/food-nakki.webp", makkaraperunat: "art/food-makkaraperunat.webp",
		grillimakkara: "art/food-grillimakkara.webp", lihapiirakka: "art/food-lihapiirakka.webp", hotdog: "art/food-hotdog.webp",
		hampurilainen: "art/food-hampurilainen.webp", kebab: "art/food-kebab.webp", nugetit: "art/food-nugetit.webp",
		mustamakkara: "art/food-mustamakkara.webp", vety: "art/food-vety.webp", porilainen: "art/food-porilainen.webp"
	} satisfies Record<FoodId, string>,
	gulls: { triple: "art/gull-triple.webp", picky: "art/gull-picky.webp", sleepy: "art/gull-sleepy.webp" } satisfies Record<Gull, string>,
	customers: ["art/customer-taksikuski.webp", "art/customer-portsari.webp", "art/customer-opiskelija.webp", "art/customer-morsian.webp", "art/customer-yobussikuski.webp", "art/customer-mummo.webp"],
	bell: "art/bell.webp", boss: "art/boss.webp", favicon: "art/favicon.png"
} as const;
