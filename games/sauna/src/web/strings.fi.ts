/** The player-facing Finnish copy of the sauna game. Revise freely; logic only references keys. The name is a working title, and it is only here. */
import type { Card, Claim, Rank, Suit, Trait } from "../rules/index";

const NAME = ["Sauna", "peli"] as const;
const SUIT: Readonly<Record<Suit, string>> = { birch: "Koivu", tar: "Terva", eucalyptus: "Eukalyptus" };
function cards(count: number): string { return count === 1 ? "1 kortti" : `${count} korttia`; }
function cardsObject(count: number): string { return count === 1 ? "kortin" : `${count} korttia`; }
function claimText(claim: Claim): string { return `${SUIT[claim.suit]} ${claim.rank}`; }
function cardText(card: Card): string {
	if (card.suit === "any") { return "Tuoksusekoitus"; }
	if (card.rank === "any") { return "Pohjaton kiulu"; }
	return claimText({ suit: card.suit as Suit, rank: card.rank as Rank });
}
function names(list: readonly string[]): string { return list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} ja ${list.at(-1)!}`; }

export const FI = {
	brand: { first: NAME[0], second: NAME[1], label: NAME.join(""), documentTitle: NAME.join("") },
	picker: { name: NAME.join(""), title: NAME, description: "Heitä löylyä ja valehtele, mitä kiulussa on." },
	join: {
		eyebrow: "Löylykisa, jossa saa huijata",
		heading: "Kuuma paikka, kylmä pokka.",
		lede: "Heitä kortti kiukaalle nurin päin ja väitä, montako kauhallista ja mitä tuoksua se oli. Jokaisen on heitettävä edellistä enemmän. Joku valehtelee aina.",
		label: "Millä nimellä saunot?",
		placeholder: "Nimi",
		button: "Astu saunaan",
		accountNote: "Et tarvitse tiliä etkä salasanaa. Pelkkä nimi riittää.",
		rules: "Miten pelataan?",
		credit: "Valehteleminen kuivattaa. Muista juoda vettä.",
	},
	lobby: {
		heading: "Pukuhuone",
		lede: "Kiuas lämpiää ja pyyhkeet on jaettu. Lauteille mennään, kun kaikki ovat valmiina.",
		countdown: "Ovi kiinni, löyly karkaa…",
		pickCharacter: "Kuka sinä olet?",
		characterChoice: (number: number): string => `Hahmo ${number}`,
		addComputer: "Lisää tietokonesaunoja",
		length: "Pelin pituus",
		modes: {
			full: { name: "Pitkät löylyt", rules: "100 korttia. Noin vartti tai kaksi." },
			short: { name: "Pikalöylyt", rules: "66 korttia ja puolet haloista. Noin kymmenen minuuttia." },
		},
		hostPicks: "Isäntä valitsee pituuden.",
	},
	quickRules: [
		"Pelaa kortti nurin päin ja väitä sen tuoksu ja määrä. Saat valehdella.",
		"Pino alkaa väitteestä 1–3. Sen jälkeen määrä nousee ja tuoksu pysyy samana. Kympin jälkeen aloitetaan taas 1–3:sta.",
		"Kuka tahansa saa epäillä päällimmäistä korttia: väärä määrä tai väärä tuoksu. Oikeassa ollut saa koko pinon, väärässä ollut nostaa kaksi korttia.",
		"Käsi tyhjäksi ilman kiinnijäämistä: kultainen kauha ja 10 pistettä. Toinen kauha voittaa pelin heti.",
	],
	rules: {
		title: "Näin saunotaan",
		steps: [
			"Jokainen saa kuusi korttia. Vuorollasi pelaat yhden kortin nurin päin kiukaalle ja väität sen tuoksun ja määrän, tai passaat ja nostat yhden kortin. Väitteen ei tarvitse olla totta.",
			"Uusi pino alkaa väitteestä 1, 2 tai 3 missä tahansa tuoksussa. Seuraavan väitteen on oltava suurempi määrä samaa tuoksua. Kympin jälkeen tulee taas 1, 2 tai 3 samaa tuoksua.",
			"Kuka tahansa muu saa epäillä päällimmäistä korttia, myös passin jälkeen. Sano, kumpi on väärin: määrä vai tuoksu. Vain se tarkistetaan.",
			"Epäilyn voittaja saa pinon kortit pisteiksi. Häviäjä nostaa kaksi korttia ja aloittaa uuden pinon. Jokaisen kortin jälkeen on kolmen sekunnin tauko, jotta kaikki ehtivät epäillä. Kaksin pelatessa taukoa ei ole.",
			"Kun joku pelaa viimeisen korttinsa, muut päättävät ensin, epäilevätkö he sitä. Jos kukaan ei epäile tai epäilijä on väärässä, pelaaja saa kultaisen kauhan ja kuusi uutta korttia.",
			"Peli päättyy, kun joku saa toisen kauhansa, kun kolmas kauha jaetaan tai kun halot loppuvat ja kiuas sammuu.",
			"Kaksi kauhaa voittaa suoraan. Muuten lasketaan pisteet: voitettu kortti 1, kauha 10 ja jokainen käteen jäänyt kortti −1. Tasapelissä voitto jaetaan.",
		],
		wilds: "Erikoiskortit",
		anySuit: "Tuoksusekoitus on mitä tahansa tuoksua, mutta sen määrä on aina väärä.",
		anyRank: "Pohjaton kiulu on mikä tahansa määrä, mutta sen tuoksu on aina väärä.",
	},
	suit: SUIT,
	anySuitShort: "kaikki",
	claim: claimText,
	card: cardText,
	cards,
	names,
	table: {
		players: "Saunojat",
		logs: "Halkoja jäljellä",
		logsLeft: (left: number): string => left === 1 ? "1 halko jäljellä" : `${left} halkoa jäljellä`,
		logsHint: "Kun halot loppuvat, kiuas sammuu ja peli päättyy.",
		trophiesLeft: (left: number): string => `Kultaisia kauhoja jaossa: ${left}`,
		turnOf: (name: string): string => `Vuorossa: ${name}`,
		yourTurn: "Sinun vuorosi",
		waitsFor: (list: readonly string[]): string => `Odotetaan vastausta: ${names(list)}`,
		watching: "Katsot peliä lauteiden alta.",
		emptyPile: "Kiuas odottaa",
		emptyHint: "Uusi pino alkaa väitteestä 1–3.",
		pileCount: (count: number): string => count === 1 ? "Pinossa 1 kortti" : `Pinossa ${count} korttia`,
		claims: (name: string): string => `${name} väittää`,
		lastCard: "Viimeinen kortti!",
		settled: "Tätä korttia ei voi enää epäillä.",
		earlier: "Aiemmat väitteet",
		doubt: "Epäile korttia",
		wrong: { rank: "Väärä määrä!", suit: "Väärä tuoksu!" } satisfies Record<Trait, string>,
		letBe: "Annan olla",
		letBeDone: "Annoit kortin olla. Odotetaan muita.",
		lastQuestion: (name: string): string => `${name} heitti viimeisen korttinsa. Epäiletkö?`,
		pause: (seconds: number): string => `Epäilyaikaa ${seconds} s`,
		hand: "Korttisi",
		pickCard: "Valitse kortti ja päätä, mitä väität sen olevan.",
		pickSuit: "Tuoksu",
		pickRank: "Määrä",
		play: (claim: string): string => `Heitä ja väitä: ${claim}`,
		playNothing: "Heitä kiukaalle",
		pass: "Passaa ja nosta kortti",
		truth: { true: "Väite on totta.", rank: "Valehtelet määrästä.", suit: "Valehtelet tuoksusta.", both: "Valehtelet kaikesta." },
		handCount: (count: number): string => `${cards(count)} kädessä`,
		wonCount: (count: number): string => `${cards(count)} voitettu`,
		trophyCount: (count: number): string => count === 1 ? "1 kultainen kauha" : `${count} kultaista kauhaa`,
		score: (score: number): string => `${score < 0 ? `−${-score}` : score} p`,
		answered: "Antoi olla",
		thinking: "Miettii",
		offline: "Yhteys poikki",
		removed: "Poissa",
		skip: "Ohita vuoro",
		skipConfirm: (name: string): string => `Ohitetaanko pelaajan ${name} vuoro?`,
		remove: (name: string): string => `Poista ${name}`,
		removeConfirm: (name: string): string => `Poistetaanko ${name} pelistä? Pelaajan kortit ja pisteet jäävät pois laskuista.`,
		journal: "Lauteiden juorut",
	},
	reveal: {
		title: (name: string, trait: Trait): string => `${name}: ”${trait === "rank" ? "Väärä määrä!" : "Väärä tuoksu!"}”`,
		was: (card: string, claim: string): string => `Väite oli ${claim}. Kortti on ${card}.`,
		caught: (liar: string): string => `${liar} jäi kiinni!`,
		honest: (name: string, trait: Trait): string => `${trait === "rank" ? "Määrä" : "Tuoksu"} piti paikkansa. ${name} selvisi!`,
		result: (winner: string, count: number, loser: string, drew: number): string => `${winner} saa ${cardsObject(count)}. ${loser} ${drew > 0 ? `nostaa ${cardsObject(drew)}` : "ei enää nosta"}.`,
	},
	end: {
		winner: (name: string): string => `${name} on löylymestari!`,
		shared: (list: string): string => `${list} jakavat voiton!`,
		noWinner: "Löylyt jäivät kesken. Kukaan ei voittanut.",
		reason: {
			stove: "Halot loppuivat ja kiuas sammui.", trophies: "Viimeinenkin kauha jaettiin.", champion: "Toinen kultainen kauha voitti pelin suoraan.",
			"ended-by-host": "Isäntä keskeytti pelin.", "too-few-players": "Saunojia ei ollut enää tarpeeksi."
		},
		player: "Saunoja", won: "Kortit", trophies: "Kauhat", hand: "Käsi", total: "Yhteensä",
		rematch: "Uudet löylyt",
		lobby: "Takaisin pukuhuoneeseen",
		waitHost: "Isäntä päättää, heitetäänkö vielä lisää.",
	},
	events: {
		start: (name: string): string => `${name} aloittaa.`,
		play: (name: string, claim: string, last: boolean): string => `${name} väittää: ${claim}.${last ? " Viimeinen kortti!" : ""}`,
		pass: (name: string): string => `${name} passasi ja nosti kortin.`,
		skip: (name: string): string => `${name} ohitettiin.`,
		accept: (name: string): string => `${name} antoi kortin olla.`,
		challenge: (name: string, target: string, trait: Trait, card: string, winner: string, count: number): string => `${name} epäili ${trait === "rank" ? "määrää" : "tuoksua"}. ${target} pelasi kortin ${card}. ${winner} sai ${cardsObject(count)}.`,
		trophy: (name: string): string => `${name} sai kultaisen kauhan!`,
		removed: (name: string): string => `${name} poistui saunasta.`,
	},
} as const;
