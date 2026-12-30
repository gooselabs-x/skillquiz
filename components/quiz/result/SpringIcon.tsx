'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { createSpring } from '@/lib/spring-frames'

/** The poster stays visible until the first interaction has decoded the sheet. */
export function SpringIcon({
	sheet,
	children
}: {
	sheet: string
	children: ReactNode
}) {
	const layer = useRef<HTMLSpanElement>(null)
	useEffect(() => {
		const node = layer.current!
		const host = node.closest<HTMLElement>('section, label')
		if (!host) return
		const reduced = matchMedia('(prefers-reduced-motion: reduce)')
		const spring = createSpring()
		let sprite: HTMLImageElement | undefined
		let hover = false,
			focus = false,
			ready = false,
			disposed = false
		let raf = 0,
			last = 0,
			timer = 0
		function draw(now: number) {
			const { frame, settled } = spring(hover || focus, (now - last) / 1000)
			last = now
			node.style.backgroundPosition =
				((frame % 8) * 100) / 7 + '% ' + (Math.floor(frame / 8) * 100) / 7 + '%'
			raf = settled ? 0 : requestAnimationFrame(draw)
		}
		function wake() {
			if (reduced.matches || raf) return
			if (ready) {
				last = performance.now()
				draw(last)
			} else if (!sprite && (hover || focus)) {
				const image = new Image()
				sprite = image
				image.onload = () => {
					if (disposed || reduced.matches) return
					node.style.backgroundImage = 'url("' + sheet + '")'
					node.dataset.ready = 'true'
					ready = true
					wake()
				}
				image.onerror = () => {
					sprite = undefined
				}
				image.src = sheet
			}
		}
		function enter(e: PointerEvent) {
			if (e.pointerType === 'touch') return
			hover = true
			wake()
		}
		function leave(e: PointerEvent) {
			if (e.pointerType === 'touch') return
			hover = false
			wake()
		}
		function touch(e: PointerEvent) {
			if (e.pointerType !== 'touch') return
			hover = true
			wake()
			clearTimeout(timer)
			timer = window.setTimeout(() => {
				hover = false
				wake()
			}, 760)
		}
		function onFocus(e: FocusEvent) {
			focus = e.target instanceof Element && e.target.matches(':focus-visible')
			wake()
		}
		function blur() {
			focus = false
			wake()
		}
		function reset() {
			cancelAnimationFrame(raf)
			raf = 0
			ready = false
			if (sprite) sprite.onload = sprite.onerror = null
			sprite = undefined
			node.style.backgroundImage = ''
			delete node.dataset.ready
		}
		reduced.addEventListener('change', reset)
		host.addEventListener('pointerenter', enter)
		host.addEventListener('pointerleave', leave)
		host.addEventListener('pointerup', touch)
		host.addEventListener('focusin', onFocus)
		host.addEventListener('focusout', blur)
		return () => {
			disposed = true
			reset()
			clearTimeout(timer)
			reduced.removeEventListener('change', reset)
			host.removeEventListener('pointerenter', enter)
			host.removeEventListener('pointerleave', leave)
			host.removeEventListener('pointerup', touch)
			host.removeEventListener('focusin', onFocus)
			host.removeEventListener('focusout', blur)
		}
	}, [sheet])
	return (
		<span
			ref={layer}
			aria-hidden='true'
			className='spring-icon block size-full bg-no-repeat data-[ready]:[&>img]:invisible'
			style={{ backgroundSize: '800% 800%' }}
		>
			{children}
		</span>
	)
}
