import type { Edge, Node } from "@xyflow/react"
import { graphToMermaid } from "@/app/flux/documents/flow-mermaid"

/**
 * Ett flödesschema i Flux och texten det sparas som. Rutorna ritas med editorns
 * former och färger; texten är graphToMermaid för samma graf, med grafen själv
 * inbäddad på första raden.
 */

const nodes: Node[] = [
	{ id: "ny", type: "shape", position: { x: 105, y: 10 }, data: { label: "Nytt beroende", shape: "terminal" } },
	{ id: "krav", type: "shape", position: { x: 100, y: 72 }, data: { label: "Cirkulärt?", shape: "decision" } },
	{ id: "spara", type: "shape", position: { x: 25, y: 192 }, data: { label: "Sparas", shape: "process" } },
	{ id: "stopp", type: "shape", position: { x: 225, y: 192 }, data: { label: "Stoppas", shape: "process" } },
]
const edges: Edge[] = [
	{ id: "ny-krav", source: "ny", target: "krav", type: "labeled" },
	{ id: "krav-spara", source: "krav", target: "spara", type: "labeled", label: "nej" },
	{ id: "krav-stopp", source: "krav", target: "stopp", type: "labeled", label: "ja" },
]

// Den inbäddade grafen är en lång rad JSON; den visas förkortad.
const [embedded, ...body] = graphToMermaid({ nodes, edges }).split("\n")
const EMBED_SHOWN = 22

const NODE = { fill: "var(--surface)", stroke: "var(--border-strong)", strokeWidth: 1 }
const EDGE = { stroke: "var(--link)", strokeWidth: 1.5, fill: "none" }

// Pilspetsen ritas vid varje kant i stället för som <marker>: figuren finns två gånger
// på sidan (en dold i smalt läge), och ett delat marker-id pekar då på den dolda.
function Arrow({ x, y }: { x: number; y: number }) {
	return <path d={`M${x - 4} ${y - 7} L${x} ${y} L${x + 4} ${y - 7}z`} fill='var(--link)' />
}

function Label({ x, y, text }: { x: number; y: number; text: string }) {
	return (
		<text x={x} y={y + 4} fontSize={12} fill='var(--text)' textAnchor='middle'>
			{text}
		</text>
	)
}

function EdgeLabel({ x, y, text }: { x: number; y: number; text: string }) {
	return (
		<g>
			<rect x={x - 14} y={y - 9} width={28} height={18} rx={4} fill='var(--surface)' />
			<text x={x} y={y + 4} fontSize={11} fill='var(--text-muted)' textAnchor='middle'>
				{text}
			</text>
		</g>
	)
}

export default function DiagramFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div data-theme='flux' data-mode='light' className='grid gap-3 rounded-2xl border border-border bg-bg p-3 font-body text-text sm:grid-cols-2'>
				<div className='flex items-center rounded-lg border border-border bg-surface p-2'>
					<svg viewBox='0 0 360 190' role='img' aria-label='Flödesschema: ett nytt beroende sparas, eller stoppas om det blir cirkulärt' className='block w-full'>
						<path d='M180 38 V50' {...EDGE} />
						<path d='M80 80 V144' {...EDGE} />
						<path d='M280 80 V144' {...EDGE} />
						<path d='M80 80 H120' {...EDGE} />
						<path d='M240 80 H280' {...EDGE} />
						<Arrow x={180} y={56} />
						<Arrow x={80} y={150} />
						<Arrow x={280} y={150} />
						<EdgeLabel x={80} y={116} text='nej' />
						<EdgeLabel x={280} y={116} text='ja' />

						<rect x={110} y={8} width={140} height={30} rx={15} {...NODE} />
						<Label x={180} y={23} text='Nytt beroende' />

						<polygon points='180,56 240,80 180,104 120,80' fill='var(--accent-wash)' stroke='var(--border-strong)' />
						<Label x={180} y={80} text='Cirkulärt?' />

						<rect x={25} y={150} width={110} height={32} rx={6} {...NODE} />
						<Label x={80} y={166} text='Sparas' />

						<rect x={225} y={150} width={110} height={32} rx={6} {...NODE} />
						<Label x={280} y={166} text='Stoppas' />
					</svg>
				</div>
				<pre className='overflow-x-auto rounded-lg border border-border bg-surface-2 px-3 py-2.5 font-mono text-[11px] leading-[17px] text-text'>
					<span className='text-text-faint'>{embedded.slice(0, EMBED_SHOWN)}…</span>
					{"\n" + body.join("\n")}
				</pre>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Schemat och texten det sparas som. Första raden, förkortad, är grafen.
			</figcaption>
		</figure>
	)
}
