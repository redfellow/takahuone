/** The kitchen's foods by how common they are, the most common first. A match serves one food of each group, so evenings differ but always play the same. */
export const MENU_CHOICES = [
	["ranskalaiset", "nakki", "makkaraperunat"],
	["grillimakkara", "lihapiirakka", "hotdog"],
	["hampurilainen", "kebab", "nugetit"],
	["mustamakkara", "vety", "porilainen"]
] as const;
export type FoodId = (typeof MENU_CHOICES)[number][number];
/** A food's place on the evening's menu. 0 is the most common and 3 the rarest. */
export type Dish = 0 | 1 | 2 | 3;
export const DISHES: readonly Dish[] = [0, 1, 2, 3];

/** What a gull does when it sits in the kitchen: eats every order of three, eats every order of one dish, or sleeps. */
export const GULLS = ["triple", "picky", "sleepy"] as const;
export type Gull = (typeof GULLS)[number];
/** The only dish the picky gull eats. */
export const PICKY_DISH: Dish = 2;
export const TRIPLE = 3;

export interface Portion { readonly dish: Dish; readonly count: number }
export type Side = 0 | 1;
export interface FoodCard { readonly id: number; readonly kind: "food"; readonly sides: readonly [Portion, Portion] }
export interface GullCard { readonly id: number; readonly kind: "gull"; readonly gull: Gull }
export type Card = FoodCard | GullCard;

/**
 * Each row is one card: a single portion of the first dish, and two or three of the second.
 * The numbers were chosen by simulating matches; see the change's design.
 */
const FOOD_ROWS: readonly (readonly [Dish, Dish, 2 | 3])[] = [
	[0, 1, 2], [0, 1, 2], [0, 1, 3], [0, 2, 2], [0, 2, 2], [0, 2, 3], [0, 3, 2], [0, 3, 2],
	[1, 0, 2], [1, 0, 2], [1, 0, 3], [1, 0, 3], [1, 2, 2], [1, 2, 3], [1, 3, 2],
	[2, 0, 2], [2, 0, 2], [2, 0, 3], [2, 0, 3], [2, 1, 2], [2, 1, 3], [2, 3, 2],
	[3, 0, 2], [3, 0, 3], [3, 1, 2], [3, 1, 3], [3, 2, 2], [3, 2, 3]
];
/** Every card of the game. A card's `id` is its place here. */
export const CARDS: readonly Card[] = [
	...FOOD_ROWS.map(([one, many, count], id): FoodCard => ({ id, kind: "food", sides: [{ dish: one, count: 1 }, { dish: many, count }] })),
	...GULLS.map((gull, index): GullCard => ({ id: FOOD_ROWS.length + index, kind: "gull", gull }))
];
