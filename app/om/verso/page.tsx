import type { Metadata } from "next"
import AppAbout from "../app-about"
import icon from "../../verso/icon.png"

const intro = "Verso är för ett hus eller en sommarstuga som flera delar på: vem som är där när, vad som ska göras, vad det kostar och vad huset har varit med om."

export const metadata: Metadata = {
	title: "Om Verso – en del av Fåvitsko",
	description: intro,
}

export default function VersoAboutPage() {
	return (
		<AppAbout
			id='verso'
			name='Verso'
			icon={icon}
			intro={intro}
			presentation={[
				"Kalendern och uppvärmningen slås på per hus. Allt annat finns alltid: projekt med budget och uppgifter, utgifter, ritningar, bilder och historia.",
			]}
			features={[
				{
					heading: "Besökskalender för delat hus",
					paragraphs: [
						"Besök bokas i en månadskalender där varje vistelse syns som ett band. Den som inte får boka själv skickar en förfrågan som godkänns eller avslås, och när man åker skrivs en utcheckning med anteckningar och filer.",
					],
				},
				{
					heading: "Projekt, uppgifter och ekonomi",
					paragraphs: [
						"Projekt har budget, uppgifter med status och egna uppdateringar. Utgifter registreras med datum och belopp och hör till huset eller till ett projekt, så att man ser vad varje projekt har kostat mot sin budget.",
					],
				},
				{
					heading: "Ritningar med area och utskrift i skala",
					paragraphs: [
						"Planer och fasader ritas med linjer, polygoner, rektanglar, ellipser, måttlinjer, text och noteringar. Ytor och öppningar räknas ut till en nettoarea, och ritningen skrivs ut på A4 eller A3 i skala som en bygghandling.",
					],
				},
				{
					heading: "Bilder före, under och efter",
					paragraphs: [
						"Bilder läggs i album för allmänt, projekt eller historieforskning, och kan taggas och kopplas till ett projekt eller en uppgift. En före-bild kan paras ihop med efter-bilden från samma plats.",
					],
				},
				{
					heading: "Husets historia och släktforskning",
					paragraphs: [
						"Historiedelen är byggd för släktforskning kring ett hus. Datum får vara så exakta som man vet, ner till dag eller bara ett decennium, och tidslinjen skriver \"ca 1920\" eller \"Okänt år\" i stället för att låtsas. Släktträdet utgår från en person och visar tre generationer upp och tre ner. Ett foto kan ha en transkription av texten i bilden, till exempel ett brev, och en ruta visar vad som hände på dagens datum tidigare år.",
					],
				},
				{
					heading: "Historisk karta över platsen",
					paragraphs: [
						"Kartan lägger gamla kartblad och flygbilder över dagens karta, och visar fornlämningar, byggnadsminnen, ortnamn, sägner, kyrkornas historia och museernas foton från socknen.",
					],
				},
				{
					heading: "Väder och uppvärmning",
					paragraphs: [
						"Översikten visar SMHI:s prognos för huset. Uppvärmningen visar inne-, bör- och utetemperatur i en graf med energiförbrukningen under, och en brasa kan markeras som tänd.",
					],
				},
			]}
			tech={[
				{
					heading: "En egen ritningseditor",
					paragraphs: [
						"Ritningseditorn är byggd från grunden, utan ritbibliotek. Ritningarna har mm, cm eller m som enhet och delas upp i blad, till exempel ett per fasad. Punkter fäster mot ett rutnät vars steg alltid är 1, 2 eller 5 gånger en tiopotens, mot andra elements punkter och mot 45°-vinklar. Ändrar man längden på en sida flyttas resten av figuren med, så att de andra sidorna behåller längd och vinkel. Måttlinjer ritas som på en bygghandling, med hjälplinjer och en text som aldrig hamnar upp och ner.",
						"Ytor och öppningar markeras var för sig. Nettoarean är ytorna minus öppningarna, och polygoner räknas med skosnöresformeln. Vid utskrift väljs den minsta standardskala mellan 1:1 och 1:5000 som får plats på ett A4 eller A3, och hela arket får samma skala, skalstock och numrerade vyer.",
					],
				},
				{
					heading: "Gamla kartblad på dagens karta",
					paragraphs: [
						"Den historiska kartan ritas med MapLibre GL. Lantmäteriets gamla kartor finns bara som skannade blad, så de läggs på plats och skärs till kartplattor med Rasterio. Ekonomiska kartan placeras utifrån bladets filnamn, där rutan och kartläggningsåret står kodade. Häradsekonomiska kartan placeras med hörnen ur bladindexet och Generalstabskartan med hörnen på den tryckta ramen. Kartblad ur Riksarkivet sträcks ut där någon har georefererat dem i Allmaps register.",
					],
				},
				{
					heading: "Att hitta det som saknar koordinater",
					paragraphs: [
						"Riksarkivets register över historiska orter går inte att söka på område, så ett område söks i stället ut med koordinaternas inledande siffror och varje träff kontrolleras sedan exakt. Museifoton saknar nästan alltid koordinater, så socknen tas från närmaste fornlämning och socknens foton söks fram på namn och ämnesord.",
					],
				},
				{
					heading: "Uppvärmning som pilotprojekt",
					paragraphs: [
						"Uppvärmningen är ett litet pilotprojekt som kräver rapportering till en ännu ej offentlig sida. Förhoppningsvis kan man en dag få rekommendationer för hur man värmer huset under dessa dyra vargavintrar.",
					],
				},
			]}
			sources={[
				{ name: "Lantmäteriet, historiska kartor", href: "https://www.lantmateriet.se", note: "Häradsekonomiska kartan (1859–1934), Ekonomiska kartan (1935–1978) och Generalstabskartan" },
				{ name: "Lantmäteriet, historiska ortofoton", href: "https://www.lantmateriet.se", note: "Flygbilder från 1960, 1975 och 1993–2005, i svartvitt, färg och infrarött" },
				{ name: "Riksarkivet, TORA", href: "https://data.riksarkivet.se/tora/", note: "Omkring 25 700 historiska orter och kartbladen de finns på" },
				{ name: "Allmaps", href: "https://allmaps.org", note: "Georeferenser som lägger Riksarkivets kartblad på plats" },
				{ name: "Riksantikvarieämbetet, Fornsök", href: "https://www.raa.se", note: "Lämningar med typ, antikvarisk bedömning och när de senast besöktes" },
				{ name: "K-samsök", href: "https://kulturarvsdata.se", note: "Kulturmiljöregistret, Bebyggelseregistret och museernas foton från socknen" },
				{ name: "Isof", href: "https://www.isof.se", note: "Ortnamnsregistrets arkivkort och sägner ur Sägenkartan. CC BY" },
				{ name: "Svenska kyrkan, Kyrkobyggnadsregistret", href: "https://api.svenskakyrkan.se/doc/kyrkobyggnadsregistret/", note: "När kyrkan byggdes, invigdes och renoverades, och vad den är byggd av" },
				{ name: "SMHI öppna data", href: "https://opendata.smhi.se", note: "Väderprognosen för huset. CC BY 4.0" },
				{ name: "OpenFreeMap", href: "https://openfreemap.org", note: "Bakgrundskartan. Kartdata © OpenStreetMaps bidragsgivare, ODbL" },
			]}
		/>
	)
}
