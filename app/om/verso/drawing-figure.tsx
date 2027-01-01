import type { Drawing, DrawingElement, DrawingPage } from "@/app/lib/dal"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import { DrawingSheet, PAPERS } from "@/app/verso/ritningar/print/drawing-sheet"
import { computeArea, formatArea } from "@/app/verso/ritningar/editor/geometry"
import SheetFit from "./sheet-fit"

// En exempelritning, gjord för om-sidan: långsidan mot söder på en stuga, 10 × 2,5 m,
// i centimeter. Väggen är en yta, dörren och de tre fönstren är öppningar, och taket
// ritas som kontur utan roll, så att det inte räknas in i arean.
const ELEMENTS: DrawingElement[] = [
	{ id: "tak", type: "rect", x: -40, y: 0, width: 1080, height: 150 },
	{ id: "vagg", type: "rect", x: 0, y: 150, width: 1000, height: 250, role: "surface" },
	{ id: "dorr", type: "rect", x: 120, y: 200, width: 90, height: 200, role: "opening" },
	{ id: "fonster-1", type: "rect", x: 350, y: 220, width: 100, height: 100, role: "opening" },
	{ id: "fonster-2", type: "rect", x: 550, y: 220, width: 100, height: 100, role: "opening" },
	{ id: "fonster-3", type: "rect", x: 750, y: 220, width: 100, height: 100, role: "opening" },
	{ id: "bredd", type: "dimension", x1: 0, y1: 400, x2: 1000, y2: 400, offset: -50 },
	{ id: "hojd", type: "dimension", x1: 1000, y1: 400, x2: 1000, y2: 150, offset: -60 },
	{ id: "fonsterbredd", type: "dimension", x1: 350, y1: 220, x2: 450, y2: 220, offset: 30 },
]

const DRAWING: Drawing = {
	id: "exempel",
	house: "exempel",
	venture: null,
	author: null,
	name: "Fasader",
	unit: "cm",
	pages: ["soder"],
	created_at: "",
	updated_at: "",
}

const PAGE: DrawingPage = {
	id: "soder",
	drawing: "exempel",
	name: "Fasad mot söder",
	order: 0,
	width: 1200,
	height: 600,
	elements: ELEMENTS,
	area: computeArea(ELEMENTS, "cm"),
	created_at: "",
	updated_at: "",
}

/** Exempelritningen som Verso skriver ut den: ett A4 med skala, skalstock och nettoarea. */
export default function DrawingFigure() {
	const { width, height } = PAPERS.A4
	const area = PAGE.area
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='verso'
				data-mode='light'
				className={`${TENANT_FONTS.verso} rounded-2xl border border-border bg-bg p-3 font-body text-text sm:p-5`}>
				<div className='border border-border'>
					<SheetFit widthMm={width} heightMm={height}>
						<DrawingSheet
							drawing={DRAWING}
							pages={[PAGE]}
							firstNumber={1}
							sheetIndex={1}
							sheetTotal={1}
							houseName='Exempel'
							paper='A4'
							landscape
							perSheet={1}
							date='2027-01-01'
						/>
					</SheetFit>
				</div>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				En exempelritning som Verso skriver ut den. Väggen är {formatArea(area.surface_m2)}, dörren och
				fönstren {formatArea(area.openings_m2)}, och nettoarean blir {formatArea(area.net_m2)}.
			</figcaption>
		</figure>
	)
}
