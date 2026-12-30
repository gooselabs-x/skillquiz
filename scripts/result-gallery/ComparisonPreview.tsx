import type { CSSProperties } from 'react'
import { ChartNoAxesColumn, Users, UsersRound } from 'lucide-react'
import { ComparisonPanel } from '@/components/quiz/result/Comparison'
import { comparisonIcon } from '@/lib/quiz/result-art'
import { Card, CardContent } from '@/components/gooseui/card'
import { Progress } from '@/components/gooseui/progress'
import { ToggleGroup, ToggleGroupItem } from '@/components/gooseui/toggle-group'
import { ShareMenu } from '@/components/quiz/result/ShareMenu'
import { ComparisonDots } from '@/components/quiz/result/ComparisonDots'
import { formatDescription } from '@/lib/utils'
import { comparisonText } from '@/lib/quiz/comparison'
import type { ComparisonData } from '@/lib/quiz/blocks'
import { MIN_SAMPLE } from '@/lib/quiz/stats-types'
import './comparison.css'

const variants = [
	'Счётчик рядом с заголовком',
	'Число на цветном фоне',
	'Шапка с иллюстрацией и точечный график',
	'Два показателя рядом',
	'Выделение в тексте'
]
const examples = [18, 1248, 8742]
const format = (count: number) => count.toLocaleString('ru-RU')

export function ComparisonControls({
	variant,
	total,
	setVariant,
	setTotal,
	reveal,
	color
}: {
	variant: string
	total: string
	setVariant: (value: string) => void
	setTotal: (value: string) => void
	reveal: () => void
	color: string
}) {
	return (
		<div
			className='comparison-controls'
			style={{ '--color-primary': color } as CSSProperties}
		>
			<div>
				<b>Сравнение</b>
				<ToggleGroup
					type='single'
					variant='ghost'
					spacing={1}
					value={variant}
					aria-label='Вариант сравнения'
					onValueChange={setVariant}
					onClick={reveal}
				>
					{variants.map((name, i) => (
						<ToggleGroupItem
							key={name}
							value={String(i + 1)}
							title={name}
							aria-label={`${i + 1}. ${name}`}
						>
							{i + 1}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>
			<div>
				<span>Прохождения · пример</span>
				<ToggleGroup
					type='single'
					variant='ghost'
					spacing={1}
					value={total}
					aria-label='Пример числа прохождений'
					onValueChange={setTotal}
					onClick={reveal}
				>
					{examples.map(n => (
						<ToggleGroupItem key={n} value={String(n)}>
							{format(n)}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>
		</div>
	)
}

// Примеры для выбора оформления. Эти значения не отправляются в API и не участвуют в расчёте теста.
export function ComparisonPreview({
	variant,
	total,
	data
}: {
	variant: string
	total: number
	data: ComparisonData
}) {
	const small = total < MIN_SAMPLE
	const number = format(total)
	const noun = total === 8742 ? 'прохождения' : 'прохождений'
	const times = number + (total === 8742 ? ' раза' : ' раз')
	const metric =
		data.metrics.length > 1 ? data.metrics[0].label : 'Ваш результат'
	const sample =
		data.quiz === 'jealousy'
			? { direction: 'lower' as const, value: 82 }
			: { direction: 'higher' as const, value: 68 }
	if (variant === '3') {
		const files = window.gallery.images
		return <ComparisonPanel data={data} files={{
			still: files[comparisonIcon.still], webp: files[comparisonIcon.webp], avif: files[comparisonIcon.avif]
		}} stats={{
			count: Math.min(total, 5000), total, reliable: !small, percentiles: {},
			comparisons: small ? {} : Object.fromEntries(data.metrics.map(m => [m.key, sample])),
			typeShare: data.type && !small ? 24 : null
		}} />
	}
	const { lead, percent, end: tail, text } = comparisonText(data, sample)
	const end = formatDescription(tail)
	const place = data.type ? '24%' : percent
	const sentence = data.type
		? `Тип «${data.type.title}» встречается в 24% результатов`
		: formatDescription(text)
	const title = <h2>Сравнение с участниками</h2>
	const note = total > 5000 && (
		<p className='sample-note'>
			Для сравнения взяли последние 5 000 прохождений
		</p>
	)
	const progress = (
		<Progress
			value={total}
			max={MIN_SAMPLE}
			aria-label='Собрано прохождений'
			className='h-3.5 border bg-card'
		/>
	)
	const waiting = (
		<p>Для сравнения нужно ещё {MIN_SAMPLE - total} прохождений</p>
	)
	const summary = small ? (
		<>
			<div className='compare-row'>
				<span>Собрано</span>
				<strong>
					{total} из {MIN_SAMPLE}
				</strong>
			</div>
			{progress}
			{waiting}
		</>
	) : data.type ? (
		<p>{sentence}</p>
	) : (
		<>
			<div className='compare-row'>
				<p>
					{lead} <strong>{percent}</strong> {end}
				</p>
			</div>
			<div className='compare-axis' aria-hidden='true'>
				<div
					className='compare-line'
					style={{ '--share': percent } as CSSProperties}
				>
					<span />
				</div>
				<div className='compare-row'>
					<span>0%</span>
					<span>50%</span>
					<span>100%</span>
				</div>
			</div>
		</>
	)
	const value = small ? total : data.type ? 24 : sample.value
	return (
		<section
			className='comparison-preview'
			data-testid='result-comparison'
			data-variant={variant}
		>
			<Card className='compare-card'>
				{variant === '2' && (
					<div className='compare-panel'>
						<UsersRound aria-hidden />
						<strong>{number}</strong>
						<b>{noun}</b>
					</div>
				)}
				<CardContent className='compare-body'>
					{variant === '1' && (
						<>
							<div className='compare-row'>
								{title}
								<b className='compare-count'>
									<Users aria-hidden />
									{number} {noun}
								</b>
							</div>
							{summary}
						</>
					)}
					{variant === '2' && (
						<>
							{title}
							{small ? (
								summary
							) : (
								<>
									<p>
										{data.type ? (
											sentence
										) : (
											<>
												{lead} <strong>{percent}</strong> {end}
											</>
										)}
									</p>
								</>
							)}
						</>
					)}
					{variant === '4' && (
						<>
							{title}
							<div className='compare-pair'>
								<div>
									<span>
										<Users aria-hidden />
										Всего прохождений
									</span>
									<strong>{number}</strong>
								</div>
								<div>
									<span>
										<ChartNoAxesColumn aria-hidden />
										{small
											? 'Нужно для сравнения'
											: data.type
												? 'Доля вашего типа'
												: sample.direction === 'higher'
													? 'Набрали меньше'
													: 'Набрали больше'}
									</span>
									<strong>{small ? MIN_SAMPLE : place}</strong>
								</div>
							</div>
							{small ? (
								<>
									{progress}
									{waiting}
								</>
							) : (
								<p>{sentence}</p>
							)}
						</>
					)}
					{variant === '5' && (
						<>
							<div className='compare-copy'>
								{title}
								<p>На SkillQuiz этот тест прошли <mark>{times}</mark></p>
								{small ? waiting : data.type ? (
									<p>Тип «{data.type.title}» встречается в <mark>{place}</mark> результатов</p>
								) : (
									<>
										{data.metrics.length > 1 && <span className='compare-label'>{metric}</span>}
										<p>{lead} <strong>{percent}</strong> {end}</p>
									</>
								)}
								{small && <ShareMenu quiz={data.quiz} quizTitle={data.quizTitle} />}
							</div>
							<ComparisonDots value={value} total={small ? MIN_SAMPLE : 100} />
						</>
					)}
					{small && variant !== '5' && <ShareMenu quiz={data.quiz} quizTitle={data.quizTitle} />}
					{note}
				</CardContent>
			</Card>
		</section>
	)
}
