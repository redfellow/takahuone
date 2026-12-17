/** Reads a number from the environment. Compose passes an empty text for a variable that is not set, so that counts as missing too. */
export function optionalNumber(value: string | undefined): number | undefined {
	return value === undefined || value.trim() === "" ? undefined : Number(value);
}
