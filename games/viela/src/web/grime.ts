import type { CSSProperties } from "react";
import { asset } from "./assets";

/** Small seeded generator (mulberry32): the same seed gives the same sequence in every browser. */
function seeded(seed: number): () => number {
	let state = seed;
	return function () {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function hashOf(text: string): number {
	let hash = 2166136261;
	for (const char of text) { hash = Math.imul(hash ^ char.charCodeAt(0), 16777619); }
	return hash >>> 0;
}

type DecalKind = "spill" | "ring" | "residue" | "web";

const DECAL_COUNT = 3;

function between(random: () => number, min: number, max: number): number {
	return min + random() * (max - min);
}

/** Vary the finish of roughly one round in seven with the same decal for every viewer. */
export function grimeStyle(matchId: string, pub: number, round: number, height: number): CSSProperties | null {
	if (round >= height) { return null; }
	const random = seeded(hashOf(`${matchId}:${pub}:${round}`));
	if (random() >= 1 / 7) { return null; }

	const upper = round > height / 2;
	const pick = random();
	const kind: DecalKind = pick < 0.38 ? "spill" : pick < 0.69 ? "ring" : upper ? "web" : "residue";
	const variant = 1 + Math.floor(random() * DECAL_COUNT);
	const flip = random() < 0.5;
	const corner = kind === "web";
	const x = corner ? (flip ? between(random, 79, 83) : between(random, 17, 21)) : between(random, 34, 66);
	const y = corner ? between(random, 35, 40) : between(random, 44, 56);
	return {
		"--grime-image": `url("${asset(`art/round-decals/${kind}-${variant}.webp`)}")`,
		"--grime-x": `${x.toFixed(1)}%`,
		"--grime-y": `${y.toFixed(1)}%`,
		"--grime-width": `${between(random, corner ? 28 : 43, corner ? 34 : 65).toFixed(1)}%`,
		"--grime-height": `${between(random, 55, 81).toFixed(1)}%`,
		"--grime-rotation": `${between(random, corner ? -6 : -24, corner ? 6 : 24).toFixed(1)}deg`,
		"--grime-flip": flip ? -1 : 1,
		"--grime-opacity": between(random, 0.12, 0.22).toFixed(2),
	} as CSSProperties;
}
