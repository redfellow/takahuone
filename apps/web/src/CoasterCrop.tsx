import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { COASTER_UPLOAD, type CoasterCropChoice } from "@takahuone/kit/protocol";
import { FI } from "./strings.fi";

const COPY = FI.profile;
/** How far in a picture can be zoomed, as a multiple of the smallest zoom that still fills the coaster. */
export const MAX_ZOOM = 4;
/** The side of the square that is uploaded. The server makes its own 256-pixel coaster from it. */
const OUTPUT_SIDE = 512;
const KEY_STEP = 0.03;
/** The shorter sides tried for the whole picture that is kept for cropping again. Even at the deepest zoom the first fills the 256-pixel coaster. */
const ORIGINAL_SIDES = [1024, 768, 512];

export type Crop = CoasterCropChoice;
export const CENTRED: Crop = { zoom: 1, x: 0, y: 0 };

/** The picture's size and its top left corner, in coaster widths, for a coaster one wide. */
function placement(width: number, height: number, crop: Crop): { width: number; height: number; left: number; top: number } {
	const scale = crop.zoom / Math.min(width, height);
	const shown = { width: width * scale, height: height * scale };
	return { ...shown, left: 0.5 - shown.width / 2 + crop.x, top: 0.5 - shown.height / 2 + crop.y };
}

/** Keeps the picture covering the whole coaster. */
export function clampCrop(width: number, height: number, crop: Crop): Crop {
	const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
	const shown = placement(width, height, { zoom, x: 0, y: 0 });
	const room = { x: (shown.width - 1) / 2, y: (shown.height - 1) / 2 };
	return { zoom, x: Math.min(room.x, Math.max(-room.x, crop.x)), y: Math.min(room.y, Math.max(-room.y, crop.y)) };
}

/** Zooms about the coaster's middle, so what is in the middle stays there. */
export function zoomCrop(width: number, height: number, crop: Crop, zoom: number): Crop {
	const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
	return clampCrop(width, height, { zoom: next, x: crop.x * next / crop.zoom, y: crop.y * next / crop.zoom });
}

/** The square of the picture that the coaster shows, in the picture's own pixels. */
export function cropSource(width: number, height: number, crop: Crop): { x: number; y: number; side: number } {
	const shown = placement(width, height, crop);
	const scale = crop.zoom / Math.min(width, height);
	// Subtracting from zero, rather than negating, never gives a negative zero.
	return { x: 0 - shown.left / scale, y: 0 - shown.top / scale, side: 1 / scale };
}

/** The size at which the whole picture is kept, or null when it is too long and narrow to fit an upload. */
export function originalSize(width: number, height: number, shortSide: number): { width: number; height: number } | null {
	const { minSide, maxSide } = COASTER_UPLOAD;
	const scale = Math.min(1, shortSide / Math.min(width, height), maxSide / Math.max(width, height));
	const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
	return Math.min(size.width, size.height) >= minSide ? size : null;
}

/** Draws what the coaster shows into a square, ready to upload. */
export async function renderCrop(image: HTMLImageElement, crop: Crop): Promise<Blob> {
	const { x, y, side } = cropSource(image.naturalWidth, image.naturalHeight, crop);
	const square = await compress(draw(image, { x, y, width: side, height: side }, OUTPUT_SIDE, OUTPUT_SIDE));
	if (!square) { throw new Error(COPY.imageInvalid); }
	return square;
}

/** The whole picture, small enough to upload beside the square, or null when it cannot be made so. The coaster works without it. */
export async function renderOriginal(image: HTMLImageElement): Promise<Blob | null> {
	const { naturalWidth: width, naturalHeight: height } = image;
	for (const side of ORIGINAL_SIDES) {
		const size = originalSize(width, height, side);
		const blob = size && await compress(draw(image, { x: 0, y: 0, width, height }, size.width, size.height));
		if (blob) { return blob; }
	}
	return null;
}

function draw(image: HTMLImageElement, part: { x: number; y: number; width: number; height: number }, width: number, height: number): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (!context) { throw new Error(COPY.imageInvalid); }
	context.imageSmoothingQuality = "high";
	context.drawImage(image, part.x, part.y, part.width, part.height, 0, 0, width, height);
	return canvas;
}

/** The drawing as a file that fits an upload, or null when even the lowest quality is too large. */
async function compress(canvas: HTMLCanvasElement): Promise<Blob | null> {
	for (const quality of [0.9, 0.8, 0.65]) {
		const blob = await encode(canvas, "image/webp", quality);
		// A browser that cannot write WebP gives a PNG instead; a JPEG on a light ground is smaller and keeps no transparency to lose.
		const sized = blob?.type === "image/webp" ? blob : await encode(onLightGround(canvas), "image/jpeg", quality);
		if (sized && sized.size < COASTER_UPLOAD.byteLimit) { return sized; }
	}
	return null;
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
	return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

function onLightGround(canvas: HTMLCanvasElement): HTMLCanvasElement {
	const flat = document.createElement("canvas");
	flat.width = canvas.width;
	flat.height = canvas.height;
	const context = flat.getContext("2d")!;
	context.fillStyle = "#f6ead2";
	context.fillRect(0, 0, flat.width, flat.height);
	context.drawImage(canvas, 0, 0);
	return flat;
}

interface Props { image: HTMLImageElement; src: string; crop: Crop; setCrop: (crop: Crop) => void; disabled: boolean }
/** The chosen picture in a round coaster: drag it, pinch or scroll to zoom, or use the slider and the arrow keys. */
export function CoasterCrop({ image, src, crop, setCrop, disabled }: Props): ReactElement {
	const frame = useRef<HTMLDivElement>(null);
	const pointers = useRef(new Map<number, { x: number; y: number }>());
	const latest = useRef(crop);
	latest.current = crop;
	const { naturalWidth: width, naturalHeight: height } = image;
	const shown = placement(width, height, crop);

	useEffect(function () {
		const element = frame.current;
		if (!element || disabled) { return; }
		function wheel(event: WheelEvent): void {
			event.preventDefault();
			setCrop(zoomCrop(width, height, latest.current, latest.current.zoom * Math.exp(-event.deltaY * 0.002)));
		}
		element.addEventListener("wheel", wheel, { passive: false });
		return function () { element.removeEventListener("wheel", wheel); };
	}, [width, height, setCrop, disabled]);

	function down(event: PointerEvent<HTMLDivElement>): void {
		if (disabled) { return; }
		event.currentTarget.setPointerCapture(event.pointerId);
		pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
	}
	function move(event: PointerEvent<HTMLDivElement>): void {
		const previous = pointers.current.get(event.pointerId);
		if (!previous) { return; }
		const side = event.currentTarget.clientWidth || 1;
		const others = [...pointers.current].filter(([id]) => id !== event.pointerId).map(([, point]) => point);
		const now = { x: event.clientX, y: event.clientY };
		pointers.current.set(event.pointerId, now);
		if (others.length === 1) {
			const other = others[0]!;
			const before = Math.hypot(previous.x - other.x, previous.y - other.y);
			const after = Math.hypot(now.x - other.x, now.y - other.y);
			if (before > 0) { setCrop(zoomCrop(width, height, latest.current, latest.current.zoom * after / before)); }
			return;
		}
		setCrop(clampCrop(width, height, { ...latest.current, x: latest.current.x + (now.x - previous.x) / side, y: latest.current.y + (now.y - previous.y) / side }));
	}
	function up(event: PointerEvent<HTMLDivElement>): void { pointers.current.delete(event.pointerId); }
	function key(event: KeyboardEvent<HTMLDivElement>): void {
		const moves: Record<string, [number, number]> = { ArrowLeft: [-KEY_STEP, 0], ArrowRight: [KEY_STEP, 0], ArrowUp: [0, -KEY_STEP], ArrowDown: [0, KEY_STEP] };
		const step = moves[event.key];
		if (step) {
			event.preventDefault();
			setCrop(clampCrop(width, height, { ...crop, x: crop.x + step[0], y: crop.y + step[1] }));
		}
		else if (event.key === "+" || event.key === "-") {
			event.preventDefault();
			setCrop(zoomCrop(width, height, crop, crop.zoom * (event.key === "+" ? 1.1 : 1 / 1.1)));
		}
	}

	const style: CSSProperties = { width: `${shown.width * 100}%`, height: `${shown.height * 100}%`, left: `${shown.left * 100}%`, top: `${shown.top * 100}%` };
	return <div className="coaster-crop">
		<div ref={frame} className="coaster-crop__frame" role="group" tabIndex={disabled ? -1 : 0} aria-label={COPY.cropFrame} aria-disabled={disabled}
			onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
			<img className="coaster-crop__image" src={src} alt="" draggable={false} style={style} />
		</div>
		<label className="coaster-crop__zoom">
			<span>{COPY.zoom}</span>
			<input type="range" min={1} max={MAX_ZOOM} step={0.01} value={crop.zoom} disabled={disabled}
				onChange={event => setCrop(zoomCrop(width, height, crop, Number(event.target.value)))} />
		</label>
		<p className="coaster-crop__hint">{COPY.cropHint}</p>
	</div>;
}
