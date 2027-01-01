import {
	useEffect,
	useRef,
	useState,
	type KeyboardEvent,
	type PointerEvent
} from 'react'
import { ease, magnet, SNAP_MS } from '@/lib/quiz/magnet'

interface Drag {
	id: number
	left: number
	width: number
	origin: number
}

/** Дробная позиция живёт только в интерфейсе. В тест попадает индекс после отпускания. */
export function useMagneticScale(
	last: number,
	selected: number | null,
	onChoose: (index: number) => void
) {
	const drag = useRef<Drag | null>(null)
	const frame = useRef<number | null>(null)
	const [preview, setPreview] = useState<number | null>(null)
	const [thumb, setThumb] = useState<number | null>(null)
	const answer = preview ?? selected
	const position = answer ?? Math.floor(last / 2)
	const clamp = (x: number) => Math.min(last, Math.max(0, x))

	function stop() {
		if (frame.current !== null) cancelAnimationFrame(frame.current)
		frame.current = null
	}
	useEffect(() => stop, [])

	function choose(value: number) {
		const index = Math.round(clamp(value))
		const from = thumb ?? position
		stop()
		setPreview(null)
		onChoose(index)
		if (
			from === index ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			setThumb(null)
			return
		}
		const start = performance.now()
		setThumb(from)
		function settle(now: number) {
			const t = (now - start) / SNAP_MS
			if (t >= 1) {
				frame.current = null
				setThumb(null)
			} else {
				setThumb(from + (index - from) * ease(t))
				frame.current = requestAnimationFrame(settle)
			}
		}
		frame.current = requestAnimationFrame(settle)
	}

	function startDrag(e: PointerEvent<HTMLDivElement>) {
		if (
			!e.isPrimary ||
			e.button !== 0 ||
			drag.current ||
			!(e.target instanceof HTMLInputElement)
		)
			return
		e.preventDefault()
		stop()
		const input = e.target
		input.focus({ preventScroll: true })
		input.setPointerCapture(e.pointerId)
		const box = input.getBoundingClientRect()
		// В CSS высота области захвата равна двум диаметрам бегунка.
		const radius = box.height / 4
		const width = box.width - 2 * radius
		const left = box.left + radius
		const offset = e.clientX - left - (width * input.valueAsNumber) / last
		drag.current = {
			id: e.pointerId,
			origin: e.clientX,
			width,
			left: left + (Math.abs(offset) <= radius ? offset : 0)
		}
	}

	function move(e: PointerEvent<HTMLDivElement>, done: boolean) {
		const g = drag.current
		if (!g || g.id !== e.pointerId) return
		const x = clamp(((e.clientX - g.left) * last) / g.width)
		if (done) {
			drag.current = null
			choose(x)
		} else if (preview !== null || Math.abs(g.origin - e.clientX) > 2) {
			setThumb(magnet(x))
			setPreview(Math.round(x))
		}
	}

	function cancel(e: PointerEvent<HTMLDivElement>) {
		if (drag.current?.id !== e.pointerId) return
		drag.current = null
		setPreview(null)
		setThumb(null)
	}

	function keyDown(e: KeyboardEvent<HTMLDivElement>) {
		if (e.altKey || e.ctrlKey || e.metaKey) return
		const steps: Record<string, number> = {
			Home: 0,
			End: last,
			ArrowLeft: position - 1,
			ArrowDown: position - 1,
			PageDown: position - 1,
			ArrowRight: position + 1,
			ArrowUp: position + 1,
			PageUp: position + 1
		}
		if (Object.hasOwn(steps, e.key)) {
			e.preventDefault()
			choose(steps[e.key])
		} else if (selected === null && (e.key === ' ' || e.key === 'Enter')) {
			e.preventDefault()
			choose(position)
		}
	}

	return {
		answer,
		position,
		choose,
		track: {
			onPointerDownCapture: startDrag,
			onPointerMove: (e: PointerEvent<HTMLDivElement>) => move(e, false),
			onPointerUp: (e: PointerEvent<HTMLDivElement>) => move(e, true),
			onPointerCancel: cancel,
			onLostPointerCapture: cancel,
			onKeyDown: keyDown
		},
		slider: {
			value: thumb ?? position,
			step: thumb === null ? 1 : 0.001,
			onValueChange: (value: number) => {
				// После touchend браузер иногда повторяет change с промежуточной позицией.
				if (!drag.current && frame.current === null) choose(value)
			}
		}
	}
}
