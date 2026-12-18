// Clips play while they are on the screen, unless the person paused them or prefers less motion.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function addClipControl(video) {
	const button = document.createElement("button");
	let held = reducedMotion.matches;
	let visible = false;
	function update() {
		if (visible && !held) { video.play().catch(function (error) { if (error.name !== "AbortError") { held = true; showState(); } }); }
		else { video.pause(); }
		showState();
	}
	function showState() {
		button.textContent = held ? "Toista" : "Pysäytä";
		button.setAttribute("aria-label", `${button.textContent} video: ${video.closest(".game").querySelector(".game__name").textContent}`);
	}
	button.type = "button";
	button.className = "button clip__toggle";
	button.addEventListener("click", function () { held = !held; visible = true; update(); });
	reducedMotion.addEventListener("change", function () { held = reducedMotion.matches; update(); });
	video.controls = false;
	video.after(button);
	new IntersectionObserver(function (entries) { visible = entries.at(-1).isIntersecting; update(); }, { threshold: 0.25 }).observe(video);
	showState();
}

function addCopyButton(code) {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "button code-copy";
	button.textContent = "Kopioi";
	button.setAttribute("aria-live", "polite");
	button.addEventListener("click", async function () {
		try {
			await navigator.clipboard.writeText(`${code.textContent}\n`);
			button.textContent = "Kopioitu";
		}
		catch {
			button.textContent = "Kopiointi ei onnistunut";
		}
		setTimeout(function () { button.textContent = "Kopioi"; }, 2000);
	});
	code.closest("pre").after(button);
}

document.querySelectorAll(".clip__video").forEach(addClipControl);
document.querySelectorAll(".code code").forEach(addCopyButton);
