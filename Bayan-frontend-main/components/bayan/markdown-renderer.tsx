'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSanitize from 'rehype-sanitize'
import { isValidElement, useMemo, type ReactNode } from 'react'
import type { Components } from 'react-markdown'
import { PremiumCodeBlock } from './premium/code-block'

interface MarkdownRendererProps {
  content: string
  /** When set, plain-text occurrences are wrapped in scrollable highlight marks. */
  searchQuery?: string
  /** Appends an animated typing cursor after the last rendered block. */
  streaming?: boolean
}

export type { MarkdownRendererProps }

interface HastNode {
  type: string
  value?: string
  tagName?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

const MARK_CLASSNAMES = ['rounded-sm', 'bg-yellow-300/70', 'px-0.5', 'text-black']

/**
 * Walks the sanitized hast tree and wraps query matches in <mark> elements.
 * Runs after rehype-sanitize so injected marks cannot bypass sanitization;
 * ordinals are document-order and align with the match indexes computed in
 * use-ai-chat so `scrollIntoView` can target `[data-search-match="n"]`.
 */
function highlightMatches(node: HastNode, lowerQuery: string, counter: { count: number }): void {
  if (!node.children || lowerQuery.length === 0) return
  const nextChildren: HastNode[] = []
  for (const child of node.children) {
    if (child.type === 'text' && typeof child.value === 'string' && child.value.toLowerCase().includes(lowerQuery)) {
      const value = child.value
      const lower = value.toLowerCase()
      let cursor = 0
      let idx = lower.indexOf(lowerQuery)
      while (idx !== -1) {
        if (idx > cursor) nextChildren.push({ type: 'text', value: value.slice(cursor, idx) })
        nextChildren.push({
          type: 'element',
          tagName: 'mark',
          properties: {
            className: [...MARK_CLASSNAMES],
            dataSearchMatch: counter.count++,
          },
          children: [{ type: 'text', value: value.slice(idx, idx + lowerQuery.length) }],
        })
        cursor = idx + lowerQuery.length
        idx = lower.indexOf(lowerQuery, cursor)
      }
      if (cursor < value.length) nextChildren.push({ type: 'text', value: value.slice(cursor) })
    } else {
      highlightMatches(child, lowerQuery, counter)
      nextChildren.push(child)
    }
  }
  node.children = nextChildren
}

function nodeToText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeToText).join('')
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode }
    return nodeToText(props.children)
  }
  return ''
}

const safeComponents: Components = {
  a: ({ children, href, ...props }) => {
    if (href && (href.startsWith('javascript:') || href.startsWith('data:'))) {
      return <span>{children}</span>
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      >
        {children}
      </a>
    )
  },
  pre: ({ children }) => {
    const first = Array.isArray(children) ? children[0] : children
    if (isValidElement(first)) {
      const props = first.props as { className?: string; children?: ReactNode }
      const language = /language-([\w+-]+)/.exec(props.className ?? '')?.[1] ?? 'text'
      return <PremiumCodeBlock code={nodeToText(props.children)} language={language} />
    }
    return <pre>{children}</pre>
  },
}

export function MarkdownRenderer({ content, searchQuery, streaming }: MarkdownRendererProps) {
  const trimmedQuery = searchQuery?.trim().toLowerCase() ?? ''

  const rehypePlugins = useMemo(() => {
    if (!trimmedQuery) return [rehypeSanitize]
    return [
      rehypeSanitize,
      () => (tree: unknown) => highlightMatches(tree as HastNode, trimmedQuery, { count: 0 }),
    ]
  }, [trimmedQuery])

  return (
    <div className={`prose prose-sm max-w-none dark:prose-invert ${streaming ? 'md-typing' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={rehypePlugins}
        components={safeComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
