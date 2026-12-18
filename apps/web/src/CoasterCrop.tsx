import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { FI } from "./strings.fi";

const COPY = FI.profile;
/** How far in a picture can be zoomed, as a multiple of the smallest zoom that still fills the coaster. */
export const MAX_ZOOM = 4;
/** The side of the square that is uploaded. The server makes its own 256-pixel coaster from it. */
const OUTPUT_SIDE = 512;
const KEY_STEP = 0.03;

/**
 * Where a picture sits in the coaster. `zoom` 1 is the smallest that fills it. `x` and `y` move the picture from the middle,
 * in coaster widths, so the same crop fits a coaster of any size.
 */
export interface Crop { zoom: number; x: number; y: number }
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

/** Draws what the coaster shows into a square, ready to upload. */
export async function renderCrop(image: HTMLImageElement, crop: Crop, byteLimit: number): Promise<Blob> {
	const canvas = document.createElement("canvas");
	canvas.width = OUTPUT_SIDE;
	canvas.height = OUTPUT_SIDE;
	const context = canvas.getContext("2d");
	if (!context) { throw new Error(COPY.imageInvalid); }
	const source = cropSource(image.naturalWidth, image.naturalHeight, crop);
	context.imageSmoothingQuality = "high";
	context.drawImage(image, source.x, source.y, source.side, source.side, 0, 0, OUTPUT_SIDE, OUTPUT_SIDE);
	for (const quality of [0.9, 0.8, 0.65]) {
		const blob = await encode(canvas, "image/webp", quality);
		// A browser that cannot write WebP gives a PNG instead; a JPEG on a light ground is smaller and keeps no transparency to lose.
		const sized = blob?.type === "image/webp" ? blob : await encode(onLightGround(canvas), "image/jpeg", quality);
		if (sized && sized.size < byteLimit) { return sized; }
	}
	throw new Error(COPY.imageInvalid);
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
