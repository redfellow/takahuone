// Draws the wolves and the snow burst of the attack: `npx tsx games/kaamoskuume/ops/wolves.ts`.
// The pack is seen against the night, so each wolf is a moonlit silhouette on a jointed skeleton.
import { fileURLToPath } from "node:url";
import sharp from "sharp";

type Point = readonly [number, number];
interface Pose { /** How far the back is bent: up when the legs gather, down when they stretch. */ arch: number; /** How high the body is, and how much the chest dips. */ lift: number; pitch: number; tail: number; head: number; jaw: number; front: readonly [Point, Point]; hind: readonly [Point, Point] }

const FRAME = { width: 480, height: 300 } as const;
const LEAP = { width: 480, height: 360 } as const;
/** One gallop: gathered, landing on the hind legs, pushing off, stretched, landing on the front legs and rolling over them. */
const GALLOP: readonly Pose[] = [
	{ arch: 16, lift: 4, pitch: 0, tail: 4, head: 0, jaw: 5, front: [[222, 238], [246, 226]], hind: [[232, 244], [262, 236]] },
	{ arch: 12, lift: -2, pitch: -4, tail: 12, head: -4, jaw: 5, front: [[148, 226], [182, 238]], hind: [[262, 268], [292, 268]] },
	{ arch: 2, lift: -4, pitch: -7, tail: 18, head: -6, jaw: 6, front: [[84, 210], [112, 228]], hind: [[352, 268], [378, 264]] },
	{ arch: -6, lift: 0, pitch: -2, tail: 8, head: -2, jaw: 7, front: [[62, 226], [86, 242]], hind: [[432, 232], [446, 216]] },
	{ arch: -2, lift: 4, pitch: 5, tail: -4, head: 3, jaw: 6, front: [[104, 268], [80, 256]], hind: [[408, 214], [426, 200]] },
	{ arch: 8, lift: 6, pitch: 6, tail: -8, head: 5, jaw: 5, front: [[206, 268], [172, 268]], hind: [[322, 222], [350, 212]] }
];
const POUNCE: Pose = { arch: -4, lift: -6, pitch: -15, tail: 14, head: 4, jaw: 22, front: [[58, 176], [78, 206]], hind: [[398, 300], [424, 286]] };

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
	const neck = body([160, 132]);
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
		<g filter="url(#fur)"><path d="${ear(14)}" fill="#1d2740"/><path d="${brush}" fill="url(#coat)"/><path d="${trunk}" fill="url(#coat)"/></g>
		<g filter="url(#fur)" fill="url(#near)">${frontLeg(pose.front[0])}${hindLeg(pose.hind[0])}</g>
		<path d="${mouth}" fill="#5c1d22"/><path d="${fang(-100)}${fang(-88)}${fang(-72)}" fill="#f4efe0"/>
		<g filter="url(#short)"><path d="${chin}" fill="#a3afc9"/><path d="${ear(0)}" fill="#4a5776"/><path d="${skull}" fill="url(#face)"/></g>
		<g filter="url(#fur)"><path d="${ruff}" fill="url(#coat)"/><path d="${cheek}" fill="#8d9bb9" opacity="0.75"/></g>
		<circle cx="${nose[0]}" cy="${nose[1]}" r="5.5" fill="#0b101e"/>
		<circle cx="${eye[0]}" cy="${eye[1]}" r="9" fill="#ffb02e" opacity="0.35"/><ellipse cx="${eye[0]}" cy="${eye[1]}" rx="4.6" ry="3.4" fill="#ffd163"/>
	</g>`;
}
const PAINT = `<defs>
	<linearGradient id="coat" gradientUnits="userSpaceOnUse" x1="0" y1="85" x2="0" y2="215"><stop offset="0" stop-color="#b9c8e4"/><stop offset="0.14" stop-color="#7483a6"/><stop offset="0.42" stop-color="#434f70"/><stop offset="0.75" stop-color="#353f5c"/><stop offset="1" stop-color="#6d7a99"/></linearGradient>
	<linearGradient id="face" gradientUnits="userSpaceOnUse" x1="0" y1="85" x2="0" y2="170"><stop offset="0" stop-color="#aab9d6"/><stop offset="0.3" stop-color="#5d6b8e"/><stop offset="0.62" stop-color="#4d5a7c"/><stop offset="0.8" stop-color="#aab6cf"/><stop offset="1" stop-color="#c3cde0"/></linearGradient>
	<linearGradient id="near" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="270"><stop offset="0" stop-color="#3d4867"/><stop offset="0.5" stop-color="#55627f"/><stop offset="1" stop-color="#8a97b2"/></linearGradient>
	<linearGradient id="far" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="270"><stop offset="0" stop-color="#1a2138"/><stop offset="1" stop-color="#333e5c"/></linearGradient>
	<filter id="fur" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.07 0.13" numOctaves="3" seed="4" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="13" xChannelSelector="R" yChannelSelector="G" result="rough"/><feTurbulence type="fractalNoise" baseFrequency="0.05 0.2" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 0.72  0 0 0 0 0.79  0 0 0 0 0.93  0.75 0 0 0 -0.3"/><feComposite in2="rough" operator="in" result="strands"/><feMerge><feMergeNode in="rough"/><feMergeNode in="strands"/></feMerge></filter>
	<filter id="short" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.09 0.2" numOctaves="2" seed="4" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter>
</defs>`;

/** The same numbers on every run, so that the picture does not change by itself. */
function random(index: number, salt: number): number { const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453; return value - Math.floor(value); }
function burst(): string {
	const puffs = Array.from({ length: 70 }, function (_, index) {
		const [angle, far] = [random(index, 1) * Math.PI * 2, Math.sqrt(random(index, 2))];
		const radius = 62 - far * 34 + random(index, 3) * 14;
		return { x: 240 + Math.cos(angle) * far * 138, y: 250 + Math.sin(angle) * far * 118, radius, light: random(index, 4) };
	}).sort((a, b) => b.y - a.y);
	const flakes = Array.from({ length: 90 }, function (_, index) {
		const [angle, far] = [random(index, 5) * Math.PI * 2, 130 + random(index, 6) * 92];
		return `<circle cx="${240 + Math.cos(angle) * far}" cy="${240 + Math.sin(angle) * far * 0.92}" r="${1.5 + random(index, 7) * 5}" fill="#f4f8ff" opacity="${(0.95 - (far - 130) / 130).toFixed(2)}"/>`;
	});
	return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><defs>
		<radialGradient id="puff" cx="0.42" cy="0.3" r="0.72"><stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#dbe6f7"/><stop offset="1" stop-color="#8fa3c8"/></radialGradient>
		<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="4" seed="7" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="46" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.6"/></filter></defs>
		<g filter="url(#soft)">${puffs.map(({ x, y, radius, light }) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="url(#puff)" opacity="${(0.82 + light * 0.18).toFixed(2)}"/>`).join("")}</g>${flakes.join("")}</svg>`;
}

const art = new URL("../public/art/", import.meta.url);
async function save(svg: string, name: string): Promise<void> { await sharp(Buffer.from(svg)).webp({ quality: 86, alphaQuality: 90 }).toFile(fileURLToPath(new URL(name, art))); }
// Each frame is an image of its own, so that the fur stays the same and nothing spills into the next one.
const frames = await Promise.all(GALLOP.map(pose => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME.width}" height="${FRAME.height}">${PAINT}${wolf(pose, 0, 0)}</svg>`)).png().toBuffer()));
await sharp({ create: { width: FRAME.width * frames.length, height: FRAME.height, channels: 4, background: "#0000" } }).composite(frames.map((input, index) => ({ input, left: index * FRAME.width, top: 0 }))).webp({ quality: 86, alphaQuality: 90 }).toFile(fileURLToPath(new URL("wolf-run.webp", art)));
await save(`<svg xmlns="http://www.w3.org/2000/svg" width="${LEAP.width}" height="${LEAP.height}">${PAINT}${wolf(POUNCE, 0, 20)}</svg>`, "wolf-leap.webp");
await save(burst(), "snow-burst.webp");
