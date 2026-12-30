import Image from 'next/image'
import { AnimatedSources } from '@/components/global/AnimatedSources'
import type { CategoryId } from '@/lib/quiz/categories'
import { CATEGORY_UI } from '@/lib/quiz/category-ui'
import { categoryArt, type ResultIconFiles } from '@/lib/quiz/result-art'
import type { HeroData } from '@/lib/quiz/blocks'
import { formatDescription } from '@/lib/utils'
import './result-hero.css'

export function ResultHero({ data, category, files = categoryArt(category) }: {
	data: HeroData
	category: CategoryId
	files?: ResultIconFiles
}) {
	const percent = data.value?.endsWith('%')
	const digits = percent ? data.value?.slice(0, -1) : data.value
	return (
		<section className='result-hero' data-testid='result-hero'
			style={{ backgroundColor: CATEGORY_UI[category].color }}>
			<div className='rh-copy'>
				<p className='rh-label'>{data.eyebrow}</p>
				<h1>{data.title}</h1>
				<div className='rh-detail'>
					{digits && (
						<div className='rh-score'>
							<div className='rh-number' data-testid='result-value' data-long={digits.length > 3 || undefined}>
								<span>{digits}</span>
								{percent && <sup>%</sup>}
							</div>
							{data.valueCaption && <div className='rh-caption'>{data.valueCaption}</div>}
						</div>
					)}
					<p className='rh-description'>{formatDescription(data.summary)}</p>
				</div>
			</div>
			<picture aria-hidden='true'>
				<AnimatedSources still={files.still} webp={{ large: files.webp }} avif={{ large: files.avif }} />
				<Image unoptimized alt='' width={180} height={180} src={files.webp} />
			</picture>
		</section>
	)
}
