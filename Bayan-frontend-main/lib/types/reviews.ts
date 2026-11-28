export interface Review {
  id: string
  name: string
  avatar?: string
  initials: string
  rating: number
  date: string
  timestamp: number
  text: string
  helpfulCount: number
}

export interface RatingDistribution {
  star: number
  count: number
}
