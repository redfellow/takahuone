import sharp, { type Sharp } from "sharp";
import { z } from "zod";
import type { FastifyInstance } from "fastify";
import { COASTER_UPLOAD, coasterCropSchema, nameSchema, profileLookSchema, type CoasterOriginal } from "../protocol";
import type { AccountStore, StoredOriginal } from "./account-store";
import type { accountRoutes } from "./accounts";

const { minSide, maxSide, byteLimit } = COASTER_UPLOAD;
const MAX_PIXELS = maxSide * maxSide;
const preferences = z.object({
	name: z.union([z.literal(""), nameSchema]),
	look: profileLookSchema
});
const BASE64_LIMIT = Math.ceil((byteLimit - 1) / 3) * 4;
const picture = z.base64().max(BASE64_LIMIT);
const upload = z.object({ image: picture, original: z.object({ image: picture, crop: coasterCropSchema }).optional() });

function isRaster(input: Buffer): boolean {
	return input.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
		|| input.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
		|| (input.toString("ascii", 0, 4) === "RIFF" && input.toString("ascii", 8, 12) === "WEBP");
}

/** The picture, upright and ready to be re-encoded without its metadata, or null when it is not one a coaster can use. */
async function readPicture(input: Buffer): Promise<Sharp | null> {
	if (input.length >= byteLimit || !isRaster(input)) { return null; }
	const source = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "warning" });
	const { pages = 1, width, height } = await source.metadata();
	const fits = pages === 1 && Math.min(width, height) >= minSide && Math.max(width, height) <= maxSide;
	return fits ? source.autoOrient() : null;
}

export function profileRoutes(app: FastifyInstance, store: AccountStore, access: ReturnType<typeof accountRoutes>): void {
	app.put("/api/account/profile", function (request, reply) {
		if (!access.restrict(request, reply)) { return; }
		const account = access.session(request.headers.cookie);
		if (!account) { return reply.code(401).send(); }
		const body = preferences.safeParse(request.body);
		if (!body.success) {
			return reply.code(400).send({ error: "Tarkista pelaajanimi ja hahmovalinta." });
		}
		return { profile: store.updateProfile(account, body.data.name, body.data.look) };
	});
	app.put("/api/account/coaster", { bodyLimit: 2 * BASE64_LIMIT + 512 }, async function (request, reply) {
		if (!access.restrict(request, reply)) { return; }
		const account = access.session(request.headers.cookie);
		if (!account) { return reply.code(401).send(); }
		const body = upload.safeParse(request.body);
		const invalid = { error: "Valitse alle 512 kt:n JPEG-, PNG- tai WebP-kuva. Kummankin sivun on oltava 257–4096 pikseliä." };
		if (!body.success) { return reply.code(400).send(invalid); }
		let image: Buffer;
		let original: StoredOriginal | null = null;
		try {
			const square = await readPicture(Buffer.from(body.data.image, "base64"));
			if (!square) { return reply.code(400).send(invalid); }
			image = await square.resize(256, 256, { fit: "cover" }).webp({ quality: 85 }).toBuffer();
			if (body.data.original) {
				const { crop } = body.data.original;
				const sent = Buffer.from(body.data.original.image, "base64");
				// Cropping again sends back the kept picture. Storing it as it is keeps it from wearing out a little each time.
				if (store.coasterOriginal(account)?.image.equals(sent)) { original = { image: sent, crop }; }
				else {
					const whole = await readPicture(sent);
					if (!whole) { return reply.code(400).send(invalid); }
					// It has to stay small enough to be sent back. One that does not is left out, and the coaster itself is saved all the same.
					for (const quality of [85, 60]) {
						const kept = await whole.clone().webp({ quality }).toBuffer();
						if (kept.length < byteLimit) { original = { image: kept, crop }; break; }
					}
				}
			}
		}
		catch { return reply.code(400).send(invalid); }
		if (access.session(request.headers.cookie) !== account) { return reply.code(401).send(); }
		return { profile: store.setCoaster(account, image, original) };
	});
	app.get("/api/account/coaster", function (request, reply): CoasterOriginal | undefined {
		if (!access.restrict(request, reply)) { return; }
		const account = access.session(request.headers.cookie);
		if (!account) { void reply.code(401).send(); return; }
		const original = store.coasterOriginal(account);
		if (!original) { void reply.code(404).send({ error: "Alkuperäistä kuvaa ei ole tallessa. Valitse kuva uudelleen." }); return; }
		return { image: original.image.toString("base64"), crop: original.crop };
	});
	app.delete("/api/account/coaster", function (request, reply) {
		if (!access.restrict(request, reply)) { return; }
		const account = access.session(request.headers.cookie);
		if (!account) { return reply.code(401).send(); }
		return { profile: store.setCoaster(account, null) };
	});
	app.get<{ Params: { id: string } }>("/api/coasters/:id", function (request, reply) {
		const id = z.uuid().safeParse(request.params.id);
		const image = id.success ? store.coaster(id.data) : undefined;
		if (!image) { return reply.code(404).send(); }
		return reply.header("x-content-type-options", "nosniff").header("cache-control", "no-store").type("image/webp").send(image);
	});
}
