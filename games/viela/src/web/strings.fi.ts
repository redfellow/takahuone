/** Vielä yhdet's player-facing Finnish copy. Revise freely; logic only references keys. */
/** "A", "A ja B", "A, B ja C". */
function listed(items: readonly string[]): string {
	return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ja ${items.at(-1)}`;
}

export const FI = {
	brand: { first: "VIELÄ", second: "YHDET", label: "Vielä yhdet", documentTitle: "Vielä yhdet — tamperelainen kapakkakierros" },
	/** Tampere pub names by pub number 2–12. Text only, no affiliation. */
	pubs: {
		2: "Ohranjyvä", 3: "Pispalan Pulteri", 4: "Salhojankadun Pub", 5: "Vanha Monttu", 6: "Telakka", 7: "Plevna",
		8: "Tavara-asema", 9: "Vastavirta", 10: "Ruma", 11: "Paapan Kapakka", 12: "Teerenpeli",
	} as Readonly<Record<number, string>>,
	/** The same names for the narrow pub signs, with soft hyphens (\u00AD) at the syllable breaks a sign may wrap at. */
	pubSigns: {
		2: "Oh\u00ADran\u00ADjy\u00ADvä", 3: "Pis\u00ADpa\u00ADlan Pul\u00ADte\u00ADri", 4: "Sal\u00ADho\u00ADjan\u00ADka\u00ADdun Pub",
		5: "Van\u00ADha Mont\u00ADtu", 6: "Te\u00ADlak\u00ADka", 7: "Plev\u00ADna", 8: "Ta\u00ADva\u00ADra-ase\u00ADma", 9: "Vas\u00ADta\u00ADvir\u00ADta",
		10: "Ru\u00ADma", 11: "Paa\u00ADpan Ka\u00ADpak\u00ADka", 12: "Tee\u00ADren\u00ADpe\u00ADli",
	} as Readonly<Record<number, string>>,
	/** Passing-out flavour lines; the server picks the index. Length must equal FLAVOUR_COUNT. */
	flavour: [
		"Laatta lensi.",
		"Nukahdit tiskille.",
		"Portsari heitti ulos — liian kännissä.",
		"Taju lähti kesken tarinan.",
	],
	rules: {
		title: "Kapakkakierroksen säännöt",
		steps: [
			"Vuorosi alkaa neljän nopan heitolla. Nopat lentävät itsestään.",
			"Jaa nopat kahdeksi pariksi. Kummankin parin summa (2–12) kertoo kuppilan, jossa etenet yhden kierroksen.",
			"Kädessäsi on kolme tuoppia. Ne näyttävät tämän vuoron etenemisen; uusi tuoppi aloittaa lasinalusesi yläpuolelta.",
			"Vielä yhdet? Heitä uudestaan. Jos mikään pari ei kelpaa, sammut ja menetät vuoron etenemisen.",
			"Taksi! vie kotiin: tuopit vaihtuvat lasinalusiksi, ja eteneminen jää talteen.",
			"Kuppilan viimeiselle kierrokselle päässyt saa taksilla kantapaikan, ja muiden lasinaluset lentävät pois. Kolmas kantapaikka ratkaisee heti, ilman taksia: olet Kapakkakuningas.",
		],
		videoCall: "Avaa videopuhelu oheen ja kilistäkää ruudun läpi.",
	},
	quickRules: [
		"Neljä noppaa jaetaan kahdeksi pariksi. Parin summa kertoo kuppilan, jossa etenet kierroksen.",
		"Vielä yhdet? Voit heittää niin monta kertaa kuin uskallat, mutta tuoppeja on vain kolme.",
		"Jos mikään pari ei kelpaa, sammut ja menetät koko vuoron etenemisen.",
		"Taksi vie kotiin ja tallettaa etenemisen lasinalusiksi.",
		"Kuppilan viimeinen kierros tuo kantapaikan. Kolmella kantapaikalla voitat.",
	],
	lessons: {
		goal: { title: "Tavoite: kolme kantapaikkaa", text: "Joka kuppilassa kilpaillaan erikseen: se, joka juo ensimmäisenä kuppilan kaikki kierrokset, saa siitä kantapaikan. Kolmella kantapaikalla voitat illan. Seiskan kuppila on pisin, koska seiska tulee kahdella nopalla useimmin. Kakkosen ja kahdentoista kuppilat ovat lyhyimmät, koska ne tulevat harvoin." },
		pairs: { title: "Valitse noppien jako", text: "Neljästä nopasta tulee kaksi paria, ja kummankin parin summa kertoo, missä kuppilassa etenet kierroksen. Sama heitto voi siis viedä eri paikkoihin. Valitse jako, jolla etenet kuppiloissa, joissa olet jo pitkällä. Niin saat kantapaikan nopeimmin." },
		split: { title: "Valitse, kumpi pari etenee", text: "Tuoppeja on vuorossa vain kolme, ja vapaana on enää yksi. Kun se on käytetty, loppuvuoron heitoista kelpaavat vain kolmen tuoppisi numerot. Valitse siksi mieluummin yleinen numero, kuten 6, 7 tai 8: se tulee useammin, joten sammut harvemmin." },
		decide: { title: "Heitä uudestaan tai ota taksi", text: "Tämän vuoron eteneminen ei ole vielä tallessa: jos sammut, menetät sen. Taksi päättää vuorosi ja tallettaa etenemisen lasinalusiksi. Heitä uudestaan, jos riski tuntuu pieneltä, ja ota taksi, kun menetettävää on jo paljon." },
		threePints: { title: "Mieti, uskallatko vielä", text: "Kaikki kolme tuoppia ovat käytössä, joten nyt kelpaavat vain niiden kuppiloiden numerot. Jos numerot ovat harvinaisia, kuten 2, 3, 11 tai 12, seuraava heitto menee helposti ohi ja sammut. Silloin kannattaa ottaa taksi." },
		lastRound: { title: "Ota taksi nyt", text: "Tuoppisi on kuppilan viimeisellä kierroksella, mutta saat kantapaikan vasta, kun otat taksin. Jos heität vielä ja sammut, menetät tämän vuoron etenemisen, ja joku muu voi ehtiä ensin." },
		slip: { title: "Yritä ohi tai tipu kierros", text: "Tuoppisi on kierroksella, jonka toinen on jo varannut lasinalusellaan. Jos otat nyt taksin, tiput itse kierroksen alaspäin. Jos heität vielä ja pääset ohi, saat pitää kaiken, mutta jos sammut, menetät koko vuoron etenemisen. Ota taksi, jos yksi kierros on pienempi menetys." },
		jump: { title: "Mene ruuhkaan", text: "Pikakierroksessa tuoppisi hyppää toisten lasinalusten yli seuraavalle vapaalle kierrokselle. Kuppilassa, jossa on paljon muiden lasinalusia, voit siis edetä yhdellä heitolla usean kierroksen." },
		coaster: { title: "Jatka samoista kuppiloista", text: "Taksi teki etenemisestäsi lasinalusen, joka pysyy paikallaan, vaikka sammuisit myöhemmin. Kun palaat tähän kuppilaan, jatkat siitä. Siksi kannattaa yleensä jatkaa samoissa kuppiloissa eikä aloittaa uusissa." },
		passedOut: { title: "Ota taksi aiemmin", text: "Mikään pari ei kelvannut, joten sammuit ja menetit tämän vuoron etenemisen. Aiemmat lasinalusesi pysyvät. Mitä pidempään heität ilman taksia, sitä enemmän voit menettää. Ota taksi viimeistään, kun tuopit on jaettu ja niiden numerot ovat harvinaisia." },
		regular: { title: "Kantapaikka! Seuraavaan", text: "Kuppila on nyt sinun, eikä kukaan muu voi enää edetä siellä. Voittoon tarvitset kolme kantapaikkaa, joten keskity seuraavaksi kuppiloihin, joissa olet jo pitkällä." },
		rivalRegular: { title: "Varo sammumista", text: "Toinen pelaaja sai kuppilasta kantapaikan, eikä sen numero enää kelpaa kenellekään. Kun kelpaavia numeroita on vähemmän, sammut helpommin. Ota siis taksi vähän aiemmin kuin ennen." },
	},
	modes: {
		heading: "Pelimuoto",
		names: { classic: "Perinteinen", speed: "Pikakierros", blocking: "Varattu pöytä" },
		rules: {
			classic: "Tavalliset säännöt.",
			speed: "Tuoppi hyppää toisten lasinalusten yli seuraavalle vapaalle kierrokselle. Nopeampi ilta.",
			blocking: "Taksin saa aina, mutta jos paikka on jo varattu toisen lasinalusella, tiput itse kierroksen alaspäin. Hitaampi ilta.",
		},
		hostPicks: "Isäntä valitsee pelimuodon.",
		/** The rules dialog's line for the night's mode. */
		tonight: (name: string): string => `Tämän illan pelimuoto: ${name}.`,
	},
	picker: { name: "Vielä yhdet", title: ["Vielä ", "yhdet"], description: "Heitä noppaa ja kierrä Tampereen kapakat." },
	join: {
		rules: "Miten pelataan?",
		label: "Millä nimellä tilaat?",
		placeholder: "Nimesi",
		button: "Liity seuraan",
		accountNote: "Et tarvitse tiliä. Nimi ja kutsulinkki riittävät.",
		eyebrow: "Tamperelainen kapakkakierros",
		heading: "Vielä yhdet?",
		lede: "Heitä noppaa, etene kuppiloissa ja tiedä, milloin on aika tilata taksi. Ahne sammuu, viisas ratsastaa seitinohuita pilkkuun asti.",
		credit: "Kuppiloiden nimet kunnianosoituksena Tampereen legendoille.",
	},
	lobby: {
		heading: "Kuka lähtee kierrokselle?",
		lede: "Kun kaikki istuvat ovat valmiita, ilta alkaa. Kahdesta kuuteen pelaajaa.",
		countdown: "Ilta alkaa…",
		pickAvatar: "Valitse hahmosi",
		avatarChoice: (number: number) => `Hahmo ${number}`,
		pickDrink: "Valitse juomasi",
		drinks: { lager: "Lager", tumma: "Tumma", punainen: "Punainen", siideri: "Siideri", lonkero: "Lonkero", stout: "Stout", gin: "Gin", vodka: "Vodka", viski: "Viski" },
		batSignalBackground: "Näytä Bat-Signaali",
	},
	table: {
		turnOf: (name: string): string => `Vuorossa: ${name}`,
		yourTurn: "Sinun vuorosi",
		/** The label over the number of times the turn has gone round the table. */
		lap: "Kierros",
		/** The tag on the card of the player whose turn it is. */
		inTurn: "Vuorossa",
		spectators: (count: number): string => `Katsomossa ${count}`,
		self: " (sinä)",
		recap: "Illan tilastot",
		recapPartial: "Vain illan viimeisimmät vuorot.",
		recapMode: (name: string): string => `Pelimuoto: ${name}`,
		/** Told to the player who may call a taxi while a pint stands on a round a rival holds in Varattu pöytä. */
		taxiSlips: "Paikka on varattu: taksi tiputtaa sinut kierroksen alaspäin.",
		recapRegulars: "Kantapaikat",
		recapPassOuts: "Sammumiset",
		recapBanked: "Kierroksia taksilla",
		recapMostRolls: "Eniten heittoja",
		awardsHeading: "Illan saavutukset",
		awards: {
			floor: { title: "Lattiatarkastaja", reason: "Eniten sammumisia" },
			rolls: { title: "Vielä yhdet -mestari", reason: "Eniten heittoja yhdellä vuorolla" },
			banked: { title: "Taksikonkari", reason: "Eniten varmistettuja kierroksia" },
			quickTaxi: { title: "Pikakyyti", reason: "Eniten takseja yhden heiton jälkeen" },
			pubTour: { title: "Kuppilakiertäjä", reason: "Eniten vuoroja kolmessa kuppilassa" },
			houseCollector: { title: "Kuppilakeräilijä", reason: "Eniten kantapaikkoja yhdellä vuorolla" },
			comeback: { title: "Uusi nousu", reason: "Eniten varmistuksia heti oman sammumisen jälkeen" },
			slowDrinker: { title: "Hidas nautiskelija", reason: "Illan pisin vuoro, vähintään kaksi minuuttia" },
			chugger: { title: "Kulauttaja", reason: "Illan nopein vuoro, alle 20 sekuntia" },
		},
		awardDuration: function (milliseconds: number): string {
			const seconds = Math.floor(milliseconds / 1000);
			return seconds >= 60
				? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
				: `${(Math.floor(milliseconds / 100) / 10).toLocaleString("fi-FI")} s`;
		},
		/** The tab title while it is the player's turn and the tab is in the background. */
		turnTitle: "🍺 Sinun vuorosi! — Vielä yhdet",
		again: "Vielä yhdet!",
		taxi: "Taksi!",
		confirmPairing: "Vahvista valinta",
		chooseOption: "Valitse, missä etenet",
		option: (pubs: readonly number[]): string => pubs.length === 2 && pubs[0] === pubs[1] ? `${pubs[0]} ja ${pubs[1]}` : pubs.join(" ja "),
		/** Why a dice pair cannot be played, shown in place of its pub name. */
		pairBlocks: { "claimed": "Jo kantapaikka", "top": "Jo perillä", "no-pint": "Ei vapaata tuoppia" },
		or: "tai",
		eitherSum: (sums: readonly number[]): string => `${sums.join(" tai ")}, vain toinen`,
		blockedPairing: (sums: readonly number[], reasons: readonly string[]): string => `${sums.join(" ja ")}: ei käy (${reasons.join(", ")})`,
		moveResult: (name: string, moves: readonly string[]): string => `${name} eteni: ${moves.join(", ")}.`,
		turnResult: (name: string, verb: string, claimed: string): string => `${name}: ${verb}${claimed ? ` · ${claimed}` : ""}.`,
		/** What the turn waits for, told to the player whose turn it is and to everyone else. */
		myPhase: { roll: "Kalja tulossa…", choose: "Valitse, missä etenet", decide: "Vielä yhdet vai taksi?" },
		theirPhase: { roll: "Odotetaan heittoa…", choose: "Valitsee…", decide: "Vielä yhdet vai taksi?" },
		rounds: (count: number): string => `${count} kierrosta`,
		regularLabel: "Kantapaikka:",
		regulars: (count: number): string => `${count}/3 kantapaikkaa`,
		offline: "poissa",
		log: "Illan kulku",
		logTaxi: "otti taksin",
		/** Past-tense verbs for a turn that ended in a taxi; each fits "<verb> kuppilassa Plevna". */
		drankVerbs: ["joi", "ryyppäsi", "rymysi", "tenutti", "nautiskeli", "ryypiskeli", "kävi kaljalla", "kiskoi kaljaa", "kumosi tuoppeja", "hörppi", "kulautteli", "lipitti", "ryysti", "maisteli", "skoolasi", "kippisteli", "remusi", "rellesti", "örvelsi", "vietti iltaa", "nosti maljoja", "tyhjensi tuoppeja", "sammutti janoaan", "istui iltaa", "kallisteli tuoppia", "juhli", "kolisteli tuoppeja", "huuhteli kurkkuaan", "notkui", "kävi oluella"],
		/** A turn that ended in a taxi, told by where the player drank: "ryyppäsi kuppiloissa Plevna ja Telakka". `variant` picks the verb. */
		logDrank: (pubs: readonly string[], variant = 0): string => `${FI.table.drankVerbs[variant % FI.table.drankVerbs.length]} ${pubs.length === 1 ? "kuppilassa" : "kuppiloissa"} ${listed(pubs)}`,
		logClaimed: (pubs: readonly string[]): string => `${pubs.length === 1 ? "uusi kantapaikka" : "uudet kantapaikat"} ${listed(pubs)}`,
		logPassedOut: "sammui",
		logSkipped: "vuoro ohitettiin",
		logWon: "kruunattiin",
		logRemoved: "poistettiin",
		skip: "Ohita vuoro",
		skipConfirm: (name: string): string => `Ohitetaanko pelaajan ${name} vuoro? Tämän vuoron tuopit menetetään.`,
		remove: "Poista",
		removeConfirm: (name: string): string => `Poistetaanko ${name} pelistä? Hänen lasinalusensa ja kantapaikkansa vapautuvat.`,
		passedOut: "Sammuit!",
		passedOutOther: (name: string): string => `${name} sammui!`,
		taxiOther: (name: string): string => `${name}: Taksi!`,
		/** The pubs where a taxi banked one round less, since the place was taken. */
		slipped: (pubs: readonly string[]): string => `paikka varattu, kierros alaspäin: ${listed(pubs)}`,
		newRegular: (pub: string): string => `${pub} on nyt kantapaikka!`,
		skipped: (name: string): string => `${name}: vuoro ohitettiin`,
		king: "Kapakkakuningas",
		kingIs: (name: string): string => `${name} on Kapakkakuningas!`,
		noKing: "Ei kuningasta tänä iltana.",
		rematch: "Uusi ilta",
		lobby: "Takaisin aulaan",
		waitingHost: "Odotetaan isännän päätöstä…",
	},
} as const;
