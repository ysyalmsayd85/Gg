"use client"

import { useCallback, useState, type RefObject } from "react"
import { toast } from "sonner"
import { useTranslationEnhanced } from "./use-translation-enhanced"
import { useVocabulary } from "./use-vocabulary"
import { useLanguage } from "./use-language"
import { extractSentenceFromSelection } from "@/lib/utils/sentence-extraction"
import type { BookMeta, HighlightAnchor } from "@/lib/types/reader"
import type { LanguageCode } from "@/lib/stores/language-store"

export interface TranslationPopupState {
  open: boolean
  top: number
  left: number
  text: string
  anchor?: HighlightAnchor
  paragraphIndex?: number
}

export interface WordDetailsState {
  open: boolean
  sentence?: string
  paragraphIndex?: number
}

interface ReaderTranslationDeps {
  contentRef: RefObject<HTMLDivElement | null>
  book: BookMeta
  bookId?: string
  paragraphs: string[]
  setChromeVisible: (value: boolean | ((prev: boolean) => boolean)) => void
  t: (key: string) => string
}

/**
 * Tap-to-translate and vocabulary subsystem of the reader. Owns the word
 * translation popup (TranslationPopup) and the word details sheet/panel, and
 * wraps the enhanced translation + vocabulary hooks that back them.
 */
export function useReaderTranslation({
  contentRef,
  book,
  bookId,
  paragraphs,
  setChromeVisible,
  t,
}: ReaderTranslationDeps) {
  const { language } = useLanguage()
  const translation = useTranslationEnhanced()
  const { saveWord, isWordSaved } = useVocabulary()

  const [translationPopup, setTranslationPopup] = useState<TranslationPopupState>({
    open: false,
    top: 0,
    left: 0,
    text: "",
  })
  const [wordDetails, setWordDetails] = useState<WordDetailsState>({
    open: false,
  })
  const [savingWord, setSavingWord] = useState(false)

  // Word-level tap handler for tap-to-translate. Closes the selection layers,
  // then anchors the popup above the tapped word using its bounding rect.
  const openTranslationAt = useCallback(
    (wordText: string, paragraphIndex: number, rect: DOMRect) => {
      const container = contentRef.current
      if (!container || !wordText.trim()) return

      // Calculate position above the tapped word
      const containerRect = container.getBoundingClientRect()
      const top = rect.top - containerRect.top + container.scrollTop - 12
      const left = rect.left - containerRect.left + rect.width / 2

      // Extract sentence context for better translation
      const paragraph = paragraphs[paragraphIndex] ?? ""
      const sentence = extractSentenceFromSelection(paragraph, wordText)

      // Check cache first, then translate
      const cached = translation.getCachedTranslation(wordText)
      if (!cached) {
        translation.translateWord(wordText, {
          sentence,
          paragraph,
          bookTitle: book.title,
          bookAuthor: book.author,
        })
      } else {
        translation.translateWord(wordText)
      }

      setTranslationPopup({
        open: true,
        top,
        left,
        text: wordText,
        paragraphIndex,
      })
      setChromeVisible(false)
    },
    [contentRef, paragraphs, book, translation, setChromeVisible],
  )

  const closeTranslationPopup = useCallback(() => {
    setTranslationPopup((p) => ({ ...p, open: false }))
    translation.clearTranslation()
  }, [translation])

  // Scroll closes the popup without wiping the cached translation state.
  const closeTranslationPopupOnScroll = useCallback(() => {
    setTranslationPopup((p) => (p.open ? { ...p, open: false } : p))
  }, [])

  // Surface taps claim the popup (and clear the translation) before the
  // chrome visibility toggle gets a chance to run.
  const consumeSurfaceTap = useCallback(() => {
    if (!translationPopup.open) return false
    setTranslationPopup((p) => ({ ...p, open: false }))
    translation.clearTranslation()
    return true
  }, [translationPopup.open, translation])

  const closeWordDetails = useCallback(() => setWordDetails({ open: false }), [])

  const handleTranslationPopupSave = useCallback(async () => {
    const text = translation.selectedText
    if (!text) return
    try {
      await saveWord({
        word: text,
        translation: translation.translatedText,
        sourceLanguage: (translation.sourceLanguage ?? "auto") as LanguageCode,
        targetLanguage: language,
        bookId: bookId ?? undefined,
        bookTitle: book.title,
        sentence:
          typeof translationPopup.paragraphIndex === "number"
            ? extractSentenceFromSelection(paragraphs[translationPopup.paragraphIndex] ?? "", text)
            : undefined,
        paragraphIndex: translationPopup.paragraphIndex,
        page: book.currentPage,
        phonetic: translation.phonetic,
        partOfSpeech: translation.partOfSpeech,
      })
      toast.success(t("reader.word_saved") ?? "Added to vocabulary")
    } catch {
      toast.error(t("vocab.save_failed") ?? "Could not save word")
    }
  }, [translation, saveWord, language, bookId, book, translationPopup.paragraphIndex, paragraphs, t])

  const handleTranslationPopupDetails = useCallback(() => {
    const paraIdx = translationPopup.paragraphIndex
    const sentence =
      typeof paraIdx === "number"
        ? extractSentenceFromSelection(paragraphs[paraIdx] ?? "", translation.selectedText)
        : undefined
    setTranslationPopup((p) => ({ ...p, open: false }))
    setWordDetails({ open: true, sentence, paragraphIndex: paraIdx })
  }, [translationPopup.paragraphIndex, paragraphs, translation.selectedText])

  // FP-4: save-from-word-details. Posts the current word through the same
  // vocabulary path as the popup save, tagging it with the sentence/paragraph
  // context the details panel was opened from.
  const handleWordDetailsSave = useCallback(async () => {
    const text = translation.selectedText
    if (!text || savingWord) return
    setSavingWord(true)
    try {
      await saveWord({
        word: text,
        translation: translation.translatedText,
        sourceLanguage: (translation.sourceLanguage ?? "auto") as LanguageCode,
        targetLanguage: language,
        bookId: bookId ?? undefined,
        bookTitle: book.title,
        sentence: wordDetails.sentence,
        paragraphIndex: wordDetails.paragraphIndex,
        page: book.currentPage,
        phonetic: translation.phonetic,
        partOfSpeech: translation.partOfSpeech,
      })
      toast.success(t("reader.word_saved") ?? "Added to vocabulary")
    } catch {
      toast.error(t("vocab.save_failed") ?? "Could not save word")
    } finally {
      setSavingWord(false)
    }
  }, [translation, saveWord, language, bookId, book, wordDetails.sentence, wordDetails.paragraphIndex, savingWord, t])

  // FP-4: retry re-runs the translation with the same context the panel was
  // opened with (sentence + paragraph), preserving the AbortController
  // cancellation of the enhanced hook.
  const handleWordDetailsRetry = useCallback(() => {
    const text = translation.selectedText
    if (!text) return
    if (typeof wordDetails.paragraphIndex === "number") {
      translation.translateWord(text, {
        sentence: wordDetails.sentence,
        paragraph: paragraphs[wordDetails.paragraphIndex] ?? undefined,
        bookTitle: book.title,
        bookAuthor: book.author,
      })
    } else {
      translation.translateWord(text)
    }
  }, [translation, wordDetails.sentence, wordDetails.paragraphIndex, paragraphs, book])

  return {
    translation,
    translationPopup,
    wordDetails,
    isWordSaved,
    savingWord,
    openTranslationAt,
    closeTranslationPopup,
    closeTranslationPopupOnScroll,
    closeWordDetails,
    consumeSurfaceTap,
    handleTranslationPopupSave,
    handleTranslationPopupDetails,
    handleWordDetailsSave,
    handleWordDetailsRetry,
  }
}