import { FigureView } from '@/components/quiz/FigureView'
import type { Figure } from '@/lib/quiz/figures'
import { AlertTriangle, CheckCircle2, CircleX, Info, Sparkles, Sprout, Target, Timer } from 'lucide-react'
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
					<p className='font-heading text-4xl font-bold tabular-nums sm:text-5xl' data-testid='result-value'>
						{data.value}
					</p>
				)}
			</div>
			<p className='mt-3 max-w-2xl leading-relaxed sm:text-lg'>{data.summary}</p>
		</section>
	)
}

function Strengths({ data }: { data: BlockOf<'strengths'>['data'] }) {
	return (
		<div className='grid gap-4 md:grid-cols-2'>
			<Section title='Сильные стороны' icon={<Sparkles className='h-5 w-5 text-success' aria-hidden='true' />}>
				<ul className='space-y-3'>
					{data.strengths.map(s => (
						<li key={s} className='flex gap-3 leading-relaxed'>
							<CheckCircle2 className='mt-0.5 h-5 w-5 shrink-0 text-success' aria-hidden='true' />
							<span>{s}</span>
						</li>
					))}
				</ul>
			</Section>
			<Section title='Зоны роста' icon={<Sprout className='h-5 w-5 text-warning' aria-hidden='true' />}>
				<ul className='space-y-3'>
					{data.growth.map(s => (
						<li key={s} className='flex gap-3 leading-relaxed'>
							<Target className='mt-0.5 h-5 w-5 shrink-0 text-warning' aria-hidden='true' />
							<span>{s}</span>
						</li>
					))}
				</ul>
			</Section>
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
					<Status className={cn('size-4 shrink-0', correct ? 'text-success' : 'text-destructive')} aria-hidden='true' />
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
					<li key={item.n} className={cn('@container rounded-2xl border p-4', item.correct ? 'bg-success/5' : 'bg-destructive/5')}>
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

function Disclaimer({ data }: { data: BlockOf<'disclaimer'>['data'] }) {
	return (
		<aside
			className={cn(
				'flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed',
				data.seekHelp ? 'bg-warning/10' : 'bg-muted/40 text-muted-foreground'
			)}
			data-testid='result-disclaimer'
		>
			{data.seekHelp ? (
				<AlertTriangle className='mt-0.5 h-5 w-5 shrink-0 text-warning' aria-hidden='true' />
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
	slug
}: {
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
							<p key={p}>{p}</p>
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
			return <Strengths data={block.data} />
		case 'recommendations':
			return (
				<Section title={block.data.title} className='border-border'>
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
			return <Disclaimer data={block.data} />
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
	afterHero
}: {
	blocks: ResultBlock[]
	category: CategoryId
	slug: string
	afterHero: React.ReactNode
}) {
	return (
		<div className='space-y-4 sm:space-y-5' data-testid='result-blocks'>
			{blocks.map((block, i) => (
				<div
					key={`${block.type}-${i}`}
					id={resultBlockId(block, i)}
					data-block={block.type}
					className={cn(
						'scroll-mt-[calc(var(--chrome-h,4rem)+1rem)]',
						block.type === 'hero' && 'overflow-hidden rounded-3xl border bg-card'
					)}
				>
					<ResultBlockView block={block} category={category} slug={slug} />
					{block.type === 'hero' && afterHero}
				</div>
			))}
		</div>
	)
}
