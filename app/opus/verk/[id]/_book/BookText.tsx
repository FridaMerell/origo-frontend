import { Fragment, memo } from "react"
import type { ReadingUnit } from "@/app/lib/dal/opus"
import ChapterHeading from "../_reader/ChapterHeading"
import { useUnitContent } from "../_text/useUnitContent"

/** En mening i den löpande texten; ord går att markera och annotera som i jämförelsevyn. */
function Sentence({ unit, language, onChanged }: { unit: ReadingUnit; language: string; onChanged: () => void }) {
	const { contentRef, onMouseUp, content, panel } = useUnitContent<HTMLSpanElement>(unit, language, onChanged)
	return (
		<>
			<span ref={contentRef} data-unit={unit.id} onMouseUp={onMouseUp}>
				{content}
			</span>
			{panel}
		</>
	)
}

/** Meningarna samlade i textens egna stycken; ett nytt kapitel börjar alltid ett nytt stycke. */
function paragraphsOf(units: ReadingUnit[]) {
	const paragraphs: ReadingUnit[][] = []
	for (const unit of units) {
		if (paragraphs.length === 0 || unit.starts_paragraph || unit.starts_chapter) paragraphs.push([unit])
		else paragraphs[paragraphs.length - 1].push(unit)
	}
	return paragraphs
}

/** En epubs text börjar ofta med kapitlets egen rubrik; då visas den bara en gång. */
const repeatsHeading = (unit: ReadingUnit) =>
	unit.starts_chapter && unit.content.trim().toLowerCase() === unit.chapter?.label.trim().toLowerCase()

/** Bokens löpande text: kapitelrubriker och stycken, utan rader och verktyg. */
export default memo(function BookText({
	units,
	language,
	onChanged,
}: {
	units: ReadingUnit[]
	language: string
	onChanged: () => void
}) {
	// Vers, och text som lästs in utan stycken, har ett stycke per rad: de skiljs åt med luft i
	// stället för indrag, som annars skulle hamna på varje rad.
	const running = units.some(unit => !unit.starts_paragraph)

	return paragraphsOf(units).map((sentences, index, all) => {
		const [first] = sentences
		const headingOnly = repeatsHeading(first)
		const shown = headingOnly ? sentences.slice(1) : sentences
		const previous = all[index - 1]?.[0]
		const opensText = index === 0 || first.starts_chapter || (previous && repeatsHeading(previous))
		return (
			<Fragment key={first.id}>
				{first.starts_chapter && (
					<div data-unit={headingOnly ? first.id : undefined} className='mb-4 break-inside-avoid break-after-avoid'>
						<ChapterHeading unit={first} />
					</div>
				)}
				{shown.length > 0 && (
					<p className={running ? (opensText ? "" : "indent-6") : "mb-2"}>
						{shown.map(unit => (
							<Fragment key={unit.id}>
								<Sentence unit={unit} language={language} onChanged={onChanged} />{" "}
							</Fragment>
						))}
					</p>
				)}
			</Fragment>
		)
	})
})
