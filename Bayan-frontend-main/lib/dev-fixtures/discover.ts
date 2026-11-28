export type Book = {
  id: string
  title: string
  author: string
  /** base hue color used for the typographic cover, e.g. a hex or oklch string */
  cover: string
  /** optional accent for the cover, defaults to a lighter shade */
  coverAccent?: string
  genre: string
  rating?: number
}

export type Author = {
  id: string
  name: string
  /** initials shown in the avatar */
  initials: string
  /** avatar background color */
  color: string
  bookCount: number
  era?: string
}

export type Genre = {
  id: string
  name: string
  description: string
  /** two-stop gradient for the mood card */
  from: string
  to: string
  count: number
}

export type BookRow = {
  id: string
  title: string
  books: Book[]
}

export type PersonalizedRow = {
  id: string
  /** the book that seeded the recommendation */
  basedOn: string
  books: Book[]
}

export type SeasonalContent = {
  id: string
  eyebrow: string
  title: string
  description: string
  from: string
  to: string
  books: Book[]
}

/* ---------------------------- Mock books ---------------------------- */

const b = (
  id: string,
  title: string,
  author: string,
  genre: string,
  cover: string,
  coverAccent?: string,
  rating?: number,
): Book => ({ id, title, author, genre, cover, coverAccent, rating })

export const trendingBooks: Book[] = [
  b("t1", "ثلاثية غرناطة", "رضوى عاشور", "رواية تاريخية", "#1D4ED8", "#3B82F6", 4.8),
  b("t2", "ساق البامبو", "سعود السنعوسي", "رواية", "#059669", "#10B981", 4.6),
  b("t3", "فرانكشتاين في بغداد", "أحمد سعداوي", "خيال أدبي", "#7C2D12", "#B45309", 4.5),
  b("t4", "أولاد حارتنا", "نجيب محفوظ", "رواية", "#0F766E", "#14B8A6", 4.7),
  b("t5", "عزازيل", "يوسف زيدان", "رواية تاريخية", "#1E3A8A", "#2563EB", 4.4),
  b("t6", "طوق الحمامة", "ابن حزم الأندلسي", "تراث", "#92400E", "#D97706", 4.3),
]

export const newBooks: Book[] = [
  b("n1", "حديث الصباح والمساء", "نجيب محفوظ", "رواية", "#155E75", "#0891B2", 4.5),
  b("n2", "مدن الملح", "عبد الرحمن منيف", "رواية", "#166534", "#22C55E", 4.6),
  b("n3", "الخبز الحافي", "محمد شكري", "سيرة", "#7F1D1D", "#DC2626", 4.2),
  b("n4", "قنديل أم هاشم", "يحيى حقي", "رواية قصيرة", "#1D4ED8", "#60A5FA", 4.4),
  b("n5", "شرق المتوسط", "عبد الرحمن منيف", "رواية", "#3730A3", "#4F46E5", 4.3),
  b("n6", "الحرب في بر مصر", "يوسف القعيد", "رواية", "#065F46", "#059669", 4.1),
]

export const personalizedBooks: Book[] = [
  b("p1", "بيت من لحم", "يوسف إدريس", "قصص قصيرة", "#0E7490", "#06B6D4", 4.4),
  b("p2", "زقاق المدق", "نجيب محفوظ", "رواية", "#1E40AF", "#3B82F6", 4.7),
  b("p3", "اللص والكلاب", "نجيب محفوظ", "رواية", "#134E4A", "#0D9488", 4.5),
  b("p4", "ذاكرة الجسد", "أحلام مستغانمي", "رواية", "#831843", "#BE185D", 4.3),
  b("p5", "الأسود يليق بك", "أحلام مستغانمي", "رواية", "#1D4ED8", "#3B82F6", 4.2),
]

export const seasonalBooks: Book[] = [
  b("s1", "رياض الصالحين", "الإمام النووي", "تراث ديني", "#047857", "#10B981", 4.9),
  b("s2", "في ظلال القرآن", "سيد قطب", "تفسير", "#065F46", "#059669", 4.8),
  b("s3", "لا تحزن", "عائض القرني", "تطوير ذات", "#0F766E", "#14B8A6", 4.5),
  b("s4", "فقه السيرة", "محمد الغزالي", "سيرة", "#166534", "#22C55E", 4.6),
  b("s5", "إحياء علوم الدين", "أبو حامد الغزالي", "تراث ديني", "#14532D", "#16A34A", 4.7),
]

/* ---------------------------- Rows ---------------------------- */

export const trendingRow: BookRow = {
  id: "trending",
  title: "الكتب الشائعة",
  books: trendingBooks,
}

export const newArrivalsRow: BookRow = {
  id: "new",
  title: "أحدث الإضافات",
  books: newBooks,
}

export const personalizedRow: PersonalizedRow = {
  id: "personal",
  basedOn: "زقاق المدق",
  books: personalizedBooks,
}

/* ---------------------------- Genres ---------------------------- */

export const genres: Genre[] = [
  {
    id: "g1",
    name: "الخيال العلمي",
    description: "عوالم المستقبل والاحتمالات",
    from: "#1E3A8A",
    to: "#2563EB",
    count: 128,
  },
  {
    id: "g2",
    name: "تطوير الذات",
    description: "ابنِ نسخة أفضل منك",
    from: "#047857",
    to: "#10B981",
    count: 214,
  },
  {
    id: "g3",
    name: "الروايات التاريخية",
    description: "رحلة عبر الزمن",
    from: "#7C2D12",
    to: "#B45309",
    count: 176,
  },
  {
    id: "g4",
    name: "الشعر العربي",
    description: "ديوان العرب وأصوات الحاضر",
    from: "#155E75",
    to: "#0891B2",
    count: 93,
  },
  {
    id: "g5",
    name: "الفلسفة والفكر",
    description: "أسئلة كبرى وتأملات",
    from: "#3730A3",
    to: "#4F46E5",
    count: 87,
  },
  {
    id: "g6",
    name: "الأدب الكلاسيكي",
    description: "روائع خالدة عبر العصور",
    from: "#134E4A",
    to: "#0D9488",
    count: 152,
  },
]

/* ---------------------------- Authors ---------------------------- */

export const authors: Author[] = [
  { id: "a1", name: "نجيب محفوظ", initials: "ن م", color: "#1D4ED8", bookCount: 34, era: "أديب نوبل" },
  { id: "a2", name: "غسان كنفاني", initials: "غ ك", color: "#059669", bookCount: 18, era: "أدب المقاومة" },
  { id: "a3", name: "أحلام مستغانمي", initials: "أ م", color: "#BE185D", bookCount: 12, era: "الرواية المعاصرة" },
  { id: "a4", name: "طه حسين", initials: "ط ح", color: "#0891B2", bookCount: 27, era: "عميد الأدب" },
  { id: "a5", name: "الطيب صالح", initials: "ط ص", color: "#B45309", bookCount: 9, era: "الرواية السودانية" },
  { id: "a6", name: "عبد الرحمن منيف", initials: "ع م", color: "#4F46E5", bookCount: 15, era: "الرواية الخليجية" },
]

/* ---------------------------- Seasonal ---------------------------- */

export const seasonalSection: SeasonalContent = {
  id: "ramadan",
  eyebrow: "اخترنا لك هذا الموسم",
  title: "كتب شهر رمضان",
  description: "مجموعة مختارة من الكتب الروحانية والتأملية ترافقك في الشهر الفضيل",
  from: "#065F46",
  to: "#047857",
  books: seasonalBooks,
}
