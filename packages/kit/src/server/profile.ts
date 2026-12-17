import sharp from "sharp";
import { z } from "zod";
import type { FastifyInstance } from "fastify";
import { COASTER_UPLOAD, nameSchema } from "../protocol";
import type { AccountStore } from "./account-store";
import type { accountRoutes } from "./accounts";
import type { GameServer } from "./contract";

const { minSide, maxSide, byteLimit } = COASTER_UPLOAD;
const MAX_PIXELS = maxSide * maxSide;
const preferences = z.object({
	name: z.union([z.literal(""), nameSchema]),
	looks: z.record(z.string().max(40), z.string().max(100))
});
const upload = z.object({ image: z.base64().max(Math.ceil((byteLimit - 1) / 3) * 4) });

function isRaster(input: Buffer): boolean {
	return input.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
		|| input.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
		|| (input.toString("ascii", 0, 4) === "RIFF" && input.toString("ascii", 8, 12) === "WEBP");
}

export function profileRoutes(app: FastifyInstance, store: AccountStore, access: ReturnType<typeof accountRoutes>, games: readonly Pick<GameServer, "id" | "profileLooks">[]): void {
	const available = new Map(games.map(game => [game.id, game.profileLooks]));
	app.put("/api/account/profile", function (request, reply) {
		if (!access.restrict(request, reply)) { return; }
		const account = access.session(request.headers.cookie);
		if (!account) { return reply.code(401).send(); }
		const body = preferences.safeParse(request.body);
		if (!body.success || Object.entries(body.data.looks).some(([game, look]) => !available.has(game) || (look !== "custom" && !available.get(game)?.includes(look)))) {
			return reply.code(400).send({ error: "Tarkista pelaajanimi ja pelien ulkoasuvalinnat." });
		}
		return { profile: store.updateProfile(account, body.data.name, body.data.looks) };
	});
	app.put("/api/account/coaster", { bodyLimit: Math.ceil((byteLimit - 1) / 3) * 4 + 128 }, async function (request, reply) {
		if (!access.restrict(request, reply)) { return; }
		const account = access.session(request.headers.cookie);
		if (!account) { return reply.code(401).send(); }
		const body = upload.safeParse(request.body);
		const invalid = { error: "Valitse alle 512 kt:n JPEG-, PNG- tai WebP-kuva. Kummankin sivun on oltava 257–4096 pikseliä." };
		if (!body.success) { return reply.code(400).send(invalid); }
		const input = Buffer.from(body.data.image, "base64");
		if (input.length >= byteLimit || !isRaster(input)) { return reply.code(400).send(invalid); }
		let image: Buffer;
		try {
			const source = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "warning" });
			const meta = await source.metadata();
			if ((meta.pages ?? 1) > 1 || !meta.width || !meta.height || meta.width < minSide || meta.height < minSide || meta.width > maxSide || meta.height > maxSide) { return reply.code(400).send(invalid); }
			image = await source.autoOrient().resize(256, 256, { fit: "cover" }).webp({ quality: 85 }).toBuffer();
		}
		catch { return reply.code(400).send(invalid); }
		if (access.session(request.headers.cookie) !== account) { return reply.code(401).send(); }
		return { profile: store.setCoaster(account, image) };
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
