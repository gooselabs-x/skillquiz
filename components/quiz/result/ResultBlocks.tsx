import Image from 'next/image'
import { AnimatedSources } from '@/components/global/AnimatedSources'
import { CARD_TITLES, resultArt, type ResultArt, type ResultIconFiles } from '@/lib/quiz/result-art'
import { resultFills } from '@/lib/quiz/gauge'
import { highlightParts } from '@/lib/quiz/highlights'
import { FigureView } from '@/components/quiz/FigureView'
import type { Figure } from '@/lib/quiz/figures'
import { CheckCircle2, CircleX, Info, Timer } from 'lucide-react'
import type { BlockOf, ResultBlock } from '@/lib/quiz/blocks'
import type { CategoryId } from '@/lib/quiz/categories'
import { resultBlockId } from '@/lib/quiz/result-navigation'
import { CATEGORY_UI } from '@/lib/quiz/category-ui'
import { QUIZ_ICONS } from '@/lib/quiz/quiz-icons'
import { cn } from '@/lib/utils'
import { Bars, Gauge, Radar } from './charts'
import { ScaleExplorer } from './ScaleExplorer'
import { Timing } from './Timing'
import { Comparison } from './Comparison'

function Section({
	title,
	children,
	className,
	icon
}: {
	title?: string
	children: React.ReactNode
	className?: string
	icon?: React.ReactNode
}) {
	return (
		<section className={cn('rounded-3xl border border-border bg-card p-5 sm:p-7', className)}>
			{title && (
				<h2 className='mb-4 flex items-center gap-2 text-xl sm:text-2xl'>
					{icon}
					{title}
				</h2>
			)}
			{children}
		</section>
	)
}

function Hero({ data, category, slug }: { data: BlockOf<'hero'>['data']; category: CategoryId; slug: string }) {
	const ui = CATEGORY_UI[category]
	const Icon = QUIZ_ICONS[slug] ?? ui.icon
	return (
		<section
			style={{ '--cat': ui.color } as React.CSSProperties}
			className='bg-(--cat) p-5 text-neutral-950 sm:p-8 dark:bg-card dark:text-foreground'
			data-testid='result-hero'
		>
			<div className='flex items-center gap-3'>
				<span className='grid size-10 shrink-0 place-items-center rounded-xl border border-neutral-950 bg-white text-neutral-950 dark:bg-(--cat)'>
					<Icon className='size-5' aria-hidden='true' />
				</span>
				<p className='text-sm font-semibold tracking-wide uppercase'>{data.eyebrow}</p>
			</div>
			<div className='mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2'>
				<h1 className='min-w-0 text-3xl leading-tight text-balance [overflow-wrap:anywhere] sm:text-4xl lg:text-5xl dark:text-primary'>{data.title}</h1>
				{data.value && (
					<div className='flex flex-wrap items-baseline gap-x-2 sm:block sm:text-right'>
						<p className='font-heading text-4xl font-bold tabular-nums sm:text-5xl' data-testid='result-value'>{data.value}</p>
						{data.valueCaption && <p className='text-sm font-medium'>{data.valueCaption}</p>}
					</div>
				)}
			</div>
			<p className='mt-3 max-w-2xl leading-relaxed sm:text-lg'>{data.summary}</p>
		</section>
	)
}

function ResultIcon({ files, className }: { files: ResultIconFiles; className: string }) {
	return (
		<picture className={cn('shrink-0', className)} aria-hidden='true'>
			<source media='print' srcSet={files.still} />
			<AnimatedSources still={files.still} webp={{ large: files.webp }} avif={{ large: files.avif }} />
			<Image unoptimized src={files.webp} width={192} height={192} alt='' className='size-full object-contain' />
		</picture>
	)
}

function Strengths({ data, art }: { data: BlockOf<'strengths'>['data']; art: ResultArt }) {
	return (
		<div className='@container'>
			<div className='grid gap-4 @min-[38rem]:grid-cols-2'>
				{(['strengths', 'growth'] as const).map(key => (
					<section
						key={key}
						style={{ '--result-fill': `rgb(${resultFills[key === 'strengths' ? 'mint' : 'yellow'].join(' ')})` } as React.CSSProperties}
						className='rounded-3xl border border-border bg-(--result-fill) p-5 @min-[50rem]:p-7 dark:bg-[color-mix(in_srgb,var(--result-fill)_14%,var(--color-card))]'
					>
						<div className='mb-4 flex items-center justify-between gap-3'>
							<h2 className='text-[1.625rem] leading-[1.08] whitespace-pre-line @min-[46rem]:text-[2rem] @min-[58rem]:text-[2.125rem]'>{CARD_TITLES[key]}</h2>
							{art[key] && <ResultIcon files={art[key]} className='size-[4.75rem] @min-[46rem]:size-[5.5rem] @min-[58rem]:size-24' />}
						</div>
						<ul>
							{data[key].map(s => (
								<li key={s} className='mt-3 border-t border-current/25 pt-3 leading-relaxed first:mt-0 first:border-0 first:pt-0'>{s}</li>
							))}
						</ul>
					</section>
				))}
			</div>
		</div>
	)
}

function ReviewAnswer({ figure, label, answer, correct }: {
	figure?: Figure
	label: string
	answer: string
	correct: boolean
}) {
	const Status = correct ? CheckCircle2 : CircleX
	return (
		<div className={cn('flex min-w-0 items-center gap-2 text-sm', figure && 'flex-col @sm:flex-row @sm:gap-3 only:@max-xl:flex-col')}>
			{figure && <FigureView figure={figure} label={answer} className='w-16 shrink-0 rounded-lg border bg-white' />}
			<div className={cn('min-w-0', figure && 'text-center @sm:text-left')}>
				<span className='inline-flex items-center gap-1 align-middle'>
					<Status className='size-4 shrink-0 text-foreground' aria-hidden='true' />
					<span className='sr-only'>{correct ? 'Верно. ' : 'Ошибка. '}</span>{label}
				</span>{' '}
				<span className={cn('font-semibold', figure && 'block')}>{answer}</span>
			</div>
		</div>
	)
}

function AnswerReview({ data }: { data: BlockOf<'answerReview'>['data'] }) {
	return (
		<Section title={`${data.topic?.label ?? 'Разбор ответов'}: ${data.correctCount} из ${data.total} верно`}>
			<ol className='space-y-3'>
				{data.items.map(item => (
					<li key={item.n}
						style={{ '--result-fill': `rgb(${resultFills[item.correct ? 'mint' : 'red'].join(' ')})` } as React.CSSProperties}
						className='@container rounded-2xl border bg-(--result-fill) p-4 dark:bg-[color-mix(in_srgb,var(--result-fill)_14%,var(--color-card))]'>
						<div className={cn('grid min-w-0 gap-3', item.figure && '@xl:grid-cols-[auto_1fr] @xl:items-center @xl:gap-x-5',
							item.figure && item.yourFigure && item.correct && '@min-[16rem]:@max-xl:grid-cols-[auto_1fr] @min-[16rem]:@max-xl:items-center')}>
							<p className={cn('font-semibold leading-snug max-w-full @max-xl:col-span-full', item.figure && '@xl:col-start-2 @xl:self-end')}>
								{item.n}. {item.question}
							</p>
							{item.figure && (
								<FigureView figure={item.figure} label='Рисунок к заданию'
									className={cn('mx-auto rounded-xl bg-white @xl:col-start-1 @xl:row-start-1 @xl:row-span-2',
										item.figure.type === 'matrix' ? 'w-40 p-1 @2xl:w-44' : 'w-28 border')} />
							)}
							<div className={cn('min-w-0 space-y-3 @xl:self-start',
								item.figure && item.yourFigure && item.correct && '@min-[16rem]:@max-xl:contents @min-[16rem]:@max-xl:space-y-0')}>
								<div className={cn('grid gap-2', item.yourFigure && !item.correct && 'grid-cols-2 @sm:gap-4')}>
									<ReviewAnswer label='Ваш ответ:' answer={item.yourAnswer} figure={item.yourFigure} correct={item.correct} />
									{!item.correct && <ReviewAnswer label='Верно:' answer={item.correctAnswer} figure={item.correctFigure} correct />}
								</div>
								<p className='col-span-full text-sm leading-relaxed text-muted-foreground'>{item.explanation}</p>
							</div>
						</div>
					</li>
				))}
			</ol>
		</Section>
	)
}

function Disclaimer({ data, notice }: { data: BlockOf<'disclaimer'>['data']; notice?: ResultIconFiles }) {
	return (
		<aside
			className={cn(
				'flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed',
				data.seekHelp ? 'bg-card' : 'bg-card text-muted-foreground'
			)}
			data-testid='result-disclaimer'
		>
			{notice ? (
				<ResultIcon files={notice} className='size-10 sm:size-12' />
			) : (
				<Info className='mt-0.5 h-5 w-5 shrink-0' aria-hidden='true' />
			)}
			<div className='space-y-2'>
				{data.kind === 'psychology' ? (
					<p>
						Это не диагноз и не замена консультации специалиста. Тест помогает посмотреть на себя со стороны, но
						учитывает только ваши ответы на вопросы, а не всю жизненную ситуацию.
					</p>
				) : (
					<p>
						Это не индивидуальная инвестиционная или финансовая рекомендация. Расчёт ориентировочный и строится
						только на ваших ответах.
					</p>
				)}
				{data.seekHelp && (
					<p className='font-medium text-foreground'>
						Ваш результат говорит о том, что стоит поговорить с психологом, психотерапевтом или врачом. Если вам
						сейчас очень плохо или появились мысли о самоповреждении, звоните 112.
					</p>
				)}
			</div>
		</aside>
	)
}

/** Один блок. switch исчерпывающий: новый тип блока без отрисовки не соберётся */
export function ResultBlockView({
	block,
	category,
	slug,
	art = resultArt(slug, category, [block])
}: {
	art?: ResultArt
	block: ResultBlock
	category: CategoryId
	slug: string
}) {
	switch (block.type) {
		case 'hero':
			return <Hero data={block.data} category={category} slug={slug} />
		case 'timing':
			return (
				<Section title={block.data.title} icon={<Timer className='size-5 text-ink' aria-hidden='true' />}>
					<Timing />
				</Section>
			)
		case 'gauge':
			return (
				<Section title={block.data.label}>
					<Gauge data={block.data} />
				</Section>
			)
		case 'scaleChart':
			return (
				<Section title={block.data.title}>
					{block.data.focusId ? (
						<ScaleExplorer data={block.data} />
					) : (
						<div className='space-y-6'>
							{block.data.chart !== 'bars' && <Radar items={block.data.items} />}
							{block.data.chart !== 'radar' && <Bars items={block.data.items} />}
						</div>
					)}
				</Section>
			)
		case 'scaleDetails':
			return (
				<Section title={block.data.title}>
					<div className='space-y-5'>
						{block.data.items.map(item => (
							<div key={item.id}>
								<p className='flex flex-wrap items-baseline justify-between gap-x-3 font-semibold'>
									<span>{item.label}</span>
									<span className='text-sm font-medium text-muted-foreground'>
										{item.level}, {item.percent}%
									</span>
								</p>
								<p className='mt-1.5 leading-relaxed text-muted-foreground'>{item.text}</p>
							</div>
						))}
					</div>
				</Section>
			)
		case 'text':
			return (
				<Section title={block.data.title}>
					<div className='space-y-3 text-[1.0625rem] leading-relaxed'>
						{block.data.paragraphs.map(p => (
							<p key={p}>
								{highlightParts(slug, p).map(part => part.marked ? (
									<mark key={part.start} className='box-decoration-clone px-[.1rem] font-semibold text-neutral-950'
										style={{ backgroundColor: CATEGORY_UI[category].color }}>{part.text}</mark>
								) : part.text)}
							</p>
						))}
					</div>
				</Section>
			)
		case 'list':
			return (
				<Section title={block.data.title}>
					<ul className='space-y-2.5'>
						{block.data.items.map(item => (
							<li key={item} className='flex gap-3 leading-relaxed'>
								<span className='mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground' aria-hidden='true' />
								<span>{item}</span>
							</li>
						))}
					</ul>
				</Section>
			)
		case 'strengths':
			return <Strengths data={block.data} art={art} />
		case 'recommendations':
			return (
				<Section
					title={block.data.title}
					icon={art.recommendations && <ResultIcon files={art.recommendations} className='size-12 sm:size-14' />}
				>
					<ol className='space-y-3'>
						{block.data.items.map((item, i) => (
							<li key={item} className='flex gap-3 leading-relaxed'>
								<span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-neutral-950 bg-primary text-xs font-bold text-primary-foreground'>
									{i + 1}
								</span>
								<span>{item}</span>
							</li>
						))}
					</ol>
				</Section>
			)
		case 'secondary':
			return (
				<Section title={block.data.title}>
					<p className='font-heading text-xl font-bold'>
						{block.data.typeTitle} <span className='text-base font-medium text-muted-foreground'>· {block.data.percent}% ответов</span>
					</p>
					<p className='mt-2 leading-relaxed text-muted-foreground'>{block.data.text}</p>
				</Section>
			)
		case 'comparison':
			return <Comparison data={block.data} />
		case 'answerReview':
			return <AnswerReview data={block.data} />
		case 'breakdown':
			return (
				<Section title={block.data.title}>
					<dl className='divide-y divide-border'>
						{block.data.items.map(item => (
							<div key={item.label} className='flex items-baseline justify-between gap-4 py-3'>
								<dt className='text-muted-foreground'>{item.label}</dt>
								<dd className='shrink-0 text-right font-semibold tabular-nums'>{item.value}</dd>
							</div>
						))}
					</dl>
				</Section>
			)
		case 'disclaimer':
			return <Disclaimer data={block.data} notice={art.notice} />
		default: {
			const never: never = block
			return never
		}
	}
}

export function ResultBlocks({
	blocks,
	category,
	slug,
	art = resultArt(slug, category, blocks),
	afterHero
}: {
	blocks: ResultBlock[]
	category: CategoryId
	slug: string
	art?: ResultArt
	afterHero: React.ReactNode
}) {
	return (
		<div className='grid grid-cols-2 gap-4 sm:gap-5' data-testid='result-blocks'>
			{blocks.map((block, i) => (
				<div
					key={`${block.type}-${i}`}
					id={resultBlockId(block, i)}
					data-block={block.type}
					className={cn(
						'col-span-full min-w-0 scroll-mt-2',
						((block.type === 'gauge' && blocks[i + 1]?.type === 'comparison') ||
							(block.type === 'comparison' && blocks[i - 1]?.type === 'gauge')) && 'md:col-span-1 [&>section]:h-full',
						block.type === 'hero' && 'overflow-hidden rounded-3xl border bg-card'
					)}
				>
					<ResultBlockView art={art} block={block} category={category} slug={slug} />
					{block.type === 'hero' && afterHero}
				</div>
			))}
		</div>
	)
}
