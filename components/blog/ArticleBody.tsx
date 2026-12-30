import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { Card } from '@/components/gooseui/card'
import {
	Carousel,
	CarouselCounter,
	CarouselItem,
	CarouselNext,
	CarouselPrevious
} from '@/components/gooseui/carousel'
import { ICON_BUTTON, ICON_BUTTON_HOVER } from '@/components/ui/icon-button'
import type { QuizCard } from '@/lib/quiz/catalog'
import { cn, formatDescription } from '@/lib/utils'
import { questionsLabel } from '@/lib/utils/pluralize'
import styles from './markdown.module.css'

function TestCard({ quiz }: { quiz: QuizCard }) {
	return (
		<Card className='h-full items-start gap-2 rounded-3xl p-5 shadow-none sm:p-6'>
			<p className='text-xs font-semibold tracking-wide text-ink uppercase'>
				Тест · {quiz.minutes} мин · {questionsLabel(quiz.questions)}
			</p>
			<p className='font-heading text-xl leading-snug font-bold [overflow-wrap:anywhere] hyphens-auto'>
				{quiz.title}
			</p>
			<p className='mb-2 flex-1 leading-relaxed text-muted-foreground'>
				{formatDescription(quiz.summary)}
			</p>
			<Button asChild className='mt-auto h-11 px-5 font-semibold'>
				<Link href={`/tests/${quiz.slug}`} prefetch={false}>
					Пройти тест
				</Link>
			</Button>
		</Card>
	)
}

const arrow = cn(
	ICON_BUTTON,
	ICON_BUTTON_HOVER,
	'static! translate-none! disabled:opacity-100 disabled:[&_svg]:opacity-30'
)

function TestCarousel({ tests }: { tests: QuizCard[] }) {
	return (
		<Carousel
			aria-label='Тесты из статьи'
			aria-roledescription='Карусель'
			className='my-8 lg:hidden'
		>
			{tests.map((quiz, index) => (
				<CarouselItem
					key={quiz.slug}
					aria-label={`${index + 1} из ${tests.length}`}
					aria-roledescription='Слайд'
				>
					<TestCard quiz={quiz} />
				</CarouselItem>
			))}
			<div className='mt-3 flex items-center justify-center gap-4'>
				<CarouselPrevious aria-label='Предыдущий тест' className={arrow}>
					<ArrowLeft aria-hidden='true' />
				</CarouselPrevious>
				<CarouselCounter />
				<CarouselNext aria-label='Следующий тест' className={arrow}>
					<ArrowRight aria-hidden='true' />
				</CarouselNext>
			</div>
		</Carousel>
	)
}

export function ArticleBody({
	html,
	tests
}: {
	html: string
	tests: QuizCard[]
}) {
	// Отдельный абзац /tests/<slug> задаёт место карточки. Обычные ссылки остаются в тексте.
	const parts = html.split(/^<p>\/tests\/([a-z0-9-]+)<\/p>$/gm)
	return parts.map((part, index) => {
		if (index % 2 === 0) {
			return part.trim() ? (
				<div
					key={index}
					className={styles.markdown}
					dangerouslySetInnerHTML={{ __html: part }}
				/>
			) : null
		}
		const quiz = tests.find(t => t.slug === part)
		if (!quiz) return null
		return (
			<div key={quiz.slug}>
				{index === 1 && tests.length > 1 && <TestCarousel tests={tests} />}
				<div className={cn('my-8', tests.length > 1 && 'hidden lg:block')}>
					<TestCard quiz={quiz} />
				</div>
			</div>
		)
	})
}
