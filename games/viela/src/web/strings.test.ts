import { describe, expect, it } from "vitest";
import { FLAVOUR_COUNT, PUBS } from "../rules/index";
import { FI } from "./strings.fi";

describe("Finnish copy", function () {
	it("tells where a player drank and which pubs became theirs", function () {
		expect(FI.table.logDrank(["Plevna"])).toBe("joi kuppilassa Plevna");
		expect(FI.table.logDrank(["Plevna"], 1)).toBe("ryyppäsi kuppilassa Plevna");
		expect(FI.table.logDrank(["Plevna"], FI.table.drankVerbs.length)).toBe("joi kuppilassa Plevna");
		expect(FI.table.drankVerbs).toHaveLength(30);
		expect(new Set(FI.table.drankVerbs).size).toBe(30);
		expect(FI.table.logDrank(["Plevna", "Telakka"])).toBe("joi kuppiloissa Plevna ja Telakka");
		expect(FI.table.logDrank(["Plevna", "Telakka", "Ruma"])).toBe("joi kuppiloissa Plevna, Telakka ja Ruma");
		expect(FI.table.logClaimed(["Ruma"])).toBe("uusi kantapaikka Ruma");
	});
	it("tells where a taxi banked one round less", function () {
		expect(FI.table.slipped(["Plevna"])).toBe("paikka varattu, kierros alaspäin: Plevna");
		expect(FI.table.slipped(["Plevna", "Ruma"])).toBe("paikka varattu, kierros alaspäin: Plevna ja Ruma");
	});
	it("has a flavour line for every server flavour index", function () {
		expect(FI.flavour).toHaveLength(FLAVOUR_COUNT);
	});
	it("names every pub", function () {
		for (const pub of PUBS) { expect(FI.pubs[pub]).toBeTruthy(); }
	});
});
