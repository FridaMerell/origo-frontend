"use client"

import { useEffect, useRef, useState } from "react"
import type { MeteorShower } from "@/app/lib/dal/caelus"
import { UPPSALA } from "@/app/caelus/ui/SkyChart"
import { type DeepSkyRow } from "@/app/caelus/ui/sky/deep-sky"
import { prepareMilkyWay, type MilkyWayData } from "@/app/caelus/ui/sky/milky-way"
import { drawScene } from "@/app/caelus/ui/sky/render"
import { buildScene } from "@/app/caelus/ui/sky/scene"
import type { Catalogue } from "@/app/caelus/ui/sky/types"
import { START_VIEW } from "@/app/caelus/ui/sky/view"

// Filerna i public/caelus/data/, som kartan i appen läser.
const load = (name: string) =>
	fetch(`/caelus/data/${name}`).then(response => (response.ok ? response.json() : Promise.reject()))

type Sky = { catalogue: Catalogue; milkyWay: MilkyWayData | null; deepSky: DeepSkyRow[] }

/**
 * Caelus stjärnkarta som stillbild: himlen över appens standardplats Uppsala vid en fast
 * tidpunkt, ritad med appens egen scen och ritkod. Moln och norrsken är livedata och tas inte med.
 */
export default function SkyView({ time, meteorShowers }: { time: string; meteorShowers: MeteorShower[] }) {
	const wrapper = useRef<HTMLDivElement>(null)
	const canvas = useRef<HTMLCanvasElement>(null)
	const [sky, setSky] = useState<Sky | null>(null)

	useEffect(() => {
		Promise.all([
			load("stars.json"),
			load("constellations.json"),
			load("norse.json"),
			load("mw.json").catch(() => null),
			load("deep-sky.json").catch(() => []),
		])
			.then(([stars, constellations, norse, milkyWay, deepSky]) =>
				setSky({
					catalogue: { stars: stars.stars, constellations: constellations.constellations, norse },
					milkyWay: milkyWay ? prepareMilkyWay(milkyWay) : null,
					deepSky,
				}),
			)
			.catch(error => console.error("Stjärnkartan kunde inte ritas", error))
	}, [])

	useEffect(() => {
		const box = wrapper.current
		const target = canvas.current
		if (!sky || !box || !target) return
		const scene = buildScene(new Date(time), UPPSALA, "swedish", sky.catalogue, null, sky.milkyWay, null, meteorShowers, sky.deepSky)
		const draw = () =>
			drawScene(target, {
				scene,
				view: { ...START_VIEW },
				width: box.clientWidth,
				height: box.clientHeight,
				intro: 1,
				figureIntro: 1,
				levels: new Map(),
				outgoing: null,
				marks: [],
				art: new Map(),
				artShown: false,
				figureNames: true,
				planetFocus: 0,
				auroraFocus: 0,
				deepSkyFocus: 0,
				cloudsShown: 0,
				meteorsShown: 0,
				lifted: 0,
				moving: false,
				guide: null,
			})
		draw()
		const observer = new ResizeObserver(draw)
		observer.observe(box)
		return () => observer.disconnect()
	}, [sky, time, meteorShowers])

	return (
		<div ref={wrapper} className='relative aspect-square w-full overflow-hidden'>
			<canvas
				ref={canvas}
				role='img'
				aria-label='Stjärnhimlen över Uppsala mot söder, med de svenska namnen på stjärnbilderna.'
				className='absolute inset-0 size-full text-text'
			/>
		</div>
	)
}
