/** Real 3D dice for the bar top: rounded, lit cubes with inset pips, drawn with WebGL2 on one shared canvas. */

/** The bar top's perspective in px, as in the CSS tray: a die lifted by `lift` px looks P / (P - lift) times bigger. */
export const PERSPECTIVE = 900;
/** How round the edges are, as a share of half the die. */
const ROUNDING = 0.2;

/** The pose of one die at a moment: where it is on the bar top, how high, how it is turned and how dark its shadow is. */
export interface DiePose { x: number; y: number; lift: number; rotateX: number; rotateY: number; rotateZ: number }

const VERTEX = `#version 300 es
in vec3 position;
in vec3 normal;
in vec2 uv;
in float face;
uniform mat4 projection;
uniform mat4 model;
uniform mat3 turn;
out vec3 vNormal;
out vec2 vUv;
out float vFace;
out vec3 vView;
void main() {
	vec4 seen = model * vec4(position, 1.0);
	vNormal = turn * normal;
	vUv = uv;
	vFace = face;
	vView = -seen.xyz;
	gl_Position = projection * seen;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUv;
in float vFace;
in vec3 vView;
out vec4 color;
const vec3 BODY = vec3(1.0, 0.94, 0.82);
const vec3 PIP = vec3(0.23, 0.13, 0.1);
const vec3 KEY = normalize(vec3(-0.45, 0.6, 0.85));
const float RADIUS = 0.088;
float nearest(vec2 at, float value, out vec2 centre) {
	float best = 9.0;
	vec2 spots[7] = vec2[7](vec2(0.5), vec2(0.26), vec2(0.74), vec2(0.26, 0.74), vec2(0.74, 0.26), vec2(0.26, 0.5), vec2(0.74, 0.5));
	bool on[7] = bool[7](
		value == 1.0 || value == 3.0 || value == 5.0,
		value >= 2.0, value >= 2.0,
		value >= 4.0, value >= 4.0,
		value == 6.0, value == 6.0);
	for (int index = 0; index < 7; index++) {
		float distance = length(at - spots[index]);
		if (on[index] && distance < best) { best = distance; centre = spots[index]; }
	}
	return best;
}
void main() {
	vec3 n = normalize(vNormal);
	vec3 view = normalize(vView);
	vec2 centre = vec2(0.5);
	float distance = nearest(vUv, floor(vFace + 0.5), centre);
	float edge = fwidth(distance) * 0.8;
	float pip = 1.0 - smoothstep(RADIUS - edge, RADIUS + edge, distance);
	// The pip is a shallow bowl: its far wall catches the light, its near wall is in shade.
	vec2 inside = (vUv - centre) / RADIUS;
	float bowl = pip * clamp(0.55 + 0.45 * dot(inside, normalize(KEY.xy)), 0.0, 1.0);
	float rim = smoothstep(RADIUS + edge * 3.0, RADIUS, distance) * (1.0 - pip);
	vec3 base = mix(BODY, PIP, pip) * (1.0 - 0.18 * rim);
	base = mix(base, PIP * 1.9, bowl * 0.35);
	float diffuse = max(dot(n, KEY), 0.0);
	float wrap = max(dot(n, normalize(vec3(0.4, -0.2, 0.9))), 0.0);
	vec3 halfway = normalize(KEY + view);
	float shine = pow(max(dot(n, halfway), 0.0), 48.0) * (1.0 - pip) * 0.38;
	vec3 lit = base * (0.36 + 0.62 * diffuse + 0.12 * wrap) * vec3(1.0, 0.97, 0.92) + shine;
	color = vec4(lit, 1.0);
}`;

const SHADOW_VERTEX = `#version 300 es
in vec2 corner;
uniform mat4 projection;
uniform vec4 spot;
out vec2 vCorner;
void main() {
	vCorner = corner;
	gl_Position = projection * vec4(spot.xy + corner * spot.z, -${PERSPECTIVE}.0 + 0.5, 1.0);
}`;

const SHADOW_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vCorner;
uniform float strength;
out vec4 color;
void main() {
	float fall = 1.0 - smoothstep(0.15, 1.0, length(vCorner));
	float alpha = strength * fall * fall;
	color = vec4(vec3(0.03, 0.012, 0.008) * alpha, alpha);
}`;

interface Mesh { positions: Float32Array; normals: Float32Array; uvs: Float32Array; faces: Float32Array; indices: Uint16Array }

/** Grid steps across a face: dense over the rounded edges, sparse over the flat middle. */
function gridSteps(): number[] {
	const inner = 1 - ROUNDING;
	const steps: number[] = [];
	for (let step = 0; step < 6; step++) { steps.push(-1 + (ROUNDING * step) / 6); }
	for (let step = 0; step < 4; step++) { steps.push(-inner + (2 * inner * step) / 4); }
	for (let step = 0; step <= 6; step++) { steps.push(inner + (ROUNDING * step) / 6); }
	return steps;
}

/** Each face: its value, its outward normal and the directions of its texture's u and v (u × v = normal). */
const FACES: readonly (readonly [number, readonly number[], readonly number[], readonly number[]])[] = [
	[1, [0, 0, 1], [1, 0, 0], [0, 1, 0]],
	[6, [0, 0, -1], [-1, 0, 0], [0, 1, 0]],
	[2, [1, 0, 0], [0, 0, -1], [0, 1, 0]],
	[5, [-1, 0, 0], [0, 0, 1], [0, 1, 0]],
	// The CSS face angles were written for a y axis that points down; here y points up, so 3 and 4 trade places.
	[4, [0, 1, 0], [1, 0, 0], [0, 0, -1]],
	[3, [0, -1, 0], [1, 0, 0], [0, 0, 1]]
];

/** A cube of half-size 1 whose edges and corners are rounded by pushing each grid point out from an inner box. */
function roundedCube(): Mesh {
	const steps = gridSteps();
	const side = steps.length;
	const inner = 1 - ROUNDING;
	const positions: number[] = [];
	const normals: number[] = [];
	const uvs: number[] = [];
	const faces: number[] = [];
	const indices: number[] = [];
	for (const [value, normal, u, v] of FACES) {
		const first = positions.length / 3;
		for (const b of steps) {
			for (const a of steps) {
				const point = [0, 1, 2].map(axis => normal[axis]! + u[axis]! * a + v[axis]! * b);
				const core = point.map(coordinate => Math.max(-inner, Math.min(inner, coordinate)));
				const out = point.map((coordinate, axis) => coordinate - core[axis]!);
				const length = Math.hypot(out[0]!, out[1]!, out[2]!) || 1;
				for (let axis = 0; axis < 3; axis++) {
					normals.push(out[axis]! / length);
					positions.push(core[axis]! + (out[axis]! / length) * ROUNDING);
				}
				uvs.push((a + 1) / 2, (b + 1) / 2);
				faces.push(value);
			}
		}
		for (let row = 0; row < side - 1; row++) {
			for (let column = 0; column < side - 1; column++) {
				const corner = first + row * side + column;
				indices.push(corner, corner + 1, corner + side + 1, corner, corner + side + 1, corner + side);
			}
		}
	}
	return { positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(uvs), faces: new Float32Array(faces), indices: new Uint16Array(indices) };
}

type Matrix = Float32Array;

function multiply(left: Matrix, right: Matrix): Matrix {
	const out = new Float32Array(16);
	for (let column = 0; column < 4; column++) {
		for (let row = 0; row < 4; row++) {
			let sum = 0;
			for (let index = 0; index < 4; index++) { sum += left[index * 4 + row]! * right[column * 4 + index]!; }
			out[column * 4 + row] = sum;
		}
	}
	return out;
}

function perspective(fieldOfView: number, aspect: number, near: number, far: number): Matrix {
	const focal = 1 / Math.tan(fieldOfView / 2);
	return new Float32Array([focal / aspect, 0, 0, 0, 0, focal, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}

function translation(x: number, y: number, z: number): Matrix { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
function scaling(factor: number): Matrix { return new Float32Array([factor, 0, 0, 0, 0, factor, 0, 0, 0, 0, factor, 0, 0, 0, 0, 1]); }

function rotation(axis: "x" | "y" | "z", degrees: number): Matrix {
	const radians = (degrees * Math.PI) / 180;
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	if (axis === "x") { return new Float32Array([1, 0, 0, 0, 0, cos, sin, 0, 0, -sin, cos, 0, 0, 0, 0, 1]); }
	if (axis === "y") { return new Float32Array([cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, 0, 0, 0, 1]); }
	return new Float32Array([cos, sin, 0, 0, -sin, cos, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
	const program = gl.createProgram();
	for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { throw new DiceStageError(gl.getProgramInfoLog(program) ?? "link failed"); }
	return program;
}

class DiceStageError extends Error {}

/** One canvas, context and set of shaders shared by every throw, so no throw waits for them. */
export class DiceStage {
	readonly canvas = document.createElement("canvas");
	private readonly gl: WebGL2RenderingContext;
	private readonly dice: WebGLProgram;
	private readonly shadow: WebGLProgram;
	private readonly cube: WebGLVertexArrayObject;
	private readonly quad: WebGLVertexArrayObject;
	private readonly count: number;

	constructor() {
		const gl = this.canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
		if (!gl) { throw new DiceStageError("WebGL2 is not available"); }
		this.gl = gl;
		this.canvas.className = "tray__canvas";
		this.dice = compile(gl, VERTEX, FRAGMENT);
		this.shadow = compile(gl, SHADOW_VERTEX, SHADOW_FRAGMENT);
		const mesh = roundedCube();
		this.count = mesh.indices.length;
		this.cube = gl.createVertexArray();
		gl.bindVertexArray(this.cube);
		for (const [name, data, size] of [["position", mesh.positions, 3], ["normal", mesh.normals, 3], ["uv", mesh.uvs, 2], ["face", mesh.faces, 1]] as const) {
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
			gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
			const location = gl.getAttribLocation(this.dice, name);
			gl.enableVertexAttribArray(location);
			gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
		}
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
		this.quad = gl.createVertexArray();
		gl.bindVertexArray(this.quad);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
		const corner = gl.getAttribLocation(this.shadow, "corner");
		gl.enableVertexAttribArray(corner);
		gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
		gl.bindVertexArray(null);
		// Draw once off screen so the driver finishes compiling before the first real throw.
		this.draw(100, 100, 40, [{ x: 50, y: 50, lift: 0, rotateX: 0, rotateY: 0, rotateZ: 0, value: 1 }]);
	}

	/** Sizes the canvas to `width` × `height` CSS px of the tray. */
	resize(width: number, height: number): void {
		const ratio = Math.min(2, devicePixelRatio || 1);
		const pixelWidth = Math.max(1, Math.round(width * ratio));
		const pixelHeight = Math.max(1, Math.round(height * ratio));
		if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
			this.canvas.width = pixelWidth;
			this.canvas.height = pixelHeight;
		}
	}

	/** Draws the dice in `poses` (tray px, y down) on a tray of `width` × `height` px with dice `size` px wide. */
	draw(width: number, height: number, size: number, poses: readonly (DiePose & { value: number })[]): void {
		const gl = this.gl;
		gl.viewport(0, 0, this.canvas.width, this.canvas.height);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		const projection = perspective(2 * Math.atan(height / 2 / PERSPECTIVE), width / height, 10, PERSPECTIVE * 3);
		const half = size / 2;
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		gl.disable(gl.DEPTH_TEST);
		gl.useProgram(this.shadow);
		gl.bindVertexArray(this.quad);
		gl.uniformMatrix4fv(gl.getUniformLocation(this.shadow, "projection"), false, projection);
		for (const pose of poses) {
			const x = pose.x - width / 2;
			const y = height / 2 - pose.y;
			const spread = 1 + pose.lift / 260;
			// The bar light sits above and to the left, so the shadow falls down and right as the die rises.
			gl.uniform4f(gl.getUniformLocation(this.shadow, "spot"), x + half * 0.25 + pose.lift * 0.35, y - half * 0.3 - pose.lift * 0.45, half * 1.45 * spread, 0);
			gl.uniform1f(gl.getUniformLocation(this.shadow, "strength"), 0.62 / (spread * spread));
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		}
		gl.disable(gl.BLEND);
		gl.enable(gl.DEPTH_TEST);
		gl.enable(gl.CULL_FACE);
		gl.useProgram(this.dice);
		gl.bindVertexArray(this.cube);
		gl.uniformMatrix4fv(gl.getUniformLocation(this.dice, "projection"), false, projection);
		for (const pose of poses) {
			const turn = multiply(multiply(rotation("z", pose.rotateZ), rotation("x", pose.rotateX)), rotation("y", pose.rotateY));
			const place = translation(pose.x - width / 2, height / 2 - pose.y, half + pose.lift - PERSPECTIVE);
			gl.uniformMatrix4fv(gl.getUniformLocation(this.dice, "model"), false, multiply(multiply(place, turn), scaling(half)));
			gl.uniformMatrix3fv(gl.getUniformLocation(this.dice, "turn"), false, [turn[0]!, turn[1]!, turn[2]!, turn[4]!, turn[5]!, turn[6]!, turn[8]!, turn[9]!, turn[10]!]);
			gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
		}
		gl.bindVertexArray(null);
	}
}

/** The value on the face that a die in `pose` turns towards the viewer. */
export function faceTowardViewer(pose: Pick<DiePose, "rotateX" | "rotateY" | "rotateZ">): number {
	const turn = multiply(multiply(rotation("z", pose.rotateZ), rotation("x", pose.rotateX)), rotation("y", pose.rotateY));
	let best = { value: 0, z: -Infinity };
	for (const [value, normal] of FACES) {
		const z = turn[2]! * normal[0]! + turn[6]! * normal[1]! + turn[10]! * normal[2]!;
		if (z > best.z) { best = { value, z }; }
	}
	return best.value;
}

let stage: DiceStage | null | undefined;

/** The shared dice stage, made on first use; null where WebGL2 is not available, so the CSS dice take over. */
export function diceStage(): DiceStage | null {
	if (stage === undefined) {
		try { stage = new DiceStage(); }
		catch (error) {
			console.warn("3D dice unavailable, using CSS dice", error);
			stage = null;
		}
	}
	return stage;
}
