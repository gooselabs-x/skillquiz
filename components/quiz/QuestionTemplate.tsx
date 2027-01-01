import { Check } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { answerLayout } from '@/lib/quiz/question-layout'
import type { QuestionContent } from '@/lib/quiz/types'
import { cn } from '@/lib/utils'
import { AgreementFace } from './AgreementFace'
import { FigureView } from './FigureView'
import { ScaleAnswer } from './ScaleAnswer'
import s from './QuestionTemplate.module.css'

export interface QuestionTemplateProps {
	question: QuestionContent
	selected: number | null
	onChoose: (index: number) => void
}

export function QuestionTemplate({
	question,
	selected,
	onChoose
}: QuestionTemplateProps) {
	const { text, figure, optionFigures, options, promptLayout } = question
	const layout = answerLayout(question)
	const count = options.length
	return (
		<div className='@container'>
			<h2
				className={
					promptLayout === 'image'
						? 'sr-only'
						: 'mt-6 text-xl leading-snug sm:text-2xl compact:mt-3 compact:text-[1.375rem] compact:leading-tight short:mt-1.5 short:text-lg short:leading-tight tiny:mt-2 tiny:text-lg tiny:leading-tight'
				}
				data-testid='quiz-question-text'
			>
				{text}
			</h2>
			<div className={cn(s.body, figure && s.illustrated)}>
				{figure && (
					<FigureView
						figure={figure}
						label={
							figure.type === 'matrix'
								? 'Таблица 3 на 3, последняя клетка пустая'
								: 'Фигура-образец'
						}
						className={cn(s.prompt, figure.type === 'matrix' && s.matrix)}
					/>
				)}
				{layout === 'slider' ? (
					<ScaleAnswer
						question={question}
						selected={selected}
						onChoose={onChoose}
					/>
				) : (
					<div
						className={s.answers}
						role='radiogroup'
						aria-label='Варианты ответа'
						data-layout={layout}
						data-count={count}
					>
						{options.map((label, i) => {
							const active = selected === i
							const picture = optionFigures?.[i]
							return (
								<Button
									key={i}
									type='button'
									variant='outline'
									role='radio'
									aria-checked={active}
									aria-label={
										picture && picture.type !== 'image' ? label : undefined
									}
									aria-keyshortcuts={String(i + 1)}
									onClick={() => onChoose(i)}
									data-testid='quiz-option'
									className={s.option}
								>
									{layout === 'faces' && (
										<AgreementFace
											className={s.face}
											index={count === 4 && i >= 2 ? i + 1 : i}
										/>
									)}
									{picture && (
										<FigureView
											figure={picture}
											label={label}
											className={cn(
												s.picture,
												figure?.type === 'matrix' && s.cell
											)}
										/>
									)}
									{(layout === 'list' || picture) && (
										<span className={s.number} aria-hidden='true'>
											{active ? <Check /> : i + 1}
										</span>
									)}
									{layout !== 'image' && (
										<span className={s.label}>
											{layout === 'faces'
												? label.replace('не согласен', 'не согласен')
												: label}
										</span>
									)}
								</Button>
							)
						})}
					</div>
				)}
			</div>
		</div>
	)
}
