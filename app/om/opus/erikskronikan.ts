import type { ReadingAnnotation, ReadingGloss } from "@/app/lib/dal/opus"

// Erikskrönikans prolog i två utgåvor, som exempel på om-sidan. Texten är avskriven
// rad för rad: Rolf Pippings utgåva efter Projekt Runebergs elektroniska utgåva
// (runeberg.org/erikkron/01.html), och G. E. Klemmings utgåva i Svenska medeltidens
// rim-krönikor 1 (1865), s. 1, efter Internet Archives skanning (SvenskaMedeltidensRim1).
// Klemming har inte Pippings latinska inledningsrad, och på rad 4 läser han "thy" där
// Pipping har "thz".

export const EDITIONS = [
	{ title: "Erikskrönikan, utg. Rolf Pipping", editor: "Pipping", chapter: "Prolog" },
	{
		title: "Svenska medeltidens rim-krönikor, utg. G. E. Klemming 1865",
		editor: "Klemming",
		chapter: "Gamla eller Eriks-krönikan",
	},
]

/** En rad i läsaren: en cell per utgåva, null där utgåvan har en tom cell. */
export const ROWS: (string | null)[][] = [
	["assit ad inceptum sancta maria meum", null],
	["GUd hawe heder äro ok looff", "Gud hawe heder äro ok looff"],
	["han er til alskons dygd vphooff", "han er til alskons dygd vphooff"],
	["all jorderikis frygd ok hymmerikis nade", "all jorderikis frygd ok hymmerikis nade"],
	["thz han er welduger ouer them bade", "thy han er welduger ouer them bade"],
	["at giffwa ok läna hwem han thz an", "at giffwa ok läna hwem han thz an"],
]

const NO_GRAMMAR = {
	grammatical_case: "",
	number: "",
	person: "",
	tense: "",
	mood: "",
	voice: "",
	degree: "",
	definiteness: "",
}

type Entry = ReadingGloss["lexical_entry"]
type Form = NonNullable<ReadingGloss["form"]>

function entry(id: string, lemma: string, part_of_speech: string, translation: string, modern_form: string): Entry {
	return {
		id,
		lemma,
		language: "sv",
		part_of_speech,
		gender: "",
		inflection_data: { modern_form },
		translation,
		definition: "",
		connotations: [],
		connotation_note: "",
		synonyms: [],
		owner: null,
		glossaries: [],
		forms: [],
		can_edit: false,
	} as Entry
}

function form(id: string, text: string, kind: Form["kind"], grammar: Partial<typeof NO_GRAMMAR> = {}): Form {
	return { id, form: text, kind, inflection: "", is_uncertain: false, ...NO_GRAMMAR, ...grammar }
}

const WORDS: { text: string; entry: Entry; form: Form }[] = [
	{
		text: "looff",
		entry: entry("lof", "lof", "substantiv", "lov, beröm", "lov"),
		form: form("looff", "looff", "spelling"),
	},
	{
		text: "hymmerikis",
		entry: entry("himmerike", "himmerike", "substantiv", "himmelriket", "himmelrike"),
		form: form("hymmerikis", "hymmerikis", "inflection", { grammatical_case: "genitive", number: "singular" }),
	},
	{
		text: "giffwa",
		entry: entry("giva", "giva", "verb", "ge", "ge"),
		form: form("giffwa", "giffwa", "spelling"),
	},
]

/** Kända ord i en rad, som läsvyns data har dem: teckenpositioner i radens text. */
export function glossesIn(content: string): ReadingGloss[] {
	return WORDS.flatMap(word => {
		const start = content.indexOf(word.text)
		return start === -1 ? [] : [{ start_offset: start, end_offset: start + word.text.length, lexical_entry: word.entry, form: word.form }]
	})
}

/** Anteckningen på den latinska inledningsraden. */
export function annotationsIn(content: string): ReadingAnnotation[] {
	if (!content.startsWith("assit")) return []
	return [
		{
			id: "assit",
			kind: "definition",
			start_offset: 0,
			end_offset: content.length,
			body: "Latin: ”Må heliga Maria stå bi min början.” Inledningsraden finns i Pippings utgåva men inte i Klemmings.",
			lexical_entry: null,
		},
	]
}
