// Shared types + Arabic mock content for the in-app reader.
// All components are "dumb" — this data is passed in via props.

export type ReaderTheme = "day" | "night" | "warm" | "cool"

export interface ThemePreset {
  id: ReaderTheme
  label: string
  swatchBg: string
  swatchFg: string
}

export const themePresets: ThemePreset[] = [
  { id: "day", label: "نهاري", swatchBg: "#ffffff", swatchFg: "#1e293b" },
  { id: "night", label: "ليلي", swatchBg: "#0f1620", swatchFg: "#e2e8f0" },
  { id: "warm", label: "دافئ", swatchBg: "#f6ecd9", swatchFg: "#4a3b28" },
  { id: "cool", label: "بارد", swatchBg: "#e8f1f5", swatchFg: "#22333f" },
]

export interface ReaderThemeColors {
  bg: string
  surface: string
  text: string
  muted: string
  border: string
}

export const themeColors: Record<ReaderTheme, ReaderThemeColors> = {
  day: { bg: "#ffffff", surface: "#f8fafc", text: "#1e293b", muted: "#64748b", border: "#e2e8f0" },
  night: { bg: "#0f1620", surface: "#1a2332", text: "#e2e8f0", muted: "#94a3b8", border: "#2a3646" },
  warm: { bg: "#f6ecd9", surface: "#efe2c8", text: "#4a3b28", muted: "#8a7a5f", border: "#e0cfac" },
  cool: { bg: "#e8f1f5", surface: "#dbe9f0", text: "#22333f", muted: "#5a7280", border: "#c4dae4" },
}

export interface Bookmark {
  id: string
  page: number
  label: string
  savedAt: string
}

export interface Note {
  id: string
  page: number
  quote: string
  note?: string
  color: string
  createdAt: string
}

export interface BookMeta {
  title: string
  author: string
  currentPage: number
  totalPages: number
}

export const mockBook: BookMeta = {
  title: "حديقة النبي",
  author: "جبران خليل جبران",
  currentPage: 45,
  totalPages: 300,
}

export const mockBookmarks: Bookmark[] = [
  { id: "b1", page: 12, label: "المقدمة", savedAt: "منذ 3 أيام" },
  { id: "b2", page: 45, label: "الفصل الثالث — الحكمة", savedAt: "منذ يوم واحد" },
  { id: "b3", page: 88, label: "عن الحرية", savedAt: "منذ 6 ساعات" },
  { id: "b4", page: 133, label: "رسائل إلى صديق", savedAt: "منذ ساعتين" },
  { id: "b5", page: 201, label: "خاتمة الجزء الأول", savedAt: "منذ 20 دقيقة" },
]

export const mockNotes: Note[] = [
  {
    id: "n1",
    page: 45,
    quote: "الجمالُ ليس في الوجهِ، الجمالُ ضوءٌ في القلب.",
    note: "اقتباس أحبه كثيرًا — أستشهد به.",
    color: "#059669",
    createdAt: "منذ يوم واحد",
  },
  {
    id: "n2",
    page: 52,
    quote: "قد تنسى مَن ضحكتَ معه، لكنك لن تنسى مَن بكيتَ معه.",
    color: "#1D4ED8",
    createdAt: "منذ يومين",
  },
  {
    id: "n3",
    page: 67,
    quote: "الحياةُ ظلامٌ إن لم يكن هناك اندفاع، وكلُّ اندفاعٍ أعمى إن لم تكن هناك معرفة.",
    note: "مرتبط بفكرة العمل الواعي.",
    color: "#d97706",
    createdAt: "منذ 4 أيام",
  },
]

// Dummy Arabic book text for the reading area.
export const mockPageParagraphs: string[] = [
  "في صباحٍ من صباحاتِ الخريف، جلس المصطفى تحت شجرة الزيتون العتيقة، يتأمل المدينةَ البعيدة وهي تستيقظ على وقعِ أجراسٍ خافتة. كانت الشمسُ تتسلل بين الأغصان، فترسم على الأرضِ خيوطًا من ذهبٍ ترتجف مع كلِّ نسمةٍ عابرة.",
  "واقتربَ منه فتىً من أهل المدينة، وسألَه عن معنى المعرفة، فابتسمَ المصطفى ابتسامةً طويلة، ثم قال: المعرفةُ ليست ما تجمعُه من الكتب، بل ما يبقى فيك حين تنسى كلَّ ما قرأت. إنها الأثرُ الذي تتركه التجربةُ في أعماقِ الروح.",
  "وأنصتَ الفتى، فتابع المصطفى حديثه: تعلّمْ أن تُصغيَ إلى الصمتِ كما تُصغي إلى الكلام، فبينهما تنبتُ الحكمة. ومَن أرادَ أن يفهم النهر، فليجلسْ على ضفتِه طويلًا، لا أن يحاولَ الإمساكَ بمائه بين كفّيه.",
  "ثم أشارَ إلى البحرِ في الأفق وقال: انظرْ كيف يمنحُ البحرُ نفسَه للسحابِ دون أن ينقص، ويعودُ إليه المطرُ دون أن يزيد. هكذا هي الروحُ الكريمة، تُعطي فتمتلئ، وتبذلُ فتزداد سَعة.",
  "وحين مالت الشمسُ نحو الغروب، نهضَ المصطفى واقفًا، ونظرَ إلى الوجوهِ المجتمعةِ حوله نظرةَ الأبِ الحاني، وقال بصوتٍ هادئٍ كنسمةِ المساء: احملوا معكم ما فهمتموه، ودَعوا ما لم تفهموه للأيام، فالأيامُ خيرُ معلّم.",
  "وانصرفَ الناسُ إلى بيوتهم يحملون في قلوبهم دفءَ الكلمات، بينما بقيت شجرةُ الزيتون شاهدةً على حديثٍ لن تمحوه الريح، ولا تطويه سنواتُ العمر الطويلة.",
]

/**
 * T2.4 acceptance fixture: 2000 paragraphs for profiling windowed rendering
 * in dev (60fps scrolling, flat memory). Import this in place of
 * `mockPageParagraphs` while profiling.
 */
export const mockLargeBookParagraphs: string[] = Array.from(
  { length: 2000 },
  (_, i) => `${mockPageParagraphs[i % mockPageParagraphs.length]} — فقرة ${i + 1}`,
)

// ---------------------------------------------------------------------------
// FP-1 acceptance: canonical scanned-book fixtures served to the reader over
// GET /books/{id}/content. Mirrors the BookContentResponse shape from
// lib/api/reader.ts (the legacy flat string[] shape above is NOT reusable by
// the reader's content pipeline). Used by the e2e render QA
// (tests/e2e/reader-render.spec.ts) and available for unit contracts.
// ---------------------------------------------------------------------------

export interface ScannedBookFixture {
  status: 'ready'
  book_id: number
  language: string
  chapters: { id: string; title: string; start_index: number; paragraph_count: number }[]
  paragraphs: { index: number; text: string; page?: number }[]
  total_paragraphs: number
  extraction?: { engine: string; quality: string }
}

const AR_SCANNED_TEXTS = [
  'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ، الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ، الرَّحْمَٰنِ الرَّحِيمِ، مَالِكِ يَوْمِ الدِّينِ.',
  'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ، اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ، صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ.',
  'وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِنْ مُدَّكِرٍ، وَلِلَّهِ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ، يَغْفِرُ لِمَنْ يَشَاءُ وَيُعَذِّبُ مَنْ يَشَاءُ.',
  'الْعِلْمُ نُورٌ وَالْحِكْمَةُ ضِيَاءٌ، وَمَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ.',
]

export const arScannedBook: ScannedBookFixture = {
  status: 'ready',
  book_id: 101,
  language: 'ar',
  chapters: [
    { id: 'ar-ch1', title: 'الفصل الأول', start_index: 0, paragraph_count: 5 },
    { id: 'ar-ch2', title: 'الفصل الثاني', start_index: 5, paragraph_count: 7 },
  ],
  paragraphs: Array.from({ length: 12 }, (_, i) => ({
    index: i,
    text: AR_SCANNED_TEXTS[i % AR_SCANNED_TEXTS.length],
    page: Math.floor(i / 4) + 1,
  })),
  total_paragraphs: 12,
  extraction: { engine: 'scanned-ocr-v2', quality: 'clean' },
}

export const arScannedBookMeta = {
  id: 101,
  title: 'متن مخطوط بالتشكيل',
  author: 'خط عربي',
  language: 'ar',
  pages: 3,
}

const UR_SCANNED_TEXTS = [
  'پاکستان ایک خوبصورت ملک ہے جہاں سبز وادیاں، بلند پہاڑ اور صاف دریا ملتے ہیں۔',
  'علم وہ بہترین دولت ہے جو چوری نہیں ہو سکتی اور نہ ہی وقت کے ساتھ گھٹتی ہے۔',
  'کتابیں انسان کی بہترین دوست ہوتی ہیں جو تنہائی میں بھی رفاقت کا احساس دلاتی ہیں۔',
  'صبر کامیابی کی کنجی ہے اور محنت اس کی ضمانت۔',
]

export const urScannedBook: ScannedBookFixture = {
  status: 'ready',
  book_id: 202,
  language: 'ur',
  chapters: [{ id: 'ur-ch1', title: 'باب اول', start_index: 0, paragraph_count: 8 }],
  paragraphs: Array.from({ length: 8 }, (_, i) => ({
    index: i,
    text: UR_SCANNED_TEXTS[i % UR_SCANNED_TEXTS.length],
    page: Math.floor(i / 4) + 1,
  })),
  total_paragraphs: 8,
  extraction: { engine: 'scanned-ocr-v2', quality: 'clean' },
}

export const urScannedBookMeta = {
  id: 202,
  title: 'اردو مخطوطہ',
  author: 'مصنف',
  language: 'ur',
  pages: 2,
}

const AR_INTEGRITY_BODY =
  'وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِنْ مُدَّكِرٍ، وَلِلَّهِ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ، يَغْفِرُ لِمَنْ يَشَاءُ وَيُعَذِّبُ مَنْ يَشَاءُ.'

/** FP-1.3 acceptance: an otherwise-clean scanned book with one EMPTY paragraph. */
export const arEmptyParagraphBook: ScannedBookFixture = {
  status: 'ready',
  book_id: 303,
  language: 'ar',
  chapters: [{ id: 'ar-ch1', title: 'الفصل الأول', start_index: 0, paragraph_count: 6 }],
  paragraphs: Array.from({ length: 6 }, (_, i) => ({
    index: i,
    text: i === 2 ? '' : AR_INTEGRITY_BODY,
    page: 1,
  })),
  total_paragraphs: 6,
  extraction: { engine: 'scanned-ocr-v2', quality: 'clean' },
}

/** FP-1.3 acceptance: a scanned book whose LAST paragraph ends in a dangling tatweel. */
export const arTruncatedParagraphBook: ScannedBookFixture = {
  status: 'ready',
  book_id: 404,
  language: 'ar',
  chapters: [{ id: 'tr-ch1', title: 'الفصل الأول', start_index: 0, paragraph_count: 6 }],
  paragraphs: Array.from({ length: 6 }, (_, i) => ({
    index: i,
    text: i === 5 ? `${AR_INTEGRITY_BODY} ـ` : AR_INTEGRITY_BODY,
    page: 1,
  })),
  total_paragraphs: 6,
  extraction: { engine: 'scanned-ocr-v2', quality: 'clean' },
}
