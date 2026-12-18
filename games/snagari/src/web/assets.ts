import type { FoodId, Gull } from "../rules/cards";

/** The address of one of the game's own files: `public/` is served under the game's name. */
export function asset(path: string): string { return `/games/snagari/${path}`; }
/** Every picture of the game. To replace one, add the new file and change its name here; the stylesheet names only the scene, `art/hero.svg`. */
export const ART = {
	foods: {
		ranskalaiset: "art/food-ranskalaiset.svg", nakki: "art/food-nakki.svg", makkaraperunat: "art/food-makkaraperunat.svg",
		grillimakkara: "art/food-grillimakkara.svg", lihapiirakka: "art/food-lihapiirakka.svg", hotdog: "art/food-hotdog.svg",
		hampurilainen: "art/food-hampurilainen.svg", kebab: "art/food-kebab.svg", nugetit: "art/food-nugetit.svg",
		mustamakkara: "art/food-mustamakkara.svg", vety: "art/food-vety.svg", porilainen: "art/food-porilainen.svg"
	} satisfies Record<FoodId, string>,
	gulls: { triple: "art/gull-triple.svg", picky: "art/gull-picky.svg", sleepy: "art/gull-sleepy.svg" } satisfies Record<Gull, string>,
	customers: ["art/customer-taksikuski.svg", "art/customer-portsari.svg", "art/customer-opiskelija.svg", "art/customer-morsian.svg", "art/customer-yobussikuski.svg", "art/customer-mummo.svg"],
	bell: "art/bell.svg", boss: "art/boss.svg", favicon: "art/favicon.svg"
} as const;
