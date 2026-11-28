// Book models. The canonical `Book` / `BookDetail` types live in `./explore`
// (the de-facto source of truth used by the explore/search/library surfaces and
// the book store). This module re-exports them under the generic `books` path
// so that a competing `Book` shape can never exist here and silently drift from
// the real model.

export type { Book, BookDetail } from './explore'
export type { Book as ExploreBook } from './explore'