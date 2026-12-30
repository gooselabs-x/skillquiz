import { pageMetadata } from '@/lib/seo/metadata'
import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { ArticleStats } from '@/components/blog/ArticleStats'
import { ArticleCard } from '@/components/blog/ArticleCard'
import { relatedPosts, postQuizzes } from '@/lib/seo/related'
import { CATEGORIES } from '@/lib/quiz/categories'
import { notFound } from 'next/navigation'
import { getAllPosts, getPostBySlug } from '@/lib/api'
import markdownToHtml from '@/lib/helpers/markdownToHtml'
import { TocScrollspy } from '@/components/gooseui/toc-scrollspy'
import { PostTestsCard } from '@/components/blog/PostTestsCard'
import { PostCover } from '@/components/blog/PostCover'
import { Breadcrumbs } from '@/components/seo/Breadcrumbs'
import { JsonLd } from '@/components/seo/JsonLd'
import { QuizCard } from '@/components/quiz/QuizCard'
import { AdSection } from '@/components/ads'
import { toCard } from '@/lib/quiz/catalog'
import { absoluteUrl, ADS_MODE, SITE } from '@/lib/site'
import { cn, formatDate, formatDescription } from '@/lib/utils'
import { readingMinutes } from '@/lib/utils/reading'
import styles from '@/components/blog/markdown.module.css'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export function generateStaticParams() {
	return getAllPosts().map(p => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params
	const post = getPostBySlug(slug)
	if (!post) return {}
	return pageMetadata({
		path: `/blog/${post.slug}`,
		title: post.title,
		description: post.excerpt,
		image: `/blog/${post.slug}/opengraph-image`,
		article: {
			author: post.author.name,
			publishedTime: post.date,
			modifiedTime: post.updated ?? post.date
		}
	})
}

export default async function PostPage({ params }: Props) {
	const { slug } = await params
	const post = getPostBySlug(slug)
	if (!post) notFound()

	const { html, headings, images } = markdownToHtml(post.content)
	const url = `${SITE.url}/blog/${post.slug}`
	const quizzes = postQuizzes(post)
	const tests = quizzes.filter(q => post.tests.includes(q.slug)).map(toCard)
	const extra = quizzes.filter(q => post.moreTests.includes(q.slug))
	const sections = [...new Set(quizzes.map(q => q.category))]
	const others = relatedPosts(post)
	const author = post.author
	const articleImages = [
		...(post.coverImage
			? [{ url: post.coverImage, alt: post.coverAlt, caption: post.coverAlt }]
			: []),
		...images
	]

	return (
		<main>
			<JsonLd
				data={{
					'@context': 'https://schema.org',
					'@type': 'BlogPosting',
					headline: post.title,
					description: post.excerpt,
					image: articleImages.map(i => ({
						'@type': 'ImageObject',
						url: absoluteUrl(i.url),
						caption: i.caption ?? i.alt,
						description: i.alt
					})),
					mentions: quizzes.map(q => ({
						'@type': 'WebPage',
						url: absoluteUrl('/tests/' + q.slug),
						name: q.title
					})),
					articleSection: sections.map(id => CATEGORIES[id].title),
					datePublished: post.date,
					dateModified: post.updated ?? post.date,
					author: {
						'@type': author.type ?? 'Person',
						name: author.name,
						image: author.picture ? absoluteUrl(author.picture) : undefined,
						url: author.url ? absoluteUrl(author.url) : undefined
					},
					publisher: { '@id': `${SITE.url}#organization` },
					mainEntityOfPage: { '@type': 'WebPage', '@id': url },
					inLanguage: 'ru'
				}}
			/>
			<Breadcrumbs
				items={[
					{ name: 'Главная', url: '/' },
					{ name: 'Блог', url: '/blog' },
					{ name: post.title, url: `/blog/${post.slug}` }
				]}
			/>
			<article className='container pb-10'>
				<PostCover
					src={post.coverImage}
					alt={post.coverAlt}
					first
					sizes='(min-width: 90rem) 86rem, 100vw'
					className='rounded-3xl border sm:aspect-[2/1] lg:aspect-[5/2]'
				/>
				<header className='mt-6 lg:mt-8'>
					<h1 className='text-3xl leading-[1.1] text-balance sm:text-5xl lg:text-6xl'>
						{post.title}
					</h1>
					<div className='mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 text-xs text-muted-foreground sm:text-sm'>
						<div className='flex items-center gap-3'>
							{author.picture && (
								<Image
									src={author.picture}
									alt=''
									width={40}
									height={40}
									className='rounded-full'
								/>
							)}
							<div>
								{author.url ? (
									<Link
										rel='author'
										href={author.url}
										className='cursor-pointer font-semibold text-foreground underline underline-offset-4'
									>
										{author.name}
									</Link>
								) : (
									author.name
								)}
								<div className='mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1'>
									<time dateTime={post.date}>{formatDate(post.date, 'ru-RU')}</time>
									<span aria-hidden='true'>·</span>
									<span>{readingMinutes(post.content)} мин чтения</span>
									{post.updated && post.updated !== post.date && (
										<span>Обновлено <time dateTime={post.updated}>{formatDate(post.updated, 'ru-RU')}</time></span>
									)}
								</div>
							</div>
						</div>
						<ArticleStats key={post.slug} postId={post.slug} />
					</div>
					<p className='mt-4 text-lg leading-snug text-pretty text-muted-foreground sm:text-xl'>
						{formatDescription(post.excerpt)}
					</p>
				</header>
				<div
					className={cn(
						'mt-8 grid gap-8 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.6fr)] xl:mt-12 xl:gap-10',
						ADS_MODE === 'off'
							? 'mx-auto max-w-[69rem]'
							: 'xl:grid-cols-[minmax(14rem,1fr)_minmax(0,2.6fr)_18.75rem]'
					)}
				>
					<aside className='mx-auto w-full min-w-0 max-w-3xl self-start space-y-6 lg:sticky lg:top-[calc(var(--chrome-h,4rem)+1.5rem)] lg:max-h-[calc(100dvh-var(--chrome-h,4rem)-3rem)] lg:overflow-y-auto [scrollbar-width:thin]'>
						{headings.length > 0 && (
							<TocScrollspy
								items={headings}
								labels={{ nav: 'Оглавление', title: 'Оглавление' }}
								offset={88}
								sticky={false}
								className='rounded-3xl border bg-card p-5 [&>p]:font-heading [&>p]:text-lg [&>p]:font-bold'
								listClassName='[&_a]:py-1 [&_a]:text-sm [&_a[aria-current]]:underline [&_a[aria-current]]:decoration-primary [&_a[aria-current]]:decoration-2 [&_a[aria-current]]:underline-offset-4'
							/>
						)}
						{tests.length > 0 && (
							<div className='hidden lg:block'>
								<PostTestsCard tests={tests} />
							</div>
						)}
					</aside>
					<div className='mx-auto w-full max-w-3xl min-w-0'>
						<div
							className={styles.markdown}
							dangerouslySetInnerHTML={{ __html: html }}
						/>
						<AdSection place='article-inline' />
					</div>
					{ADS_MODE !== 'off' && (
						<aside
							aria-label='Реклама'
							className='hidden xl:block'
							data-no-print
						>
							<div className='sticky top-[calc(var(--chrome-h,4rem)+1.5rem)]'>
								<AdSection place='article-sidebar' />
							</div>
						</aside>
					)}
				</div>
			</article>

			{tests.length > 0 && (
				<section
					className='container pb-10 lg:hidden'
					aria-labelledby='post-tests'
				>
					<h2 id='post-tests' className='text-2xl'>
						Тесты из статьи
					</h2>
					<div className='mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
						{tests.map(t => (
							<QuizCard key={t.slug} quiz={t} />
						))}
					</div>
				</section>
			)}

			{extra.length > 0 && (
				<section className='container pb-10' aria-labelledby='post-extra'>
					<h2 id='post-extra' className='text-2xl'>
						Другие тесты по теме
					</h2>
					<ul className='mt-4 grid gap-4 sm:grid-cols-2'>
						{extra.map(q => (
							<li key={q.slug}>
								<Link
									href={`/tests/${q.slug}`}
									className='cursor-pointer font-semibold text-ink underline decoration-primary decoration-2 underline-offset-4 hover:decoration-ink'
								>
									{q.title}
								</Link>
								<p className='mt-1 text-muted-foreground'>{q.question}</p>
							</li>
						))}
					</ul>
				</section>
			)}
			<nav
				aria-label='Разделы тестов по теме'
				className='container flex flex-wrap gap-4 pb-10'
			>
				{sections.map(id => (
					<Link
						key={id}
						href={`/tests/category/${id}`}
						className='cursor-pointer font-semibold underline underline-offset-4'
					>
						{CATEGORIES[id].title}
					</Link>
				))}
			</nav>
			{others.length > 0 && (
				<section className='container pb-10' aria-labelledby='post-more'>
					<h2 id='post-more' className='text-2xl'>
						Читайте также
					</h2>
					<div className='mt-5 grid gap-4 md:grid-cols-3'>
						{others.map(p => (
							<ArticleCard
								key={p.slug}
								as='h3'
								title={p.title}
								excerpt={p.excerpt}
								slug={p.slug}
								date={p.date}
								cover={p.coverImage}
								coverAlt={p.coverAlt}
								sizes='(min-width: 48rem) 33vw, 100vw'
							/>
						))}
					</div>
				</section>
			)}
		</main>
	)
}
