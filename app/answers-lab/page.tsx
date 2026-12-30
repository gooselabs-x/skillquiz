import { notFound } from 'next/navigation'
import quiz from '@/content/quizzes/jealousy'
import { AnswersLab } from './AnswersLab'

export const metadata = {
	title: 'Варианты ответов',
	robots: { index: false, follow: false }
}

export default function Page() {
	if (process.env.NODE_ENV !== 'development') notFound()
	return (
		<AnswersLab
			title={quiz.title}
			questions={quiz.questions.map(q => q.text)}
		/>
	)
}
