import type { Metadata } from "next"
import AppAbout from "../app-about"
import icon from "../../caelus/icon.png"

const intro = "Caelus är en stjärnkarta över himlen där du står, med svar på om det lönar sig att gå ut i kväll."

export const metadata: Metadata = {
	title: "Om Caelus – en del av Fåvitsko",
	description: intro,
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
						"Stjärnbilderna finns som nordisk, svensk, latinsk och grekisk himmel, och alla IAU:s 88 stjärnbilder har svenska namn. Hevelius gravyrer från 1690 kan läggas över kartan, och Messiers galaxer och nebulosor ritas i sin verkliga storlek och lutning. Runt horisonten ligger en kalenderskiva där datum och klockslag kan vridas.",
						"På en telefon kan du hålla upp skärmen mot himlen och se vad du pekar på.",
					],
				},
				{
					heading: "I kväll: när är det mörkast och klarast",
					paragraphs: [
						"Kvällspanelen går igenom natten i kvartssteg och hittar den mörkaste och bästa tiden, utifrån solens höjd, månskenet och molnen. Förutsättningarna sammanfattas i fyra steg, från mycket goda till dåliga.",
					],
				},
				{
					heading: "Norrsken och moln",
					paragraphs: [
						"Kp-index visas uppmätt och som prognos, och Caelus säger om norrskenet syns där du står och hur högt upp. Molnigheten kommer från SMHI och glider mjukt mellan prognossteg när du vrider tiden.",
					],
				},
				{
					heading: "Meteorregn och himlahändelser",
					paragraphs: [
						"Meteorregnen visas med radiant och aktivitet, och meteorer faller över kartan när ett regn är aktivt. Händelselistan tar upp dagjämningar, solstånd, supermånar, blå månar, förmörkelser som syns från platsen, planeternas oppositioner och Merkurius och Venus största elongation.",
					],
				},
				{
					heading: "Månfoto",
					paragraphs: [
						"Månfoto visar de kommande 30 dagarnas månuppgångar och månnedgångar med riktning och hur mycket av månen som är upplyst, och markerar när månen står vid horisonten i gyllene eller blå timme.",
					],
				},
				{
					heading: "Frågespel om stjärnbilderna",
					paragraphs: [
						"Frågespelet har tre sätt att spela: känna igen en figur, peka ut den på himlen eller välja rätt bild. Det går att öva på det som syns nu, det som syns från platsen eller djurkretsens tolv stjärnbilder.",
					],
				},
			]}
			tech={[
				{
					heading: "Himlakroppar räknade på plats",
					paragraphs: [
						"Solens, månens och planeternas lägen och alla händelser räknas fram med Astronomy Engine, samma bibliotek i webben och i API:et, för den plats där du står. Förmörkelser tas bara med om de syns därifrån. En supermåne är en fullmåne närmare än 360 000 km och en blå måne den andra fullmånen i samma kalendermånad. Himlen ritas i stereografisk projektion med d3-geo och vrids och zoomas med d3-zoom.",
					],
				},
				{
					heading: "Meteorregn ur IMO:s årliga lista",
					paragraphs: [
						"IMO ger bara ut sin lista över meteorregn som en årlig PDF, så Caelus läser tabellen direkt ur PDF:en. Radianten flyttas dag för dag enligt den lösning i IAU:s databas som har flest meteorer bakom sig. Det antal man faktiskt kan se är ZHR gånger sinus för radiantens höjd, och bara när solen står under −6°. Meteorerna på kartan kommer tätare än i verkligheten men i rätt proportion, ungefär en varannan sekund vid geminidernas topp.",
					],
				},
				{
					heading: "En modell för norrskensovalen",
					paragraphs: [
						"Norrskenet är en modell och ingen gräns i Kp. Ovalens södra kant ligger vid 66,5° geomagnetisk latitud vid Kp 0 och flyttas 2,05° söderut per steg. Med den geomagnetiska polen enligt IGRF 2025 och ljuset 110–200 km upp räknas det ut hur högt över horisonten norrskenet syns, grad för grad i väderstreck.",
					],
				},
				{
					heading: "Telefonen som kikare",
					paragraphs: [
						"Live-läget läser telefonens kompass och lutning, räknar ut vart kameran pekar och rättar för hur skärmen är vriden. Mätvärdena jämnas ut så att kartan inte darrar.",
					],
				},
				{
					heading: "Frågespel som inte avslöjar svaret",
					paragraphs: [
						"I frågespelet tas de felaktiga svaren från de fyra närmaste stjärnbilderna, så att läget på himlen inte avslöjar svaret.",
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
