'use client'

import { createSpring } from '@/lib/spring-frames'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Card } from '@/components/gooseui/card'

type Props = {
	href: string
	label: string
	figure: string
	color: string
}

export function CategoryTile({ href, label, figure, color }: Props) {
	const canvas = useRef<HTMLCanvasElement>(null)
	const [hover, setHover] = useState(false)
	const [focus, setFocus] = useState(false)
	const [sprite, setSprite] = useState<HTMLImageElement>()
	const active = hover || focus
	const resume = useRef<(() => void) | null>(null)
	const target = useRef(false)

	useEffect(() => {
		target.current = active
		if (!active || sprite) return
		const image = new window.Image()
		image.onload = () => setSprite(image)
		// Браузеру, который не знает AVIF, отдаём WebP
		image.onerror = () => {
			image.onerror = null
			image.src = `/images/figures/${figure}-spring.webp`
		}
		image.src = `/images/figures/${figure}-spring.avif`
		return () => {
			image.onload = image.onerror = null
		}
	}, [active, figure, sprite])

	useLayoutEffect(() => {
		const ctx = canvas.current?.getContext('2d')
		if (!ctx || !sprite) return
		const spring = createSpring()
		let raf = 0, last = performance.now()
		const tick = (now: number) => {
			const { frame, settled } = spring(target.current, (now - last) / 1000)
			last = now
			const size = 288
			ctx.clearRect(0, 0, size, size)
			ctx.drawImage(
				sprite,
				(frame % 8) * size,
				Math.floor(frame / 8) * size,
				size,
				size,
				0,
				0,
				size,
				size
			)
			raf = settled ? 0 : requestAnimationFrame(tick)
		}
		function wake() {
			if (raf) return
			last = performance.now()
			raf = requestAnimationFrame(tick)
		}
		resume.current = wake
		tick(last)
		return () => {
			cancelAnimationFrame(raf)
			resume.current = null
		}
	}, [sprite])

	useEffect(() => {
		resume.current?.()
	}, [active])

	return (
		<Link
			href={href}
			prefetch={false}
			className='group block cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
			onPointerEnter={event => {
				if (
					event.pointerType !== 'touch' &&
					!matchMedia('(prefers-reduced-motion: reduce)').matches
				)
					setHover(true)
			}}
			onPointerLeave={() => setHover(false)}
			onBlur={() => setFocus(false)}
			onFocus={event => {
				if (
					event.currentTarget.matches(':focus-visible') &&
					!matchMedia('(prefers-reduced-motion: reduce)').matches
				)
					setFocus(true)
			}}
		>
			<Card
				style={{ backgroundColor: color }}
				className='relative aspect-square items-center justify-center overflow-hidden rounded-3xl border-neutral-950 p-0 shadow-none dark:border-border'
			>
				<span data-figure className='relative block size-full'>
					<Image
						src={`/images/figures/${figure}-still.webp`}
						alt=''
						fill
						unoptimized
						draggable={false}
						className={sprite ? 'invisible' : ''}
					/>
					<canvas
						ref={canvas}
						width={288}
						height={288}
						aria-hidden='true'
						className='block size-full'
					/>
				</span>
			</Card>
			<span
				style={{ '--category-color': color } as React.CSSProperties}
				className='relative mt-2 block w-fit font-heading text-base leading-tight font-semibold after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-[var(--category-color)] group-hover:after:scale-x-100 group-focus-visible:after:scale-x-100 motion-safe:after:transition-transform motion-safe:after:duration-300 motion-safe:after:ease-in-out sm:mt-3 sm:text-lg'
			>
				{label}
			</span>
		</Link>
	)
}
