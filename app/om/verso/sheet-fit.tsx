"use client"

import { useLayoutEffect, useRef, useState, type ReactNode } from "react"

const PX_PER_MM = 96 / 25.4

/** Ett ritningsblad i millimeter, nedskalat så att det fyller sin bredd. */
export default function SheetFit({ widthMm, heightMm, children }: { widthMm: number; heightMm: number; children: ReactNode }) {
	const frame = useRef<HTMLDivElement>(null)
	const [scale, setScale] = useState(0)

	useLayoutEffect(() => {
		const element = frame.current
		if (!element) return
		const measure = () => setScale(element.clientWidth / (widthMm * PX_PER_MM))
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(element)
		return () => observer.disconnect()
	}, [widthMm])

	return (
		<div ref={frame} className='relative w-full overflow-hidden' style={{ aspectRatio: `${widthMm} / ${heightMm}` }}>
			<div className='absolute left-0 top-0 origin-top-left' style={{ transform: `scale(${scale})` }}>
				{children}
			</div>
		</div>
	)
}
