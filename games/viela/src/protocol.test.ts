import { describe, expect, it } from "vitest";
import { commandSchema, joinSchema } from "./index";

describe("command schema", function () {
	it("strips dice values from a roll", function () {
		const parsed = commandSchema.parse({ id: "c1", revision: 3, action: { kind: "game", action: { type: "roll", dice: [6, 6, 6, 6] } } });
		expect(parsed.action).toEqual({ kind: "game", action: { type: "roll" } });
	});
	it("accepts choose, taxi and skip-turn", function () {
		expect(commandSchema.safeParse({ id: "c", revision: 0, action: { kind: "game", action: { type: "choose", option: 2 } } }).success).toBe(true);
		expect(commandSchema.safeParse({ id: "c", revision: 0, action: { kind: "game", action: { type: "taxi" } } }).success).toBe(true);
		expect(commandSchema.safeParse({ id: "c", revision: 0, action: { kind: "skip-turn" } }).success).toBe(true);
	});
	it("rejects unknown and dropped actions", function () {
		expect(commandSchema.safeParse({ id: "c", revision: 0, action: { kind: "add-computer" } }).success).toBe(false);
		expect(commandSchema.safeParse({ id: "c", revision: 0, action: { kind: "game", action: { type: "predict" } } }).success).toBe(false);
		expect(commandSchema.safeParse({ id: "c", revision: 0, action: { kind: "game", action: { type: "choose", option: 9 } } }).success).toBe(false);
	});
});

describe("join schema", function () {
	it("trims names and limits them to 24 characters", function () {
		expect(joinSchema.parse({ roomId: "r", name: "  Reiska " }).name).toBe("Reiska");
		expect(joinSchema.safeParse({ roomId: "r", name: "   " }).success).toBe(false);
		expect(joinSchema.safeParse({ roomId: "r", name: "x".repeat(25) }).success).toBe(false);
		expect(joinSchema.safeParse({ roomId: "r", name: "🍺".repeat(24) }).success).toBe(true);
		expect(joinSchema.safeParse({ roomId: "r", name: "🍺".repeat(25) }).success).toBe(false);
		expect(joinSchema.parse({ roomId: "r", name: "a\u0308".repeat(24) }).name).toBe("ä".repeat(24));
	});
});
