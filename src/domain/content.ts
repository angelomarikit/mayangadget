import type { BlogPost, DemoState, MutationResult, PageDocument, SectionBlock } from './types'
import { slugify } from './commerce'

function fail(message: string): MutationResult {
  return { ok: false, message }
}

export function savePage(state: DemoState, page: PageDocument): MutationResult {
  if (page.title.trim().length < 2) return fail('Enter a page title.')
  const slug = slugify(page.slug)
  if (!slug) return fail('Enter a URL slug.')
  if (state.pages.some((item) => item.slug === slug && item.id !== page.id)) return fail('That URL slug is already used.')
  const next = { ...page, title: page.title.trim(), slug, body: page.body.trim() }
  const exists = state.pages.some((item) => item.id === page.id)
  return {
    ok: true,
    state: {
      ...state,
      pages: exists ? state.pages.map((item) => (item.id === page.id ? next : item)) : [next, ...state.pages],
    },
    message: page.policy && page.status === 'published'
      ? 'Preview updated. The business owner still has to approve this policy before a real launch.'
      : 'Page saved.',
  }
}

export function savePost(state: DemoState, post: BlogPost): MutationResult {
  if (post.title.trim().length < 2) return fail('Enter a title.')
  const slug = slugify(post.slug)
  if (!slug) return fail('Enter a URL slug.')
  if (state.posts.some((item) => item.slug === slug && item.id !== post.id)) return fail('That URL slug is already used.')
  const next = { ...post, title: post.title.trim(), slug, body: post.body.trim(), excerpt: post.excerpt.trim() }
  const exists = state.posts.some((item) => item.id === post.id)
  return {
    ok: true,
    state: { ...state, posts: exists ? state.posts.map((item) => (item.id === post.id ? next : item)) : [next, ...state.posts] },
    message: 'Article saved.',
  }
}

export function moderateFeedback(state: DemoState, id: string, status: 'published' | 'rejected' | 'pending'): MutationResult {
  if (!state.feedback.some((item) => item.id === id)) return fail('Feedback was not found.')
  return {
    ok: true,
    state: { ...state, feedback: state.feedback.map((item) => (item.id === id ? { ...item, status } : item)) },
    message: status === 'published' ? 'Feedback published to the preview.' : 'Feedback updated.',
  }
}

export function replaceSectionDraft(state: DemoState, sectionDraft: SectionBlock[]): MutationResult {
  return { ok: true, state: { ...state, sectionDraft } }
}
