import { describe, expect, it } from "vitest";
import { commandSchema, joinSchema } from "./protocol";

describe("command schema", function () {
	it("accepts the room's own commands and leaves moves and lobby choices to the game", function () {
		for (const action of [{ kind: "skip-turn" }, { kind: "ready", ready: true, key: "classic" }, { kind: "add-computer" }, { kind: "game", action: { type: "anything" } }, { kind: "choice", choice: { kind: "anything" } }]) {
			expect(commandSchema.safeParse({ id: "c", revision: 0, action }).success).toBe(true);
		}
	});
	it("rejects unknown commands", function () {
		expect(commandSchema.safeParse({ id: "c", revision: 0, action: { kind: "set-theme", themeId: "orkkipokka" } }).success).toBe(false);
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
