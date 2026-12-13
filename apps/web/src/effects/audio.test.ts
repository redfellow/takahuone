import { describe, expect, it } from "vitest";
import { BAR_SOUNDS, barDelay, detuneRate, EFFECT_PEAK, muffleCutoff, normalizationGain, pickBarSound, pickTake, SOUNDS, type BarSound } from "./audio";

function sequence(...values: number[]): () => number {
	let index = 0;
	return function () { return values[index++ % values.length]!; };
}

describe("table audio choices", function () {
	it("never repeats the last take when another exists", function () {
		const takes = SOUNDS.land;
		for (const last of takes) {
			for (const value of [0, 0.4, 0.99]) { expect(pickTake(takes, last, sequence(value))).not.toBe(last); }
		}
	});
	it("uses the only take of a single-take effect", function () {
		expect(pickTake(SOUNDS.fanfare, "fanfare-1", sequence(0.7))).toBe("fanfare-1");
	});
	it("detunes within three percent either way", function () {
		expect(detuneRate(sequence(0))).toBeCloseTo(0.97, 10);
		expect(detuneRate(sequence(0.5))).toBeCloseTo(1, 10);
		expect(detuneRate(sequence(1))).toBeCloseTo(1.03, 10);
	});
	it("raises quiet takes toward the shared peak, at most fourfold", function () {
		expect(normalizationGain(EFFECT_PEAK)).toBeCloseTo(1);
		expect(normalizationGain(EFFECT_PEAK / 2)).toBeCloseTo(2);
		expect(normalizationGain(1)).toBeCloseTo(EFFECT_PEAK);
		expect(normalizationGain(0.01)).toBe(4);
		expect(normalizationGain(0)).toBe(1);
		expect(normalizationGain(Number.NaN)).toBe(1);
	});
	it("muffles the ambience more as the table gets tipsier", function () {
		expect(muffleCutoff(0)).toBe(16000);
		expect(muffleCutoff(1)).toBe(900);
		expect(muffleCutoff(0.5)).toBeLessThan(muffleCutoff(0.25));
	});
	it("lists every file the sound brief asks for", function () {
		const files = [...Object.values(SOUNDS).flat(), ...Object.values(BAR_SOUNDS).flat()];
		expect(files).toHaveLength(26);
		expect(new Set(files).size).toBe(files.length);
		expect(files.some(file => file.includes("ambience"))).toBe(false);
	});
	it("leaves 30 to 80 seconds of quiet between bar sounds", function () {
		expect(barDelay(() => 0)).toBe(30_000);
		expect(barDelay(() => 0.999999)).toBeLessThan(80_000);
		expect(barDelay(() => 0.5)).toBe(55_000);
	});
	it("never plays the same kind of bar sound twice in a row and reaches every kind", function () {
		let last: BarSound | undefined;
		const heard = new Set<string>();
		for (let index = 0; index < 300; index++) {
			const next = pickBarSound(last, Math.random);
			expect(next.kind).not.toBe(last);
			expect(BAR_SOUNDS[next.kind]).toContain(next.take);
			heard.add(next.take);
			last = next.kind;
		}
		expect(heard.size).toBe(Object.values(BAR_SOUNDS).flat().length);
		expect(pickBarSound("clink", sequence(0, 0)).kind).toBe("can");
		expect(pickBarSound("clink", sequence(0.99, 0)).kind).toBe("pour");
	});
});
