import { pageMetadata } from '@/lib/seo/metadata'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Breadcrumbs } from '@/components/seo/Breadcrumbs'
import { JsonLd } from '@/components/seo/JsonLd'
import { QuizRunner } from '@/components/quiz/QuizRunner'
import { QuizCard } from '@/components/quiz/QuizCard'
import { TypesCompareTable } from '@/components/quiz/TypesCompareTable'
import { FaqAccordion } from '@/components/ui/faq-accordion'
import { AdSection } from '@/components/ads'
import { QuizShell } from '@/components/layout/QuizShell'
import {
	getAllQuizzes,
	getQuiz,
	getRelatedCards,
	toRunner
} from '@/lib/quiz/catalog'
import { CATEGORY_TEXTS } from '@/lib/quiz/category-texts'
import { CATEGORIES } from '@/lib/quiz/categories'
import { formatDescription } from '@/lib/utils'
import { quizPosts } from '@/lib/seo/related'
import { quizExample } from '@/lib/quiz/example'
import { RichText } from '@/components/quiz/CatalogText'
import Image from 'next/image'
import {
	Table,
	TableHeader,
	TableBody,
	TableHead,
	TableRow,
	TableCell
} from '@/components/gooseui/table'
import { SITE } from '@/lib/site'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export function generateStaticParams() {
	return getAllQuizzes().map(q => ({ slug: q.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params
	const quiz = getQuiz(slug)
	if (!quiz) return {}
	return pageMetadata({
		path: `/tests/${quiz.slug}`,
		image: `/tests/${quiz.slug}/opengraph-image`,
		title: quiz.seo.title,
		description: quiz.seo.description
	})
}

export default async function QuizPage({ params }: Props) {
	const { slug } = await params
	const quiz = getQuiz(slug)
	if (!quiz) notFound()

	const category = CATEGORIES[quiz.category]
	const related = getRelatedCards(quiz)
	const posts = quizPosts(quiz)
	const example = quizExample(quiz)
	const sections = [
		...new Set([
			quiz.category,
			...related.map(q => q.category),
			...CATEGORY_TEXTS[quiz.category].next.map(item => item.category)
		])
	]
	const url = `${SITE.url}/tests/${quiz.slug}`

	return (
		<main data-page-accent={quiz.category}>
			<JsonLd
				data={[
					{
						'@context': 'https://schema.org',
						'@type': 'WebPage',
						'@id': url,
						url,
						name: quiz.seo.title,
						headline: quiz.title,
						description: quiz.seo.description,
						inLanguage: 'ru',
						datePublished: quiz.published,
						dateModified: quiz.updated ?? quiz.published,
						isPartOf: { '@id': `${SITE.url}#website` },
						publisher: { '@id': `${SITE.url}#organization` },
						about: { '@type': 'Thing', name: category.title },
						primaryImageOfPage: {
							'@type': 'ImageObject',
							url: SITE.url + example.src,
							description: example.alt,
							width: example.width,
							height: example.height
						},
						relatedLink: [
							...related.map(q => SITE.url + '/tests/' + q.slug),
							...posts.map(p => SITE.url + '/blog/' + p.slug)
						],
						timeRequired: `PT${quiz.minutes}M`
					},
					{
						'@context': 'https://schema.org',
						'@type': 'FAQPage',
						mainEntity: quiz.faq.map(f => ({
							'@type': 'Question',
							name: f.q,
							acceptedAnswer: { '@type': 'Answer', text: f.a }
						}))
					}
				]}
			/>
			<Breadcrumbs
				hideCurrentOnMobile
				items={[
					{ name: 'Главная', url: '/' },
					{ name: 'Тесты', url: '/tests' },
					{ name: category.title, url: `/tests/category/${quiz.category}` },
					{ name: quiz.title, url: `/tests/${quiz.slug}` }
				]}
			/>

			<QuizShell category={quiz.category} slug={quiz.slug}>
				<QuizRunner quiz={toRunner(quiz)} />
				{/* Вне data-quiz-extra: остаётся на экране и во время вопросов */}
				<AdSection place='content-mobile' />

				<div className='pb-6' data-quiz-extra>
					<section className='mt-12' aria-labelledby='about-test'>
						<h2 id='about-test' className='text-2xl sm:text-3xl'>
							О тесте
						</h2>
						<div className='mt-4 space-y-4 text-[1.0625rem] leading-relaxed'>
							{quiz.intro.map(p => (
								<p key={p}>{p}</p>
							))}
						</div>
					</section>

					<section
						className='mt-10 rounded-2xl border border-border bg-muted/40 p-5 sm:p-6'
						aria-labelledby='method'
					>
						<h2 id='method' className='text-xl'>
							Как считается результат
						</h2>
						<p className='mt-3 leading-relaxed text-muted-foreground'>
							{quiz.method}
						</p>
					</section>

					<section className='mt-10' aria-labelledby='example'>
						<div className='mb-6 grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_min(38%,24rem)] md:gap-8'>
							<div>
								<h2 id='example' className='scroll-mt-24 text-2xl sm:text-3xl'>
									Пример результата
								</h2>
								<p className='mt-3 text-[1.0625rem] leading-relaxed'>
									Расчёт по вымышленным ответам. {example.caption}
								</p>
								{quiz.exampleNote && (
									<p className='mt-3 text-[1.0625rem] leading-relaxed'>
										<RichText text={quiz.exampleNote} />
									</p>
								)}
							</div>
							<figure className='mx-auto w-full max-w-[24rem]'>
								<Image
									unoptimized
									src={example.src}
									width={example.width}
									height={example.height}
									alt={example.alt}
									loading='lazy'
									className='block h-auto w-full rounded-2xl'
								/>
							</figure>
						</div>
						<Table
							aria-labelledby='example'
							containerClassName='rounded-2xl border'
							className='text-[0.9375rem] leading-snug max-sm:block max-sm:[&_thead]:block max-sm:[&_tbody]:block max-sm:[&_tr]:grid max-sm:[&_tr]:grid-cols-[minmax(0,1fr)_auto]'
						>
							<TableHeader>
								<TableRow className='bg-muted'>
									{example.headers.map(h => (
										<TableHead
											key={h}
											scope='col'
											className='p-3 font-semibold max-sm:last:sr-only'
										>
											{h}
										</TableHead>
									))}
								</TableRow>
							</TableHeader>
							<TableBody>
								{example.table.map(([label, value, text]) => (
									<TableRow key={label}>
										<TableHead
											scope='row'
											className='h-auto p-3 align-top font-semibold whitespace-normal sm:w-1/4'
										>
											{label}
										</TableHead>
										<TableCell className='p-3 align-top tabular-nums'>
											{value}
										</TableCell>
										<TableCell className='p-3 align-top whitespace-normal max-sm:col-span-2 max-sm:pt-0 max-sm:text-muted-foreground'>
											{(quiz.kind === 'knowledge' ||
												quiz.kind === 'calculator') && (
												<span aria-hidden='true' className='sm:hidden'>
													{example.headers[2]} ·{' '}
												</span>
											)}
											{text}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</section>

					{quiz.kind === 'typology' && (
						<section className='mt-10' aria-labelledby='types'>
							<h2 id='types' className='text-2xl sm:text-3xl'>
								{quiz.typesTitle ?? 'Какие бывают результаты'}
							</h2>
							<div className='mt-6 space-y-8'>
								{Object.entries(quiz.types).map(([id, type]) => (
									<div key={id}>
										<h3 className='text-xl'>{type.title}</h3>
										<p className='mt-1 text-muted-foreground'>{type.tagline}</p>
										<p className='mt-3 text-[1.0625rem] leading-relaxed'>
											{type.description[0]}
										</p>
										<ul className='mt-3 list-disc space-y-1 pl-5 leading-relaxed'>
											{type.traits.map(trait => (
												<li key={trait}>{trait}</li>
											))}
										</ul>
									</div>
								))}
							</div>
							{quiz.typesCompare && <TypesCompareTable quiz={quiz} />}
						</section>
					)}

					<section className='mt-10' aria-labelledby='faq'>
						<h2 id='faq' className='text-2xl sm:text-3xl'>
							Вопросы о тесте
						</h2>
						<div className='mt-5'>
							<FaqAccordion items={quiz.faq} />
						</div>
					</section>

					{posts.length > 0 && (
						<section className='mt-10' aria-labelledby='articles'>
							<h2 id='articles' className='text-2xl'>
								Почитать по теме
							</h2>
							<ul className='mt-4 space-y-3'>
								{posts.map(p => (
									<li key={p.slug}>
										<Link
											href={`/blog/${p.slug}`}
											className='font-semibold text-ink underline decoration-primary decoration-[0.1875rem] cursor-pointer underline-offset-4 hover:decoration-ink'
										>
											{p.title}
										</Link>
										<p className='text-sm text-muted-foreground'>
											{formatDescription(p.excerpt)}
										</p>
									</li>
								))}
							</ul>
						</section>
					)}
				</div>
			</QuizShell>

			{related.length > 0 && (
				<section
					className='container pt-6 pb-6'
					aria-labelledby='related'
					data-quiz-extra
				>
					<h2 id='related' className='text-2xl sm:text-3xl'>
						Похожие тесты
					</h2>
					<div className='mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
						{related.map(r => (
							<QuizCard key={r.slug} quiz={r} />
						))}
					</div>
					<nav
						aria-label='Разделы похожих тестов'
						className='mt-6 flex flex-wrap gap-5'
					>
						{sections.map(id => (
							<Link
								key={id}
								href={`/tests/category/${id}`}
								className='cursor-pointer font-semibold text-ink underline decoration-primary decoration-[0.1875rem] underline-offset-4 hover:decoration-ink'
							>
								{id === quiz.category
									? `Все тесты раздела «${category.title}»`
									: CATEGORIES[id].title}
							</Link>
						))}
					</nav>
				</section>
			)}
		</main>
	)
}
