import { getAllPosts } from '@/lib/api'
import { getQuiz } from '@/lib/quiz/catalog'
import type { AnyQuiz } from '@/lib/quiz/types'
import type { Post } from '@/lib/types/post'

/** Учитываем обе стороны редакционных связей. Дата разрешает равенство. */
export function relatedPosts(post: Post, posts = getAllPosts()) {
	const tests = new Set([...post.tests, ...post.moreTests])
	const score = (p: Post) => {
		const index = post.related.indexOf(p.slug)
		if (index !== -1) return 1000 - index
		return (
			(p.related.includes(post.slug) ? 100 : 0) +
			[...p.tests, ...p.moreTests].filter(t => tests.has(t)).length
		)
	}
	return posts
		.filter(p => p.slug !== post.slug)
		.sort((a, b) => score(b) - score(a))
		.slice(0, 3)
}

export function quizPosts(quiz: AnyQuiz, posts = getAllPosts()) {
	const score = (p: Post) => {
		if (p.tests[0] === quiz.slug) return 100
		if (p.tests.includes(quiz.slug)) return 50
		if (p.moreTests.includes(quiz.slug)) return 20
		return p.tests.filter(t => quiz.related.includes(t)).length
	}
	return posts
		.filter(p => score(p) > 0)
		.sort((a, b) => score(b) - score(a))
		.slice(0, 3)
}

export function postQuizzes(post: Post) {
	return [...post.tests, ...post.moreTests]
		.map(getQuiz)
		.filter(q => q !== undefined)
}
