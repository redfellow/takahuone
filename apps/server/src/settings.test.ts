import { expect, it } from "vitest";
import { optionalNumber } from "./settings";

it("reads a number and treats a missing or empty setting as unset", function () {
	expect(optionalNumber("40")).toBe(40);
	expect(optionalNumber("0")).toBe(0);
	expect(optionalNumber(undefined)).toBeUndefined();
	expect(optionalNumber("")).toBeUndefined();
});
