const SENTENCE_BOUNDARIES = /(?<=[.!?؟！。۔])\s+/

export function extractSentence(
  paragraph: string,
  selectionStart: number,
  selectionEnd: number,
): string {
  const sentences = paragraph.split(SENTENCE_BOUNDARIES)
  let charCount = 0

  for (const sentence of sentences) {
    const sentenceEnd = charCount + sentence.length
    if (selectionStart >= charCount && selectionEnd <= sentenceEnd) {
      return sentence
    }
    charCount = sentenceEnd + 1
  }

  return paragraph
}

export function extractSentenceFromSelection(
  paragraph: string,
  selectedText: string,
): string {
  const index = paragraph.indexOf(selectedText)
  if (index === -1) return paragraph

  return extractSentence(paragraph, index, index + selectedText.length)
}
