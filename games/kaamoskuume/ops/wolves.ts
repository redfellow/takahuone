// Draws the wolves of the attack: `npx tsx games/kaamoskuume/ops/wolves.ts`.
// The pack is seen against the night, so each wolf is a moonlit silhouette on a jointed skeleton.
import { fileURLToPath } from "node:url";
import sharp from "sharp";

type Point = readonly [number, number];
interface Pose { /** How far the back is bent: up when the legs gather, down when they stretch. */ arch: number; /** How high the body is, and how much the chest dips. */ lift: number; pitch: number; tail: number; head: number; jaw: number; /** How far the neck is lowered. */ drop?: number; front: readonly [Point, Point]; hind: readonly [Point, Point] }

const FRAME = { width: 480, height: 300 } as const;
const LEAP = { width: 480, height: 360 } as const;
/** One gallop: gathered, landing on the hind legs, pushing off, stretched, landing on the front legs and rolling over them. */
const GALLOP: readonly Pose[] = [
	{ arch: 16, lift: 4, pitch: 0, tail: 4, head: 0, jaw: 5, front: [[222, 238], [246, 226]], hind: [[232, 244], [262, 236]] },
	{ arch: 12, lift: -2, pitch: 4, tail: 12, head: -4, jaw: 5, front: [[148, 226], [182, 238]], hind: [[262, 268], [292, 268]] },
	{ arch: 2, lift: -4, pitch: 7, tail: 18, head: -6, jaw: 6, front: [[84, 210], [112, 228]], hind: [[352, 268], [378, 264]] },
	{ arch: -6, lift: 0, pitch: 2, tail: 8, head: -2, jaw: 7, front: [[62, 226], [86, 242]], hind: [[432, 232], [446, 216]] },
	{ arch: -2, lift: 4, pitch: -5, tail: -4, head: 3, jaw: 6, front: [[104, 268], [80, 256]], hind: [[408, 214], [426, 200]] },
	{ arch: 8, lift: 6, pitch: -6, tail: -8, head: 5, jaw: 5, front: [[206, 268], [172, 268]], hind: [[322, 222], [350, 212]] }
];
/** The attack, pose by pose: gathered low over the hind legs, launched, reaching with the jaws open, and standing over the prey with the head low. */
const POUNCE: readonly Pose[] = [
	{ arch: 12, lift: 30, pitch: -4, tail: -2, head: 4, jaw: 3, drop: 8, front: [[150, 262], [178, 268]], hind: [[286, 268], [312, 268]] },
	{ arch: -6, lift: -10, pitch: 15, tail: -10, head: -8, jaw: 12, front: [[92, 158], [122, 176]], hind: [[426, 262], [442, 250]] },
	{ arch: 6, lift: -6, pitch: -4, tail: 6, head: -8, jaw: 25, front: [[62, 206], [92, 226]], hind: [[404, 204], [424, 188]] },
	{ arch: 4, lift: 10, pitch: -5, tail: -34, head: -14, jaw: 4, drop: 38, front: [[140, 268], [176, 266]], hind: [[338, 268], [366, 264]] }
];
/** A stalking walk: the head is lower than the back, and one paw at a time leaves the snow. */
const WALK: readonly Pose[] = Array.from({ length: 12 }, function (_, frame): Pose {
	function paw(middle: number, late: number): Point {
		const part = (frame / 12 + late) % 1;
		const [down, up] = [0.68, 0.32];
		return part < down ? [middle - 34 + 68 * part / down, 268] : [middle + 34 - 68 * (part - down) / up, 268 - 17 * Math.sin(Math.PI * (part - down) / up)];
	}
	const sway = Math.sin(frame / 6 * 2 * Math.PI);
	return { arch: 2, lift: 14 + sway * 1.5, pitch: -3, tail: -36, head: -9 + sway, jaw: 1, drop: 32, front: [paw(160, 0.25), paw(172, 0.75)], hind: [paw(340, 0), paw(350, 0.5)] };
});

/** The pose halfway between two others. */
function between(a: Pose, b: Pose): Pose {
	const middle = (one: number, other: number): number => (one + other) / 2;
	const paws = (one: Pose["front"], other: Pose["front"]): Pose["front"] => [[middle(one[0][0], other[0][0]), middle(one[0][1], other[0][1])], [middle(one[1][0], other[1][0]), middle(one[1][1], other[1][1])]];
	return { arch: middle(a.arch, b.arch), lift: middle(a.lift, b.lift), pitch: middle(a.pitch, b.pitch), tail: middle(a.tail, b.tail), head: middle(a.head, b.head), jaw: middle(a.jaw, b.jaw), front: paws(a.front, b.front), hind: paws(a.hind, b.hind) };
}
function turn([x, y]: Point, [cx, cy]: Point, degrees: number): Point {
	const [sin, cos] = [Math.sin(degrees * Math.PI / 180), Math.cos(degrees * Math.PI / 180)];
	return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
}
/** The joint between two bones that start at `from` and end at `to`, bent to the side that `bend` tells. */
function joint(from: Point, to: Point, upper: number, lower: number, bend: 1 | -1): { middle: Point; end: Point } {
	const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
	const far = Math.hypot(dx, dy);
	const reach = Math.min(far, (upper + lower) * 0.985);
	const [ux, uy] = [dx / far, dy / far];
	const along = (reach ** 2 + upper ** 2 - lower ** 2) / (2 * reach);
	const off = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * bend;
	return { middle: [from[0] + ux * along - uy * off, from[1] + uy * along + ux * off], end: [from[0] + ux * reach, from[1] + uy * reach] };
}
/** A smooth closed outline through the points. */
function outline(points: readonly Point[]): string {
	const of = (index: number): Point => points[(index + points.length) % points.length]!;
	return points.map(function (point, index) {
		const [before, next, after] = [of(index - 1), of(index + 1), of(index + 2)];
		const [a, b]: Point[] = [[point[0] + (next[0] - before[0]) / 6, point[1] + (next[1] - before[1]) / 6], [next[0] - (after[0] - point[0]) / 6, next[1] - (after[1] - point[1]) / 6]];
		return `${index ? "" : `M${point.join(" ")}`}C${a!.join(" ")} ${b!.join(" ")} ${next.join(" ")}`;
	}).join("") + "Z";
}
/** A limb that tapers from joint to joint. */
function limb(points: readonly Point[], widths: readonly number[]): string {
	return points.slice(1).map(function (to, index) {
		const from = points[index]!;
		const [a, b] = [widths[index]! / 2, widths[index + 1]! / 2];
		const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
		const [nx, ny] = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
		return `<path d="M${from[0] + nx * a} ${from[1] + ny * a}L${to[0] + nx * b} ${to[1] + ny * b}L${to[0] - nx * b} ${to[1] - ny * b}L${from[0] - nx * a} ${from[1] - ny * a}Z"/><circle cx="${from[0]}" cy="${from[1]}" r="${a}"/><circle cx="${to[0]}" cy="${to[1]}" r="${b}"/>`;
	}).join("");
}

function wolf(pose: Pose, left: number, top: number): string {
	const middle: Point = [245, 150];
	function body([x, y]: Point): Point {
		const bend = pose.arch * (1 - ((x - 245) / 115) ** 2);
		return turn([x, y + pose.lift - bend], middle, pose.pitch);
	}
	const [shoulder, hip] = [body([178, 172]), body([324, 160])];
	const neck = body([160, 132 + (pose.drop ?? 0)]);
	function head([x, y]: Point): Point { return turn([neck[0] + x, neck[1] + y], neck, pose.head); }
	function jaw([x, y]: Point): Point { return head(turn([x, y], [-52, 8], -pose.jaw)); }
	const root = body([356, 138]);
	function tail([x, y]: Point): Point { return turn([root[0] + x, root[1] + y], root, -pose.tail); }

	function frontLeg(paw: Point): string {
		const { middle: elbow, end } = joint(shoulder, paw, 52, 62, 1);
		return limb([shoulder, elbow, end, [end[0] - 13, end[1] + 1]], [40, 21, 12, 10]);
	}
	function hindLeg(paw: Point): string {
		const back = Math.max(-1, Math.min(1, (paw[0] - hip[0]) / 110));
		const hock: Point = [paw[0] + 20 + back * 4, paw[1] - 36 + Math.max(0, back) * 16];
		const { middle: knee, end } = joint(hip, hock, 56, 50, 1);
		return limb([hip, knee, end, paw, [paw[0] - 13, paw[1] + 1]], [54, 31, 15, 12, 10]);
	}
	const trunk = outline(([[146, 122], [178, 104], [214, 108], [262, 112], [312, 110], [350, 124], [364, 150], [346, 180], [304, 182], [262, 192], [214, 208], [176, 208], [146, 186], [134, 152]] as Point[]).map(body));
	const ruff = outline(([[-18, -30], [6, -40], [46, -30], [72, 6], [48, 52], [6, 66], [-18, 44], [-34, 26], [-20, 12], [-26, -8]] as Point[]).map(head));
	const cheek = outline(([[-30, 2], [-10, -14], [8, 6], [2, 34], [-20, 44], [-26, 26], [-42, 20]] as Point[]).map(head));
	const skull = outline(([[-118, -2], [-96, -11], [-74, -17], [-58, -31], [-36, -38], [-8, -32], [4, -8], [-6, 18], [-36, 22], [-62, 13], [-94, 10], [-116, 7]] as Point[]).map(head));
	const chin = outline(([[-108, 12], [-84, 14], [-56, 12], [-34, 20], [-50, 30], [-78, 25], [-104, 19]] as Point[]).map(jaw));
	const mouth = outline(([[-106, 8], [-76, 10], [-46, 12], [-44, 18], ...([[-76, 16], [-104, 14]] as Point[]).map(point => turn(point, [-52, 8], -pose.jaw))] as Point[]).map(head));
	const ear = (shift: number): string => `M${head([-44 + shift, -30]).join(" ")}Q${head([-36 + shift, -56]).join(" ")} ${head([-20 + shift, -76]).join(" ")}Q${head([-4 + shift, -54]).join(" ")} ${head([-2 + shift, -24]).join(" ")}Z`;
	const brush = outline(([[-14, -12], [26, -18], [66, -20], [104, -8], [126, 12], [92, 22], [48, 22], [6, 16]] as Point[]).map(tail));
	const [eye, nose] = [head([-60, -14]), head([-115, -1])];
	const fang = (x: number): string => `M${head([x, 7]).join(" ")}L${head([x + 3, 17]).join(" ")}L${head([x + 7, 8]).join(" ")}Z`;
	return `<g transform="translate(${left} ${top})">
		<g filter="url(#fur)" fill="url(#far)">${frontLeg(pose.front[1])}${hindLeg(pose.hind[1])}</g>
		<g filter="url(#fur)"><path d="${ear(14)}" fill="#0c101d"/><path d="${brush}" fill="url(#coat)"/><path d="${trunk}" fill="url(#coat)"/></g>
		<g filter="url(#fur)" fill="url(#near)">${frontLeg(pose.front[0])}${hindLeg(pose.hind[0])}</g>
		<path d="${mouth}" fill="#1a0c12"/><path d="${pose.jaw > 10 ? fang(-100) + fang(-88) + fang(-72) : ""}" fill="#c9cfdd" opacity="0.8"/>
		<g filter="url(#short)"><path d="${chin}" fill="#1a2136"/><path d="${ear(0)}" fill="#1c2439"/><path d="${skull}" fill="url(#face)"/></g>
		<g filter="url(#fur)"><path d="${ruff}" fill="url(#coat)"/><path d="${cheek}" fill="#1d2540" opacity="0.6"/></g>
		<circle cx="${nose[0]}" cy="${nose[1]}" r="5.5" fill="#0b101e"/>
		<circle cx="${eye[0]}" cy="${eye[1]}" r="7" fill="#ffb02e" opacity="0.25"/><ellipse cx="${eye[0]}" cy="${eye[1]}" rx="4" ry="2.4" fill="#ffd163"/>
	</g>`;
}
const PAINT = `<defs>
	<linearGradient id="coat" gradientUnits="userSpaceOnUse" x1="0" y1="85" x2="0" y2="215"><stop offset="0" stop-color="#4b5a80"/><stop offset="0.14" stop-color="#36425f"/><stop offset="0.36" stop-color="#1e263c"/><stop offset="1" stop-color="#121829"/></linearGradient>
	<linearGradient id="face" gradientUnits="userSpaceOnUse" x1="0" y1="85" x2="0" y2="170"><stop offset="0" stop-color="#4b5a80"/><stop offset="0.25" stop-color="#2b3550"/><stop offset="0.55" stop-color="#151b2d"/><stop offset="1" stop-color="#0d1220"/></linearGradient>
	<linearGradient id="near" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="270"><stop offset="0" stop-color="#19203a"/><stop offset="1" stop-color="#28324f"/></linearGradient>
	<linearGradient id="far" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="270"><stop offset="0" stop-color="#080b16"/><stop offset="1" stop-color="#0e1426"/></linearGradient>
	<filter id="fur" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.07 0.13" numOctaves="3" seed="4" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="13" xChannelSelector="R" yChannelSelector="G" result="rough"/><feTurbulence type="fractalNoise" baseFrequency="0.03 0.32" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 0.24  0 0 0 0 0.3  0 0 0 0 0.46  0.5 0 0 0 -0.2"/><feComposite in2="rough" operator="in" result="strands"/><feMerge><feMergeNode in="rough"/><feMergeNode in="strands"/></feMerge></filter>
	<filter id="short" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.09 0.2" numOctaves="2" seed="4" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter>
</defs>`;

const art = new URL("../public/art/", import.meta.url);
/** Saves the poses side by side. Each one is drawn by itself, so that the fur stays the same and nothing spills into the next one. */
async function strip(poses: readonly Pose[], name: string, { width, height }: { width: number; height: number }): Promise<void> {
	const frames = await Promise.all(poses.map(pose => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${PAINT}${wolf(pose, 0, height - FRAME.height)}</svg>`)).png().toBuffer()));
	await sharp({ create: { width: width * frames.length, height, channels: 4, background: "#0000" } }).composite(frames.map((input, index) => ({ input, left: index * width, top: 0 }))).webp({ quality: 86, alphaQuality: 90 }).toFile(fileURLToPath(new URL(name, art)));
}
await strip(GALLOP.flatMap((pose, index) => [pose, between(pose, GALLOP[(index + 1) % GALLOP.length]!)]), "wolf-run.webp", FRAME);
await strip(WALK, "wolf-walk.webp", FRAME);
await strip(POUNCE, "wolf-pounce.webp", LEAP);
