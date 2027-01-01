import type { Metadata } from "next"
import AppAbout from "../app-about"
import { pageMetadata } from "@/app/components/ui/JsonLd"
import icon from "../../tempus/icon.png"
import RegisterFigure from "./register-figure"
import SeasonFigure from "./season-figure"
import SonogramFigure from "./sonogram-figure"

const intro = "Tempus är för den som letar arter i Sverige: vad det är säsong för just nu, var det är värt att stanna, vad man har sett och hört, och hur ovanligt det egentligen var."

const title = "Tempus – säsongsöversikt för arter och naturobservationer | Fåvitsko"

export const metadata: Metadata = {
	title,
	description: intro,
	...pageMetadata({ path: "/om/tempus", title, description: intro }),
}

export default function TempusAboutPage() {
	return (
		<AppAbout
			id='tempus'
			name='Tempus'
			icon={icon}
			intro={intro}
			presentation={[
				"Allt utgår från ett område som väljs i menyn: ett län, ett landskap, ett eget område eller hela Sverige. Säsonger, listor och förslag gäller sedan det området på varje sida.",
			]}
			features={[
				{
					heading: "Säsongsöversikt för arter",
					paragraphs: [
						"Startsidan visar vilka arter som är i säsong i området och vilka som är på väg in eller ut inom 21 dagar. Listan kan visa de arter du följer, de mest intressanta eller en landskapstyp.",
						"Under Nära dig rankas lokaler i närheten efter artrikedom, ovanliga arter och färska fynd, inte efter antalet rapporter.",
					],
					figure: <RegisterFigure />,
				},
				{
					heading: "Säsong för en egen artlista",
					paragraphs: [
						"En CSV med artnamn eller taxon-id visar vilka av arterna som är i säsong, har topp eller är utanför säsong i området, och kan sparas som en checklista.",
					],
				},
				{
					heading: "Arter och taxonomier",
					paragraphs: [
						"Arterna är ordnade i kategorier, var och en med en sökbar artlista. En artsida har aktivitetskurvan, fynden på en Sverigekarta, foton, observationer, ljud med sonogram, rödlistestatus och artfakta. Saknade arter läggs till direkt från Artdatabanken.",
					],
				},
				{
					heading: "Följa arter",
					paragraphs: [
						"Den som följer en art får en påminnelse på söndagen en till två veckor innan säsongen börjar, och ett besked på morgonen när arten får årets första fynd i Artportalen.",
					],
				},
				{
					heading: "Observationer och snabbobservation",
					paragraphs: [
						"Observationer registreras en eller flera arter i taget, med livsstadium, plats och foton. Snabbobservationen öppnas med Ctrl+mellanslag eller genom att släppa en bild i Tempus, och tid och plats tas ur bildens EXIF-uppgifter.",
					],
				},
				{
					heading: "Ljudklipp och sonogram",
					paragraphs: [
						"Ljudbanken samlar allas ljudklipp, och ett klipp kan artbestämmas i efterhand och bli en observation. I Jämför ljud läggs inspelningar av flera arter ovanpå eller bredvid varandra, och en egen ljudfil lämnar aldrig webbläsaren.",
					],
				},
				{
					heading: "BirdNET: fågelsång i realtid",
					paragraphs: [
						"BirdNET-enheter i fält artbestämmer fågelsång, och fynden syns live i Tempus per art. En enhet kan kopplas till ett hus i Verso.",
					],
				},
				{
					heading: "Checklistor som bockar av sig själva",
					paragraphs: [
						"Checklistor skapas för hand, ur en artkategori eller från en CSV, och kan gälla ett datumspann, ett område eller en plats. Arter bockas av när en observation som stämmer kommer in.",
					],
				},
				{
					heading: "Platser med karta i jordeboksstil",
					paragraphs: [
						"En plats ritas på kartan och får en egen karta i stil med en gammal jordebok, med marktäcke, vatten, vägar och byggnader. En yta visar markslaget och arean i hektar och i gamla mått som tunnland.",
					],
				},
				{
					heading: "Ruttplanering med stoppställen",
					paragraphs: [
						"En bilresa planeras med start, mål och mellanstopp, och Tempus föreslår stoppställen utmed vägen. Varje stopp förklarar sig, till exempel \"rödlistad (VU)\" eller \"sedd för 3 dagar sedan\", och rutten kan öppnas i Google Maps.",
					],
				},
				{
					heading: "Profil och årssammanfattning",
					paragraphs: [
						"Profilen visar arter per grupp och år, observationer per månad, de bästa platserna och den sydligaste och nordligaste observationen. Kring nyår finns en årssammanfattning med årets fynd på kartan, foton och årets ovanligaste arter.",
					],
				},
			]}
			tech={[
				{
					heading: "Säsongskurvor ur åtta års fynd",
					paragraphs: [
						"Kurvorna bygger på åtta års fynd ur Artportalen, en per art och område. Rapporter av samma art inom 1 000 meter och 21 dagar räknas som ett fynd, så att hundra skådare vid en raritet inte blir hundra datapunkter. Säsongen är där de mittersta 80 procenten av fynden ligger, och statusen räknas alltid från dagens datum.",
					],
					figure: <SeasonFigure />,
				},
				{
					heading: "Hur ovanlig en art är",
					paragraphs: [
						"Ovanligheten räknas mot artens egen grupp: i hur många rutor arten rapporterats de senaste tre åren, vägt efter hur väl varje ruta är inventerad. Antalet rapporter spelar ingen roll, så en raritet som många åker och tittar på blåser inte upp värdet. Rödlistade arter får ett tillägg, från 0,10 för NT till 0,55 för CR.",
					],
				},
				{
					heading: "Stoppställen längs vägen",
					paragraphs: [
						"Ruttplaneraren delar resan i högst 40 punkter och poängsätter de senaste 30 dagarnas fynd i korridoren efter artrikedom, jämnhet, ovanlighet och färskhet. Artrikedomen delas med roten ur antalet rapporter, så att välbesökta platser inte vinner på mängd, och ett stopp knyts till en namngiven lokal med minst sex arter.",
					],
				},
				{
					heading: "En egen sonogrammotor",
					paragraphs: [
						"Sonogrammen räknas fram med en egen FFT i en Web Worker medan filen laddas ner. Frekvensområdet läggs runt de mittersta 90 procenten av ljudet, så att både en groda och en fladdermus fyller bilden.",
					],
					figure: <SonogramFigure />,
				},
				{
					heading: "Kartblock för hela Sverige",
					paragraphs: [
						"Kartdata delas in i fasta block på ungefär en mil, som hämtas en gång och delas av närliggande platser. En plats laddar bara blocken som syns.",
					],
				},
				{
					heading: "Jordebokskartor och biotopteckningar",
					paragraphs: [
						"Platsernas kartor ritas med MapLibre GL utan bakgrundskarta, med handritade texturer, ur Lantmäteriets marktäcke och vatten, Trafikverkets vägar och OpenStreetMaps byggnader. Biotopteckningarna kommer från en egen generator som ritar landskap ur brus och höjdkurvor.",
					],
				},
				{
					heading: "Platser och foton",
					paragraphs: [
						"Platser ritas på Google Maps, och figurer som korsar sig själva stoppas med Turf. Tid och plats läses ur fotonas EXIF-uppgifter med exifr, och bilderna komprimeras i webbläsaren en i taget.",
					],
				},
			]}
			sources={[
				{ name: "SLU Artdatabanken", href: "https://www.artdatabanken.se", note: "Fynd ur Artportalen, taxonomi ur Dyntaxa, och rödlista, artfakta, landskapstyper och biotoper ur Artfakta" },
				{ name: "xeno-canto", href: "https://xeno-canto.org", note: "Ljudinspelningar per art, alltid med inspelare och Creative Commons-licens" },
				{ name: "BirdNET", href: "https://github.com/kahst/BirdNET-Analyzer", note: "Artbestämning av fågelsång i enheterna ute i fält" },
				{ name: "Lantmäteriet", href: "https://www.lantmateriet.se", note: "Marktäcke, våtmark, sjöar, vattendrag och kustlinje för platsernas kartor" },
				{ name: "Trafikverket, NVDB", href: "https://api.trafikinfo.trafikverket.se", note: "Vägar och vägnummer" },
				{ name: "OpenStreetMap", href: "https://www.openstreetmap.org", note: "Byggnader för platsernas kartor. © OpenStreetMaps bidragsgivare, ODbL" },
				{ name: "Google Maps", href: "https://www.google.com/maps", note: "Körväg, adressökning och att rita platser" },
				{ name: "Natural Earth", href: "https://www.naturalearthdata.com", note: "Sveriges kontur, vald för att vikar och inlopp finns kvar. Public domain" },
			]}
		/>
	)
}
