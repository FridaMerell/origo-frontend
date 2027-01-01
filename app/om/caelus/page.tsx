import type { Metadata } from "next"
import AppAbout from "../app-about"
import { pageMetadata } from "@/app/components/ui/JsonLd"
import icon from "../../caelus/icon.png"
import EventsFigure from "./events-figure"
import MoonFigure from "./moon-figure"
import SkyFigure from "./sky-figure"

const intro = "Caelus är en stjärnkarta över himlen där du står, med svar på om det lönar sig att gå ut i kväll."

const title = "Caelus – en interaktiv stjärnkarta | Fåvitsko"

export const metadata: Metadata = {
	title,
	description: intro,
	...pageMetadata({ path: "/om/caelus", title, description: intro }),
}

export default function CaelusAboutPage() {
	return (
		<AppAbout
			id='caelus'
			name='Caelus'
			icon={icon}
			intro={intro}
			presentation={[
				"Fokus är himlen, eftersom det är så ont om fjärilar och fåglar vintertid.",
			]}
			features={[
				{
					heading: "Stjärnkarta i fyra kulturer",
					paragraphs: [
						"Stjärnbilderna finns som nordisk, svensk, latinsk och grekisk himmel, och alla IAU:s 88 har svenska namn. Hevelius gravyrer från 1690 kan läggas över kartan, och Messiers galaxer och nebulosor ritas i verklig storlek och lutning. Runt horisonten ligger en kalenderskiva där datum och klockslag kan vridas.",
						"På en telefon kan du hålla upp skärmen mot himlen och se vad du pekar på.",
					],
					figure: <SkyFigure />,
				},
				{
					heading: "I kväll: när är det mörkast och klarast",
					paragraphs: [
						"Kvällspanelen går igenom natten i kvartssteg och hittar den mörkaste och bästa tiden utifrån solens höjd, månskenet och molnen, i fyra steg från mycket goda till dåliga.",
					],
				},
				{
					heading: "Norrsken och moln",
					paragraphs: [
						"Kp-index visas uppmätt och som prognos, och Caelus säger om norrskenet syns där du står och hur högt upp. Molnigheten kommer från SMHI.",
					],
				},
				{
					heading: "Meteorregn och himlahändelser",
					paragraphs: [
						"Meteorregnen visas med radiant och aktivitet, och meteorer faller över kartan när ett regn pågår. Händelselistan tar upp dagjämningar, solstånd, supermånar, blå månar, förmörkelser som syns från platsen, oppositioner och Merkurius och Venus största elongation.",
					],
					figure: <EventsFigure />,
				},
				{
					heading: "Månfoto",
					paragraphs: [
						"Månfoto visar de kommande 30 dagarnas månuppgångar och månnedgångar med riktning och hur mycket som är upplyst, och markerar när månen står vid horisonten i gyllene eller blå timme.",
					],
				},
				{
					heading: "Frågespel om stjärnbilderna",
					paragraphs: [
						"Frågespelet har tre sätt att spela: känna igen en figur, peka ut den på himlen eller välja rätt bild, med det som syns nu, det som syns från platsen eller djurkretsen.",
					],
				},
			]}
			tech={[
				{
					heading: "Himlakroppar räknade på plats",
					paragraphs: [
						"Solens, månens och planeternas lägen och alla händelser räknas med Astronomy Engine, samma bibliotek i webben och i API:et. En supermåne är en fullmåne närmare än 360 000 km och en blå måne den andra fullmånen i samma månad. Himlen ritas i stereografisk projektion med d3-geo och vrids och zoomas med d3-zoom.",
					],
					figure: <MoonFigure />,
				},
				{
					heading: "Meteorregn ur IMO:s årliga lista",
					paragraphs: [
						"IMO ger bara ut sin lista som en årlig PDF, så Caelus läser tabellen direkt ur den. Radianten flyttas dag för dag enligt IAU:s databas. Antalet man kan se är ZHR gånger sinus för radiantens höjd, och bara när solen står under −6°.",
					],
				},
				{
					heading: "En modell för norrskensovalen",
					paragraphs: [
						"Ovalens södra kant ligger vid 66,5° geomagnetisk latitud vid Kp 0 och flyttas 2,05° söderut per steg. Med polen enligt IGRF 2025 och ljuset 110–200 km upp räknas det ut hur högt norrskenet syns, grad för grad i väderstreck.",
					],
				},
				{
					heading: "Telefonen som kikare",
					paragraphs: [
						"Live-läget läser telefonens kompass och lutning, räknar ut vart kameran pekar och jämnar ut mätvärdena så att kartan inte darrar.",
					],
				},
				{
					heading: "Frågespel som inte avslöjar svaret",
					paragraphs: [
						"De felaktiga svaren tas från de fyra närmaste stjärnbilderna, så att läget på himlen inte avslöjar svaret.",
					],
				},
			]}
			sources={[
				{ name: "HYG Database v4.1", href: "https://www.astronexus.com/projects/hyg", note: "Stjärnor ljusare än magnitud 6,5. David Nash, astronexus. CC BY-SA 4.0" },
				{ name: "d3-celestial", href: "https://github.com/ofrohn/d3-celestial", note: "Stjärnbilder och Vintergatan. Olaf Frohn. BSD-3-Clause" },
				{ name: "Stellarium, nordisk himmel", href: "https://stellarium.org", note: "Den nordiska himlens figurer och namn. Jonas Persson. CC BY-SA" },
				{ name: "Hevelius himmel för Stellarium", href: "https://www.wilmslowastro.com", note: "Gravyrerna ur Firmamentum Sobiescianum, 1690. Mark Crossley" },
				{ name: "OpenNGC", href: "https://github.com/mattiaverga/OpenNGC", note: "Galaxer och nebulosor. Mattia Verga. CC BY-SA 4.0" },
				{ name: "IMO Meteor Shower Calendar", href: "https://www.imo.net/resources/calendar/", note: "Meteorregnens period, topp, radiant, hastighet och ZHR" },
				{ name: "IAU Meteor Data Center", href: "https://www.ta3.sk/IAUC22DB/MDC2022/", note: "Radianternas drift" },
				{ name: "NOAA Space Weather Prediction Center", href: "https://www.swpc.noaa.gov/products/planetary-k-index", note: "Planetärt Kp-index, uppmätt och prognos" },
				{ name: "SMHI öppna data", href: "https://opendata.smhi.se", note: "Molnighet i ett rutnät på 2,5 km, omkring tio dagar framåt. CC BY 4.0" },
			]}
		/>
	)
}
