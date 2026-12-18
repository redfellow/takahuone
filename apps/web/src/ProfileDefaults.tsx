import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { COASTER_UPLOAD, SHARED_PORTRAITS, type CoasterOriginal, type PlayerProfile, type ProfileLookChoice } from "@takahuone/kit/protocol";
import { coasterUrl, PortraitChoices } from "@takahuone/kit/web";
import { CENTRED, clampCrop, CoasterCrop, renderCrop, renderOriginal, type Crop } from "./CoasterCrop";
import { portraitUrl } from "./portraits";
import { accountRequest } from "./profile-api";
import { FI } from "./strings.fi";

const COPY = FI.profile;
/** The browser crops the picture and sends a small square, so the chosen file may be much larger than an upload. */
const SOURCE_LIMIT = 20_000_000;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

async function imageData(file: Blob): Promise<string> {
	return new Promise(function (resolve, reject) {
		const reader = new FileReader();
		reader.onload = function () { resolve(String(reader.result).split(",")[1] ?? ""); };
		reader.onerror = function () { reject(new Error(COPY.imageInvalid)); };
		reader.readAsDataURL(file);
	});
}

/** The picture, once the browser has read it, or null when it is not one the coaster can use. */
async function loadImage(url: string): Promise<HTMLImageElement | null> {
	const image = new Image();
	image.src = url;
	try { await image.decode(); }
	catch { return null; }
	const { minSide } = COASTER_UPLOAD;
	return image.naturalWidth >= minSide && image.naturalHeight >= minSide ? image : null;
}

/** The picture being placed. `saved` is there when it is the coaster's own kept picture, rather than a newly chosen file. */
interface Placing { url: string; image: HTMLImageElement; saved?: CoasterOriginal }

interface Props {
	profile: PlayerProfile;
	busy: boolean;
	update: (profile: PlayerProfile) => void;
	report: (message: string) => void;
	fail: (message: string) => void;
	perform: (action: () => Promise<void>) => Promise<void>;
}
export function ProfileDefaults({ profile, busy, update, report, fail, perform }: Props): ReactElement {
	const [name, setName] = useState(profile.name);
	const [look, setLook] = useState(profile.look);
	const [file, setFile] = useState<File | null>(null);
	const [preview, setPreview] = useState<Placing | null>(null);
	const [crop, setCrop] = useState<Crop>(CENTRED);
	const input = useRef<HTMLInputElement>(null);
	useEffect(function () {
		setPreview(null);
		setCrop(CENTRED);
		if (!file) { return; }
		const url = URL.createObjectURL(file);
		let current = true;
		void loadImage(url).then(function (image) {
			if (!current) { return; }
			if (image) { setPreview({ url, image }); }
			else { fail(COPY.imageInvalid); clearSelectedFile(); }
		});
		return function () { current = false; URL.revokeObjectURL(url); };
	}, [file]);
	const unsaved = name.trim() !== profile.name || look !== profile.look;
	const placing = file !== null || preview !== null;
	const start = preview?.saved?.crop;
	const moved = !start || crop.zoom !== start.zoom || crop.x !== start.x || crop.y !== start.y;
	const customImage = profile.coasterId ? coasterUrl(profile.coasterId) : "";
	const portraits = SHARED_PORTRAITS.map(function (id, index) {
		return { value: id, label: COPY.builtIn(index + 1), art: <img className="profile__portrait" src={portraitUrl(id)} width={48} height={48} alt="" /> };
	});
	const choices = [
		{ value: "" as const, label: COPY.automatic, art: <span className="profile__automatic">(?)</span> },
		...(customImage ? [{ value: "custom" as const, label: COPY.custom, art: <img className="profile__portrait" src={customImage} width={48} height={48} alt="" /> }] : []),
		...portraits
	];

	function save(event: FormEvent): void {
		event.preventDefault();
		async function submit(): Promise<void> {
			const next = await accountRequest<{ profile: PlayerProfile }>("/profile", "PUT", { name: name.trim(), look });
			update(next.profile);
			setName(next.profile.name);
			report(COPY.saved);
		}
		void perform(submit);
	}

	function clearSelectedFile(): void {
		setFile(null);
		setPreview(null);
		if (input.current) { input.current.value = ""; }
	}

	function choose(chosen: File | null): void {
		if (chosen && (chosen.size >= SOURCE_LIMIT || !TYPES.includes(chosen.type))) {
			fail(COPY.imageInvalid);
			clearSelectedFile();
			return;
		}
		setFile(chosen);
	}
	/** Opens the saved coaster's whole picture for placing, where it was left. */
	async function cropAgain(): Promise<void> {
		const stored = await accountRequest<CoasterOriginal>("/coaster");
		const url = `data:image/webp;base64,${stored.image}`;
		const image = await loadImage(url);
		if (!image) { throw new Error(COPY.imageInvalid); }
		const placed = clampCrop(image.naturalWidth, image.naturalHeight, stored.crop);
		setPreview({ url, image, saved: { image: stored.image, crop: placed } });
		setCrop(placed);
	}
	async function upload(): Promise<void> {
		if (!preview) { throw new Error(COPY.imageInvalid); }
		const square = await renderCrop(preview.image, crop);
		const whole = preview.saved ? null : await renderOriginal(preview.image);
		const original = preview.saved?.image ?? (whole && await imageData(whole));
		const next = await accountRequest<{ profile: PlayerProfile }>("/coaster", "PUT", {
			image: await imageData(square),
			...(original ? { original: { image: original, crop } } : {})
		});
		update(next.profile);
		setLook(next.profile.look);
		clearSelectedFile();
		report(COPY.imageSaved);
	}
	async function remove(): Promise<void> {
		const next = await accountRequest<{ profile: PlayerProfile }>("/coaster", "DELETE");
		update(next.profile);
		setLook(next.profile.look);
		clearSelectedFile();
		report(COPY.imageRemoved);
	}

	return <>
		<section className="front__panel profile__panel" aria-labelledby="profile-defaults">
			<h2 id="profile-defaults">{COPY.defaults}</h2>
			<form className="profile__form" onSubmit={save}>
				<label>{COPY.defaultName}<input autoComplete="nickname" value={name} onChange={event => setName(event.target.value)} disabled={busy} /></label>
				<fieldset className="profile__looks">
					<legend>{COPY.defaultLook}</legend>
					<PortraitChoices<ProfileLookChoice> className="profile__portraits" buttonClass="profile__portrait-choice"
						choices={choices} selected={look} disabled={busy} onSelect={setLook} />
				</fieldset>
				<button className="front__button" disabled={busy || !unsaved}>{COPY.save}</button>
			</form>
		</section>
		<section className="front__panel profile__panel" aria-labelledby="profile-coaster">
			<h2 id="profile-coaster">{COPY.custom}</h2><p>{COPY.coasterHelp}</p>
			{preview ? <CoasterCrop image={preview.image} src={preview.url} crop={crop} setCrop={setCrop} disabled={busy} />
				: customImage && <img className="profile__coaster" src={customImage} alt={COPY.coasterPreview} width={128} height={128} />}
			<label className={`front__button profile__file${customImage || placing ? " front__button--quiet" : ""}`}><span>{COPY.chooseImage}</span><input ref={input} type="file" accept={TYPES.join(",")} disabled={busy}
				onChange={event => choose(event.target.files?.[0] ?? null)} /></label>
			{file && <p>{file.name}</p>}
			{profile.coasterId && !profile.croppable && !placing && <p>{COPY.cropAgainHelp}</p>}
			<div className="profile__actions">
				{placing && <button className="front__button" disabled={busy || !preview || !moved} onClick={() => void perform(upload)}>{COPY.upload}</button>}
				{placing && <button className="profile__quiet" disabled={busy} onClick={clearSelectedFile}>{COPY.cancel}</button>}
				{profile.croppable && !placing && <button className="front__button" disabled={busy} onClick={() => void perform(cropAgain)}>{COPY.cropAgain}</button>}
				{profile.coasterId && !placing && <button className="profile__quiet" disabled={busy} onClick={() => void perform(remove)}>{COPY.removeImage}</button>}
			</div>
		</section>
	</>;
}
