'use client'

import { Languages, BookOpen, MessageSquareQuote, MapPin, GraduationCap, Bookmark, BookmarkCheck, BookMarked, Loader2, AlertCircle } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { Button } from '@/components/ui/button'
import { PronunciationButton } from './pronunciation-button'
import type { TranslationState } from '@/lib/stores/reader-store'
import type { Chapter } from '@/lib/types/reader'

interface WordDetailsContentProps {
  translation: TranslationState
  bookTitle: string
  bookAuthor?: string
  sentence?: string
  chapter?: Chapter | null
  page?: number
  /** FP-4: vocabulary save affordances (omitted on the saved-word view). */
  isSaved?: boolean
  saving?: boolean
  onSave?: () => void
  onRetry?: () => void
  onGoToReview?: () => void
}

export function WordDetailsContent({
  translation,
  bookTitle,
  bookAuthor,
  sentence,
  chapter,
  page,
  isSaved = false,
  saving = false,
  onSave,
  onRetry,
  onGoToReview,
}: WordDetailsContentProps) {
  const { t } = useLanguage()
  const {
    selectedText,
    translatedText,
    isTranslating,
    error,
    phonetic,
    partOfSpeech,
    definitions,
    examples,
    alternatives,
    difficulty,
    root,
    audioUrls,
  } = translation

  const hasPronunciation = audioUrls?.american || audioUrls?.british || audioUrls?.slow

  return (
    <div className="space-y-5">
      {/* Word Information */}
      <section>
        <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Languages className="size-3.5" />
          {t('reader.details_word_info') ?? 'Word'}
        </h3>
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-lg font-bold" dir="ltr">
            {selectedText}
          </p>
          {(phonetic || partOfSpeech || root) && (
            <p className="mt-1 text-sm text-muted-foreground">
              {phonetic && <span dir="ltr">{phonetic}</span>}
              {phonetic && partOfSpeech && <span className="mx-1.5">·</span>}
              {partOfSpeech && <span className="italic">{partOfSpeech}</span>}
              {root && (phonetic || partOfSpeech) && <span className="mx-1.5">·</span>}
              {root && (
                <span>
                  {t('reader.details_root') ?? 'Root'}: {root}
                </span>
              )}
            </p>
          )}
          {translatedText && (
            <p className="mt-2 text-sm leading-relaxed">{translatedText}</p>
          )}
          {typeof difficulty === 'number' && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t('reader.details_difficulty') ?? 'Difficulty'}: {difficulty}/5
            </p>
          )}
        </div>
      </section>

      {isTranslating ? (
        // FP-4: per-field loading state — skeleton until the translation lands.
        <div role="status" data-testid="word-details-loading" className="space-y-4" aria-live="polite">
          <div className="space-y-2">
            <div className="h-3.5 w-2/5 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-3/4 animate-pulse rounded bg-muted" />
          </div>
          <div className="flex gap-2">
            <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
            <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
          </div>
          <div className="space-y-1.5">
            <div className="h-10 animate-pulse rounded-lg bg-muted" />
            <div className="h-10 animate-pulse rounded-lg bg-muted" />
            <div className="h-10 animate-pulse rounded-lg bg-muted" />
          </div>
        </div>
      ) : error ? (
        // FP-4: per-field error state with a retry that re-runs the same
        // context-aware translation.
        <div
          role="alert"
          data-testid="word-details-error"
          className="flex flex-col items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center"
        >
          <AlertCircle className="size-5 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {t('reader.translation_error') ?? 'Translation failed'}
          </p>
          {onRetry && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="word-details-retry"
              onClick={onRetry}
            >
              <Loader2 className="size-3.5" />
              {t('common.retry') ?? 'Retry'}
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Pronunciation */}
          {hasPronunciation && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <GraduationCap className="size-3.5" />
                {t('reader.details_pronunciation') ?? 'Pronunciation'}
              </h3>
              <div className="flex flex-wrap gap-2">
                {audioUrls?.american && (
                  <PronunciationButton
                    text={selectedText}
                    audioUrls={{ american: audioUrls.american }}
                    size="md"
                    className="rounded-lg bg-muted/50 px-3 py-1.5 text-sm"
                  />
                )}
                {audioUrls?.british && (
                  <PronunciationButton
                    text={selectedText}
                    audioUrls={{ british: audioUrls.british }}
                    size="md"
                    className="rounded-lg bg-muted/50 px-3 py-1.5 text-sm"
                  />
                )}
                {audioUrls?.slow && (
                  <PronunciationButton
                    text={selectedText}
                    audioUrls={{ slow: audioUrls.slow }}
                    size="md"
                    className="rounded-lg bg-muted/50 px-3 py-1.5 text-sm"
                  />
                )}
              </div>
            </section>
          )}

          {/* Meanings / Definitions */}
          {definitions && definitions.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <BookOpen className="size-3.5" />
                {t('reader.details_meanings') ?? 'Meanings'}
              </h3>
              <ol className="space-y-2 list-decimal list-inside">
                {definitions.map((def, i) => (
                  <li key={i} className="rounded-lg bg-muted/50 p-3">
                    <p className="text-sm font-medium">{def.meaning}</p>
                    {def.context && (
                      <p className="mt-0.5 text-xs text-muted-foreground italic">{def.context}</p>
                    )}
                    {def.examples && def.examples.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5">
                        {def.examples.map((ex, j) => (
                          <li key={j} className="text-xs text-muted-foreground">
                            &ldquo;{ex}&rdquo;
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Alternative meanings */}
          {alternatives && alternatives.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Languages className="size-3.5" />
                {t('reader.details_alternatives') ?? 'Other meanings'}
              </h3>
              <div className="space-y-1.5">
                {alternatives.map((alt, i) => (
                  <div key={i} className="rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-xs font-medium italic text-muted-foreground">
                      {alt.part_of_speech}
                    </span>
                    <span className="mx-1.5 text-muted-foreground">·</span>
                    <span className="text-sm">{alt.meaning}</span>
                    {alt.context && (
                      <span className="ms-1.5 text-xs text-muted-foreground">({alt.context})</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Examples */}
          {examples && examples.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <MessageSquareQuote className="size-3.5" />
                {t('reader.details_examples') ?? 'Examples'}
              </h3>
              <div className="space-y-2">
                {examples.map((ex, i) => (
                  <div key={i} className="rounded-lg bg-muted/50 p-3">
                    <p className="text-sm italic">&ldquo;{ex.sentence}&rdquo;</p>
                    {ex.translation && (
                      <p className="mt-1 text-xs text-muted-foreground">{ex.translation}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Context */}
          {bookTitle || sentence || chapter ? (
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <MapPin className="size-3.5" />
                {t('reader.details_context') ?? 'Context'}
              </h3>
              <div className="rounded-lg bg-muted/50 p-3 space-y-1.5">
                <p className="text-sm">
                  <span className="text-muted-foreground">{t('reader.details_book') ?? 'Book'}: </span>
                  {bookTitle}
                </p>
                {bookAuthor && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{t('reader.details_author') ?? 'Author'}: </span>
                    {bookAuthor}
                  </p>
                )}
                {sentence && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{t('reader.details_sentence') ?? 'Sentence'}: </span>
                    <span className="italic">&ldquo;{sentence}&rdquo;</span>
                  </p>
                )}
                {chapter && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{t('reader.chapter_label') ?? 'Chapter'}: </span>
                    {chapter.title}
                  </p>
                )}
                {typeof page === 'number' && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{t('reader.page') ?? 'Page'}: </span>
                    {page}
                  </p>
                )}
              </div>
            </section>
          ) : null}

          {/* FP-4: save to vocabulary + link to Review. */}
          {(onSave || isSaved) && (
            <section data-testid="word-details-save-section" className="border-t pt-4">
              {isSaved ? (
                <div
                  role="status"
                  data-testid="word-details-saved"
                  className="flex flex-col items-center gap-2 rounded-lg bg-green-500/10 p-4 text-center"
                >
                  <BookmarkCheck className="size-5 text-green-600" />
                  <p className="text-sm font-medium text-green-700 dark:text-green-400">
                    {t('reader.saved_to_vocabulary') ?? 'Saved to vocabulary'}
                  </p>
                  {onGoToReview && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="word-details-review-link"
                      onClick={onGoToReview}
                    >
                      <BookMarked className="size-3.5" />
                      {t('review.start') ?? 'Start Review'}
                    </Button>
                  )}
                </div>
              ) : (
                <Button
                  type="button"
                  className="w-full"
                  data-testid="word-details-save"
                  onClick={onSave}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Bookmark className="size-3.5" />
                  )}
                  {t('reader.save_to_vocabulary') ?? 'Save to vocabulary'}
                </Button>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}