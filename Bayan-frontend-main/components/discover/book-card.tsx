"use client"

import { memo } from "react"
import { BookCard as ExploreBookCard } from "@/components/explore/book-card"
import type { Book as ExploreBook } from "@/lib/types/explore"

type DiscoverBook = {
  id: string
  title: string
  author: string
  cover: string
  coverAccent?: string
  genre: string
  rating?: number
}

function toExploreBook(book: DiscoverBook): ExploreBook {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    category: book.genre,
    categoryColor: "#1D4ED8",
    cover: book.cover.startsWith("#") ? "/placeholder.svg" : book.cover,
    rating: book.rating ?? 0,
    year: 0,
  }
}

type BookCardProps = {
  book: DiscoverBook
  className?: string
  size?: "md" | "lg"
  onOpen?: (id: string) => void
}

export const BookCard = memo(function BookCard({ book, className, onOpen }: BookCardProps) {
  return (
    <ExploreBookCard
      book={toExploreBook(book)}
      variant="compact"
      className={className}
      onOpen={onOpen}
    />
  )
})
