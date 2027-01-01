import type { CSSProperties } from 'react'
import { Button } from '@/components/gooseui/button'
import { Slider } from '@/components/gooseui/slider'
import type { QuestionTemplateProps } from './QuestionTemplate'
import { useMagneticScale } from './useMagneticScale'
import s from './ScaleAnswer.module.css'

export function ScaleAnswer({
	question,
	selected,
	onChoose
}: QuestionTemplateProps) {
	const { options, text } = question
	const count = options.length
	const last = count - 1
	const { answer, choose, track, slider } = useMagneticScale(
		last,
		selected,
		onChoose
	)
	const label = answer === null ? 'Выберите ответ' : options[answer]
	const long = options.some(option => option.length > 32)
	const short = options.every(
		option => option.length <= 16 && !/\S{10}/.test(option)
	)

	return (
		<div
			className={s.scale}
			data-layout='slider'
			data-count={count}
			data-long={long}
			data-short={short}
			style={{ '--count': count } as CSSProperties}
		>
			<div
				className={s.track}
				data-empty={answer === null}
				style={{ '--position': slider.value / last } as CSSProperties}
				{...track}
			>
				<div className={s.rail} aria-hidden='true' data-testid='scale-marks'>
					{options.map((option, i) => (
						<span
							key={option}
							data-passed={answer !== null && i <= answer}
							data-number={i + 1}
						/>
					))}
				</div>
				<Slider
					label={text}
					size='lg'
					min={0}
					max={last}
					{...slider}
					formatValue={() => label}
				/>
			</div>
			<div className={s.labels} role='group' aria-label='Варианты ответа'>
				{options.map((option, i) => (
					<Button
						key={option}
						type='button'
						variant='ghost'
						aria-pressed={i === answer}
						aria-keyshortcuts={String(i + 1)}
						data-number={i + 1}
						data-testid='scale-label'
						onClick={() => choose(i)}
					>
						{option}
					</Button>
				))}
			</div>
		</div>
	)
}
