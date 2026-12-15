import { describe, expect, it } from "vitest";
import { gameActionSchema, lobbyChoiceSchema } from "./protocol";

describe("game action schema", function () {
	it("strips dice values from a roll", function () {
		expect(gameActionSchema.parse({ type: "roll", dice: [6, 6, 6, 6] })).toEqual({ type: "roll" });
	});
	it("accepts choose and taxi", function () {
		expect(gameActionSchema.safeParse({ type: "choose", option: 2 }).success).toBe(true);
		expect(gameActionSchema.safeParse({ type: "taxi" }).success).toBe(true);
	});
	it("rejects unknown and dropped actions", function () {
		expect(gameActionSchema.safeParse({ type: "predict" }).success).toBe(false);
		expect(gameActionSchema.safeParse({ type: "choose", option: 9 }).success).toBe(false);
		expect(lobbyChoiceSchema.safeParse({ kind: "set-theme", theme: "dark" }).success).toBe(false);
	});
});
