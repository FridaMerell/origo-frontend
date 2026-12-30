import type { Metadata } from "next"
import AppAbout from "../app-about"
import icon from "../../tempus/icon.png"

const intro = "Tempus är för den som letar arter i Sverige: vad det är säsong för just nu, var det är värt att stanna, vad man har sett och hört, och hur ovanligt det egentligen var."

export const metadata: Metadata = {
	title: "Om Tempus – en del av Fåvitsko",
	description: intro,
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
						"Startsidan visar vilka arter som är i säsong i området, vilka som är på väg in eller ut inom 21 dagar och hur många dagar det är kvar, och en artlista där varje rad har årets tolv månader som en aktivitetsremsa. Listan kan läsas som de arter du följer, de mest intressanta eller per landskapstyp.",
						"Under Nära dig rankas namngivna lokaler i närheten efter artrikedom, ovanliga arter och färska fynd, inte efter hur många rapporter de har.",
					],
				},
				{
					heading: "Säsong för en egen artlista",
					paragraphs: [
						"En CSV med svenska namn, vetenskapliga namn eller taxon-id visar vilka av arterna som är i säsong, har topp eller är utanför säsong i området. Listan kan sparas som en checklista.",
					],
				},
				{
					heading: "Arter och taxonomier",
					paragraphs: [
						"Arterna är ordnade i kategorier som fåglar och fjärilar, var och en med en sökbar artlista. En artsida har aktivitetskurvan för området, en Sverigekarta med fynd, landskapstyper och biotoper, allas foton och observationer, ljudinspelningar med sonogram, rödlistestatus och artfakta. Saknade arter kan läggas till direkt från Artdatabanken.",
					],
				},
				{
					heading: "Följa arter",
					paragraphs: [
						"Den som följer en art får en samlad påminnelse på söndagen när säsongen börjar om en till två veckor, och ett besked på morgonen när arten får årets första fynd i Artportalen.",
					],
				},
				{
					heading: "Observationer och snabbobservation",
					paragraphs: [
						"Observationer registreras en eller flera arter i taget, med livsstadium, plats och foton. Snabbobservationen öppnas med Ctrl+mellanslag eller genom att släppa en bild var som helst i Tempus, och tid och plats tas från bildens EXIF-uppgifter. Varje observation kopplas av sig själv till en sparad plats och till alla checklistor den uppfyller.",
					],
				},
				{
					heading: "Ljudklipp och sonogram",
					paragraphs: [
						"Ljudbanken samlar allas ljudklipp, identifierade och oidentifierade. Ett klipp kan laddas upp, artbestämmas i efterhand och bli en observation. I Jämför ljud läggs inspelningar av två eller fler arter ovanpå varandra i olika färger eller bredvid varandra, och en egen ljudfil kan läggas till som aldrig lämnar webbläsaren.",
					],
				},
				{
					heading: "BirdNET: fågelsång i realtid",
					paragraphs: [
						"BirdNET-enheter ute i fält spelar in och artbestämmer fågelsång, och fynden syns live i Tempus, grupperade per art med den högsta säkerheten. En enhet kan kopplas till ett hus i Verso.",
					],
				},
				{
					heading: "Checklistor som bockar av sig själva",
					paragraphs: [
						"Checklistor skapas för hand, ur en artkategori eller från en CSV, och kan gälla ett datumspann, ett område eller en plats. Arter bockas av när en observation som stämmer kommer in, och observationerna syns på en Sverigekarta.",
					],
				},
				{
					heading: "Platser med karta i jordeboksstil",
					paragraphs: [
						"En plats ritas upp på kartan och får en egen karta i stil med en gammal geometrisk jordebok, med marktäcke, vatten, vägar och byggnader. Klickar man på en yta får man markslaget och arean i hektar och i gamla mått som tunnland och öresland. I marginalen står platsens observationer, checklistor och intressanta lokaler i närheten.",
					],
				},
				{
					heading: "Ruttplanering med stoppställen",
					paragraphs: [
						"En bilresa planeras med start, mål, mellanstopp och en sökkorridor. Tempus föreslår stoppställen utmed vägen, och varje stopp förklarar sig, till exempel \"rödlistad (VU)\" eller \"sedd för 3 dagar sedan\". Tidsfönster, antal stopp och längsta omväg går att välja, och rutten kan öppnas i Google Maps.",
					],
				},
				{
					heading: "Profil och årssammanfattning",
					paragraphs: [
						"Profilen visar arter per grupp, år för år, observationer per månad, de bästa platserna och den sydligaste och nordligaste observationen. Kring nyår finns en årssammanfattning att scrolla igenom: årets punkter på Sverigekartan, månader, foton, alla arter i den ordning de sågs och årets ovanligaste fynd.",
					],
				},
			]}
			tech={[
				{
					heading: "Säsongskurvor ur åtta års fynd",
					paragraphs: [
						"Säsongskurvorna bygger på åtta års fynd ur Artportalen, med en egen kurva per art och område. Rapporter av samma art inom 1 000 meter och 21 dagar räknas som ett och samma fynd, så att hundra skådare vid en raritet inte blir hundra datapunkter. Året delas i 52 veckor och jämnas ut runt nyår. Säsongen är det spann där de mittersta 80 procenten av fynden ligger, toppen är veckorna över halva maxvärdet, och kurvans säkerhet växer med antalet år med data upp till fem. Statusen sparas aldrig utan räknas ut från dagens datum.",
					],
				},
				{
					heading: "Hur ovanlig en art är",
					paragraphs: [
						"Hur ovanlig en art är räknas mot dess egen artgrupp. Det som mäts är i hur många rutor arten har rapporterats de senaste tre åren, och varje ruta vägs efter hur väl inventerad den är. Antalet rapporter spelar ingen roll, så en inventering eller en raritet som många åker och tittar på kan inte blåsa upp värdet. Rödlistade arter får ett tillägg, från 0,10 för NT till 0,55 för CR, och tillfälliga eller förrymda arter får inget värde alls.",
					],
				},
				{
					heading: "Stoppställen längs vägen",
					paragraphs: [
						"Rutten ritas och planeras med Google Maps. Ruttplaneraren delar sedan resan i högst 40 punkter och poängsätter fynden inom korridoren de senaste 30 dagarna. Poängen är artrikedom, jämnhet, två gånger ovanlighet och tre gånger färskhet, där färskheten halveras på ungefär en vecka. Artrikedomen delas med roten ur antalet rapporter, så att välbesökta platser nära stan inte vinner på mängd. De bästa sträckorna knyts till namngivna lokaler med minst sex arter, så att ett stopp blir en dammkant och inte en fågelmatare.",
					],
				},
				{
					heading: "En egen sonogrammotor",
					paragraphs: [
						"Sonogrammen räknas fram med en egen FFT i en Web Worker, medan filen fortfarande laddas ner. Frekvensområdet läggs runt de mittersta 90 procenten av ljudet, så att både en groda och en fladdermus fyller bilden, och fladdermössens millisekundkorta pip breddas så att de syns.",
					],
				},
				{
					heading: "Kartblock för hela Sverige",
					paragraphs: [
						"Kartdata för hela Sverige delas in i fasta block på ungefär en mil. Varje block hämtas en gång från alla källor och delas av närliggande platser, så en plats laddar bara blocken som syns, och kartan visar den senaste hela versionen medan ett block uppdateras.",
					],
				},
				{
					heading: "Jordebokskartor och biotopteckningar",
					paragraphs: [
						"Platsernas kartor ritas med MapLibre GL utan bakgrundskarta, med handritade texturer, ur Lantmäteriets marktäcke och vatten, Trafikverkets vägar och OpenStreetMaps byggnader. Biotopteckningarna på startsidan, artsidorna och i årssammanfattningen kommer från en egen generator som ritar landskap ur brus och höjdkurvor och alltid ger samma bild för samma frö.",
					],
				},
				{
					heading: "Platser och foton",
					paragraphs: [
						"Platser ritas på Google Maps med adressökning, och figurer som korsar sig själva stoppas med Turf. Tid och plats läses ur fotonas EXIF-uppgifter med exifr, och bilderna komprimeras i webbläsaren en i taget så att telefonens minne räcker.",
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
				{ name: "Natural Earth", href: "https://www.naturalearthdata.com", note: "Sveriges kontur, vald för att vikar och inlopp finns kvar. Public domain" },			]}
		/>
	)
}
