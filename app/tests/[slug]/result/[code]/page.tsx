import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { TocScrollspy } from '@/components/gooseui/toc-scrollspy'
import { SavedNote } from '@/components/account/SavedNote'
import { Breadcrumbs } from '@/components/seo/Breadcrumbs'
import { QuizCard } from '@/components/quiz/QuizCard'
import { ResultBlocks } from '@/components/quiz/result/ResultBlocks'
import { Button } from '@/components/gooseui/button'
import { ResultStats } from '@/components/quiz/result/Comparison'
import { ResultLinkItem } from '@/components/quiz/result/ResultLinkItem'
import { ResultActions } from '@/components/quiz/result/ResultActions'
import { AdSection } from '@/components/ads'
import { QuizShell } from '@/components/layout/QuizShell'
import { getQuiz, getRelatedCards } from '@/lib/quiz/catalog'
import { CATEGORIES } from '@/lib/quiz/categories'
import { decodeAnswers } from '@/lib/quiz/codec'
import { buildResult, resultHeadline } from '@/lib/quiz/engine'
import { resultSections } from '@/lib/quiz/result-navigation'
import { quizPosts } from '@/lib/seo/related'
import { NOINDEX } from '@/lib/seo/noindex'
import { SITE } from '@/lib/site'

type Props = { params: Promise<{ slug: string; code: string }> }

function load(slug: string, code: string) {
	const quiz = getQuiz(slug)
	const answers = quiz ? decodeAnswers(quiz, code) : null
	if (!quiz || !answers) return null
	return { quiz, result: buildResult(quiz, answers) }
}

function headlineText(h: {
	eyebrow: string
	title: string
	value: string | null
}) {
	return h.value ? `${h.title} (${h.value})` : h.title
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug, code } = await params
	const data = load(slug, code)
	if (!data) return { robots: NOINDEX }
	const h = resultHeadline(data.result)
	const title = `Мой результат: ${headlineText(h)}`
	const description = `${data.quiz.title}. ${h.eyebrow}: ${headlineText(h)}. Пройдите тест и сравните результаты на SkillQuiz.`
	return {
		title: { absolute: `${title} | ${data.quiz.title}` },
		description,
		robots: NOINDEX,
		openGraph: {
			type: 'website',
			siteName: SITE.name,
			locale: SITE.locale,
			url: `${SITE.url}/tests/${slug}/result/${code}`,
			title,
			description
		},
		twitter: { card: 'summary_large_image', title, description }
	}
}

export default async function ResultPage({ params }: Props) {
	const { slug, code } = await params
	const data = load(slug, code)
	if (!data) notFound()
	const { quiz, result } = data
	const h = resultHeadline(result)
	const url = `${SITE.url}/tests/${slug}/result/${code}`
	const related = getRelatedCards(quiz, 4)
	const posts = quizPosts(quiz)
	const category = CATEGORIES[quiz.category]
	const sections = resultSections(result.blocks)
	if (related.length)
		sections.push({ href: '#res-related', label: 'Ещё тесты' })

	return (
		<main data-page-accent={quiz.category}>
			<Breadcrumbs
				items={[
					{ name: 'Главная', url: '/' },
					{ name: 'Тесты', url: '/tests' },
					{ name: category.title, url: `/tests/category/${quiz.category}` },
					{ name: quiz.title, url: `/tests/${quiz.slug}` },
					{ name: 'Результат', url: `/tests/${quiz.slug}/result/${code}` }
				]}
			/>
			<QuizShell category={quiz.category} slug={quiz.slug}>
				<Link
					href={`/tests/${quiz.slug}`}
					className='inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground'
				>
					<ArrowLeft className='h-4 w-4' aria-hidden='true' />
					{quiz.title}
				</Link>
				<div className='mt-4'>
					<ResultStats
						key={`${slug}-${code}`}
						quiz={slug}
						code={code}
						enabled={result.blocks.some(b => b.type === 'comparison' || b.type === 'timing')}
					>
						<ResultBlocks
							blocks={result.blocks}
							category={quiz.category}
							slug={quiz.slug}
							afterHero={
								<div className='border-t p-4 sm:px-8 sm:py-5' data-no-print>
									<div className='space-y-4'>
										<ResultActions
											quiz={slug}
											code={code}
											quizTitle={quiz.title}
											url={url}
											shareText={`Мой результат в тесте «${quiz.title}» · ${headlineText(h)}`}
										/>
										<TocScrollspy
											items={sections.map(({ href, label }) => ({ id: href.slice(1), title: label }))}
											labels={{ nav: 'Оглавление результата', title: 'Оглавление' }}
											offset={88}
											sticky={false}
											className='border-t pt-4 [&>p]:font-heading [&>p]:text-lg [&>p]:font-bold'
											listClassName='[&>ul]:space-y-0 [&_a]:py-2 [&_a]:text-sm [&_a[aria-current]]:underline [&_a[aria-current]]:decoration-primary [&_a[aria-current]]:decoration-2 [&_a[aria-current]]:underline-offset-4'
										/>
									</div>
									<SavedNote quiz={quiz.slug} code={code} />
								</div>
							}
						/>
					</ResultStats>
				</div>

				<div className='mt-5 flex flex-wrap gap-3' data-no-print>
					<Button
						asChild
						variant='outline'
						className='h-11 bg-card font-semibold'
					>
						<Link href={`/tests/${quiz.slug}?restart=1`} data-testid='restart'>
							<RotateCcw className='size-4' />
							Пройти заново
						</Link>
					</Button>
					<Button
						asChild
						variant='ghost'
						className='h-11 font-semibold text-ink'
					>
						<a href='#result-hero-0'>К итогу ↑</a>
					</Button>
				</div>

				<AdSection place='content-mobile' />

				{posts.length > 0 && (
					<section className='mt-10' aria-labelledby='res-articles'>
						<h2 id='res-articles' className='text-2xl'>
							Почитать по теме
						</h2>
						<ul className='mt-4 space-y-3'>
							{posts.map(p => (
								<ResultLinkItem
									key={p.slug}
									quiz={slug}
									destination={p.slug}
									goal='result_article'
								>
									<Link
										href={`/blog/${p.slug}`}
										className='cursor-pointer font-semibold text-ink underline decoration-primary decoration-[0.1875rem] underline-offset-4 hover:decoration-ink'
									>
										{p.title}
									</Link>
								</ResultLinkItem>
							))}
						</ul>
					</section>
				)}
			</QuizShell>

			{related.length > 0 && (
				<section className='container pt-10 pb-6' aria-labelledby='res-related'>
					<h2
						id='res-related'
						className='scroll-mt-[calc(var(--chrome-h,4rem)+1rem)] text-2xl sm:text-3xl'
					>
						Что пройти дальше?
					</h2>
					<ul className='mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
						{related.map(r => (
							<ResultLinkItem
								key={r.slug}
								quiz={slug}
								destination={r.slug}
								goal='result_next_test'
							>
								<QuizCard quiz={r} />
							</ResultLinkItem>
						))}
					</ul>
				</section>
			)}
		</main>
	)
}
