// Nedslaget: a single ring wave that runs out from where the pointer struck a photo and bends the
// image beneath it, like a knock on water. It is an SVG displacement filter: one fixed map of a ring
// is placed over the strike point and scaled up, so the ring grows, while the depth dies away.

const DURATION = 850
// The deepest bend at the start, in px of the photo.
const DEPTH = 26
// The ring's radius in the map, as a share of its half-width, and the width of its crest and trough.
const RING = 0.7
const BAND = 0.12

let mapUrl: string | null = null

/**
 * The displacement map, made once: neutral grey everywhere except a ring of one crest and one trough,
 * whose red and green push the image outwards and inwards along the radius.
 */
export function rippleMap(): string {
	if (mapUrl) return mapUrl
	const size = 256
	const canvas = document.createElement("canvas")
	canvas.width = canvas.height = size
	const context = canvas.getContext("2d")
	if (!context) return ""
	const image = context.createImageData(size, size)
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const u = ((x + 0.5) / size) * 2 - 1
			const v = ((y + 0.5) / size) * 2 - 1
			const r = Math.hypot(u, v)
			const d = (r - RING) / BAND
			const push = Math.sin(d * Math.PI) * Math.exp(-d * d)
			const i = (y * size + x) * 4
			image.data[i] = Math.round(128 + 127 * push * (u / r))
			image.data[i + 1] = Math.round(128 + 127 * push * (v / r))
			image.data[i + 2] = 128
			image.data[i + 3] = 255
		}
	}
	context.putImageData(image, 0, 0)
	mapUrl = canvas.toDataURL()
	return mapUrl
}

// Vilken ruta varje filter går genom just nu, och dess animation.
const running = new Map<string, { frame: HTMLElement; raf: number }>()
let turn = 0

/**
 * Runs the wave on `frame` from the point (`clientX`, `clientY`), through one of the filters in
 * `pool`. The filter is only on the frame while the wave runs, so a photo at rest is drawn
 * untouched. Filtren turas om, så att sidan har ett fast antal i stället för ett per bild; en ruta
 * mitt i en våg börjar om i samma filter, och en annan ruta som filtret lånas från släpper det.
 */
export function strike(frame: HTMLElement, pool: readonly string[], clientX: number, clientY: number) {
	const filterId = [...running].find(([, run]) => run.frame === frame)?.[0] ?? pool[turn++ % pool.length]
	const ring = document.getElementById(`${filterId}-ring`)
	const bend = document.getElementById(`${filterId}-bend`)
	if (!ring || !bend) return
	const previous = running.get(filterId)
	if (previous) {
		cancelAnimationFrame(previous.raf)
		if (previous.frame !== frame) previous.frame.style.filter = ""
	}

	// The page is scaled, so screen px are turned into the frame's own px.
	const rect = frame.getBoundingClientRect()
	const width = frame.offsetWidth
	const height = frame.offsetHeight
	const k = width / rect.width
	const x = Math.max(0, Math.min(width, (clientX - rect.left) * k))
	const y = Math.max(0, Math.min(height, (clientY - rect.top) * k))
	// Far enough for the ring to pass the farthest corner.
	const reach = Math.max(Math.hypot(x, y), Math.hypot(width - x, y), Math.hypot(x, height - y), Math.hypot(width - x, height - y)) + 40

	frame.style.filter = `url(#${filterId})`
	const start = performance.now()
	const step = (now: number) => {
		// The first frame's time can be a little before `start`.
		const t = Math.min(1, Math.max(0, (now - start) / DURATION))
		const radius = reach * (1 - (1 - t) ** 3)
		const side = Math.max(1, (2 * radius) / RING)
		ring.setAttribute("x", String(x - side / 2))
		ring.setAttribute("y", String(y - side / 2))
		ring.setAttribute("width", String(side))
		ring.setAttribute("height", String(side))
		bend.setAttribute("scale", String(DEPTH * (1 - t) ** 1.5))
		if (t < 1) {
			running.set(filterId, { frame, raf: requestAnimationFrame(step) })
		} else {
			running.delete(filterId)
			frame.style.filter = ""
		}
	}
	running.set(filterId, { frame, raf: requestAnimationFrame(step) })
}
