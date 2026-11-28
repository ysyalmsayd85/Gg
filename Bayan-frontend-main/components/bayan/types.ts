export interface BookThumbnail {
  id: string
  title: string
  author: string
  cover: string
}

export type MessageReaction = "like" | "dislike"

export interface ChatImage {
  id: string
  url: string
  width: number
  height: number
  alt?: string
}

export interface ChatMessageData {
  id: string
  role: "user" | "assistant"
  content: string
  books?: BookThumbnail[]
  images?: ChatImage[]
  streaming?: boolean
  timestamp?: string
  createdAt?: string
  reaction?: MessageReaction | null
  bookmarked?: boolean
  /** True while the id is client-generated and unknown to the server. */
  isLocal?: boolean
}

export interface SearchMatch {
  messageId: string
  index: number
}
