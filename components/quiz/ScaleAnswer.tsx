import { Minus, Plus } from 'lucide-react'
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
	const last = options.length - 1
	const { answer, position, choose, track, slider } = useMagneticScale(
		last,
		selected,
		onChoose
	)
	const label = answer === null ? 'Выберите ответ' : options[answer]

	return (
		<div className={s.scale} data-layout='slider'>
			<div className={s.controls}>
				<Button
					type='button'
					variant='outline'
					size='icon'
					aria-label='Предыдущий вариант'
					disabled={position === 0}
					onClick={() => choose(position - 1)}
				>
					<Minus aria-hidden='true' />
				</Button>
				<div className={s.caption}>
					{/* Резервируем место для длинных ответов, чтобы дорожка не прыгала под пальцем. */}
					{options.map(option => (
						<span aria-hidden='true' key={option}>
							{option}
						</span>
					))}
					<output aria-live='polite'>{label}</output>
				</div>
				<Button
					type='button'
					variant='outline'
					size='icon'
					aria-label='Следующий вариант'
					disabled={position === last}
					onClick={() => choose(position + 1)}
				>
					<Plus aria-hidden='true' />
				</Button>
			</div>
			<div className={s.track} data-empty={answer === null} {...track}>
				<Slider
					label={text}
					size='lg'
					min={0}
					max={last}
					{...slider}
					formatValue={() => label}
				/>
			</div>
			<div className={s.ends}>
				<span>{options[0]}</span>
				<span>{options[last]}</span>
			</div>
		</div>
	)
}
