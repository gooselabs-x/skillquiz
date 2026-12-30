'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { Progress } from '@/components/gooseui/progress'
import { ToggleGroup, ToggleGroupItem } from '@/components/gooseui/toggle-group'
import { AgreementFace } from '@/components/quiz/AgreementFace'
import { AGREE_5 } from '@/lib/quiz/define'
import s from './AnswersLab.module.css'

const layouts = [
	['scale', 'Шкала согласия'],
	['chips', 'Кнопки по ширине текста'],
	['split', 'Компактный список'],
	['faces', 'Карточки с эмоциями'],
	['segments', 'Единая полоса']
] as const

export function AnswersLab({
	title,
	questions
}: {
	title: string
	questions: string[]
}) {
	const [layout, setLayout] = useState('all')
	const [step, setStep] = useState(21)
	const [answers, setAnswers] = useState<Record<number, string>>({})
	const answer = answers[step] ?? ''
	const last = step === questions.length - 1
	function restart() {
		setAnswers({})
		setStep(0)
	}

	return (
		<main className={s.lab}>
			<div className={s.toolbar}>
				<ToggleGroup
					type='single'
					value={layout}
					onValueChange={setLayout}
					aria-label='Показать варианты'
					className={s.switcher}
					variant='ghost'
					spacing={1}
				>
					<ToggleGroupItem value='all'>Все</ToggleGroupItem>
					{layouts.map(([id, name], i) => (
						<ToggleGroupItem
							key={id}
							value={id}
							aria-label={`Вариант ${i + 1}. ${name}`}
						>
							{i + 1}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				<span>Нажмите на ответ, чтобы сравнить варианты.</span>
			</div>
			{layouts.map(([id, name], i) => {
				if (layout !== 'all' && layout !== id) return null
				return (
					<section key={id} className={s.sample} aria-label={name}>
						<h2 className={s.caption}>
							<span>{i + 1}</span>
							{name}
						</h2>
						<div className={s.card}>
							<div className={s.meta}>
								<span>{title}</span>
								<b>
									{step + 1} из {questions.length}
								</b>
							</div>
							<Progress
								className={s.progress}
								value={step + Number(!!answer)}
								max={questions.length}
								aria-label='Прогресс теста'
							/>
							<div className={s[id]}>
								<h3 id={id} className={s.question}>
									{questions[step]}
								</h3>
								<ToggleGroup
									type='single'
									variant='ghost'
									spacing={id === 'chips' ? 3 : id === 'faces' ? 2 : 0}
									className={s.options}
									aria-labelledby={id}
									value={answer}
									onValueChange={value =>
										setAnswers({ ...answers, [step]: value })
									}
								>
									{AGREE_5.map((text, j) => (
										<ToggleGroupItem
											key={text}
											value={text}
											className={s.option}
										>
											{id === 'scale' && (
												<span className={s.number} aria-hidden='true'>
													{answer === text ? <Check /> : j + 1}
												</span>
											)}
											{id === 'split' && (
												<span className={s.dot} aria-hidden='true' />
											)}
											{id === 'faces' && <AgreementFace index={j} className={s.face} />}
											<span>{text.replace('не согласен', 'не согласен')}</span>
										</ToggleGroupItem>
									))}
								</ToggleGroup>
							</div>
							<div className={s.nav}>
								<Button
									variant='ghost'
									disabled={!step}
									onClick={() => setStep(step - 1)}
								>
									<ArrowLeft />
									Назад
								</Button>
								{answer && !last ? (
									<Button className={s.next} onClick={() => setStep(step + 1)}>
										Дальше
										<ArrowRight />
									</Button>
								) : (
									<Button variant='ghost' onClick={restart}>
										<RotateCcw />
										Сначала
									</Button>
								)}
							</div>
						</div>
					</section>
				)
			})}
		</main>
	)
}
