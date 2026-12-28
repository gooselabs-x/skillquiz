import type { Metadata } from 'next'
import { SITE, absoluteUrl } from '@/lib/site'
import { NOINDEX } from './noindex'

type PageOptions = {
	path: string
	title: string
	description: string
	image?: string
	article?: { publishedTime: string; modifiedTime: string; author: string }
	noindex?: boolean
}

// Next заменяет вложенные объекты metadata целиком, включая alternates.types.
export function pageMetadata({ path, title, description, image, article, noindex }: PageOptions): Metadata {
	const images = [{ url: image ?? '/opengraph-image', width: 1200, height: 630, alt: image ? title : SITE.shortDescription }]
	return {
		title: path === '/' ? { absolute: `${title} | ${SITE.name}` } : title,
		description,
		alternates: {
			canonical: path,
			types: { 'application/rss+xml': absoluteUrl('/rss.xml') }
		},
		...(noindex && { robots: NOINDEX }),
		...(article && { authors: [{ name: article.author }] }),
		openGraph: {
			...(article
				? { type: 'article', publishedTime: article.publishedTime, modifiedTime: article.modifiedTime }
				: { type: 'website' }),
			url: absoluteUrl(path),
			siteName: SITE.name,
			locale: SITE.locale,
			title,
			description,
			images
		},
		twitter: {
			card: 'summary_large_image',
			title,
			description,
			images
		}
	}
}
