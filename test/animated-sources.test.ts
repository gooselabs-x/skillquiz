import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { AnimatedSources } from '@/components/global/AnimatedSources'

it('Safari и айфон получают WebP раньше AVIF: анимированный AVIF у них с чёрным фоном', () => {
	const html = renderToStaticMarkup(
		createElement(AnimatedSources, {
			small: '(max-width: 10rem)',
			still: 'still.webp',
			webp: { small: 'small.webp', large: 'large.webp' },
			avif: { small: 'small.avif', large: 'large.avif' }
		})
	)
	const sources = [...html.matchAll(/<source[^>]*>/g)].map(([tag]) => ({
		media: tag.match(/media="([^"]*)"/)?.[1],
		file: tag.match(/srcset="([^"]*)"/i)?.[1]
	}))
	expect(sources).toEqual([
		{ media: '(prefers-reduced-motion: reduce)', file: 'still.webp' },
		{
			media:
				'(max-width: 10rem) and (-webkit-video-playable-inline: 1), (max-width: 10rem) and (-webkit-video-playable-inline: 0)',
			file: 'small.webp'
		},
		{
			media:
				'(-webkit-video-playable-inline: 1), (-webkit-video-playable-inline: 0)',
			file: 'large.webp'
		},
		{ media: '(max-width: 10rem)', file: 'small.avif' },
		{ media: undefined, file: 'large.avif' },
		{ media: '(max-width: 10rem)', file: 'small.webp' }
	])
})

it('для иконок одного размера оставляет статический кадр, WebP для WebKit и анимированный AVIF', () => {
	const html = renderToStaticMarkup(
		createElement(AnimatedSources, {
			still: 'poster.webp',
			webp: { large: 'loop.webp' },
			avif: { large: 'loop.avif' }
		})
	)
	const sources = [...html.matchAll(/<source[^>]*>/g)].map(([tag]) => tag)
	expect(sources).toHaveLength(3)
	expect(sources[0]).toContain('prefers-reduced-motion: reduce')
	expect(sources[0]).toContain('poster.webp')
	expect(sources[1]).toContain('-webkit-video-playable-inline')
	expect(sources[1]).toContain('loop.webp')
	expect(sources[2]).toContain('loop.avif')
})
