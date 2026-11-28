// Shared types + Arabic mock data for the Explore experience.
// Components stay "dumb": everything below is passed to them via props.

import { categoryColorMap } from '@/lib/data/category-colors'

const catColors = (name: string) => categoryColorMap[name] ?? { icon: 'BookOpen', bg: 'oklch(0.95 0.03 264)', fg: '#1D4ED8', gradientFrom: '#1D4ED8', gradientTo: '#60A5FA' }

export type Book = {
  id: string
  title: string
  author: string
  category: string
  categoryColor: string // hex used for the badge tint
  cover: string
  rating: number
  year: number
  language: string
  saved?: boolean
}

export type Category = {
  id: string
  name: string
  icon: string
  bookCount: number
  bg: string
  fg: string
  gradientFrom: string
  gradientTo: string
}

export type SearchSuggestion = {
  id: string
  label: string
  type: 'book' | 'author' | 'category'
}

export type CategoryNode = {
  id: string
  name: string
  count: number
  bg?: string
  fg?: string
  gradientFrom?: string
  gradientTo?: string
  children?: CategoryNode[]
}

export type LanguageOption = {
  id: string
  label: string
}

export type BookDetail = Book & {
  publisher: string
  pages: number
  fileSize: string // e.g. "12.4 MB"
  readingLevel: string // e.g. "متوسط"
  reviewsCount: number
  synopsis: string // short preview text
  description: string // full (long) description
  tags: string[]
  breadcrumbs: string[] // category path
  similar: string[] // book ids
  related: string[] // book ids
}

// ---------------------------------------------------------------------------
// Categories (9 cards for the grid)
// ---------------------------------------------------------------------------
export const categories: Category[] = [
  { id: 'islamic', name: 'علوم إسلامية', ...catColors('علوم إسلامية'), bookCount: 1284 },
  { id: 'programming', name: 'برمجة وتقنية', ...catColors('برمجة وتقنية'), bookCount: 962 },
  { id: 'history', name: 'تاريخ وحضارة', ...catColors('تاريخ وحضارة'), bookCount: 748 },
  { id: 'literature', name: 'أدب وشعر', ...catColors('أدب وشعر'), bookCount: 1103 },
  { id: 'science', name: 'علوم وطبيعة', ...catColors('علوم وطبيعة'), bookCount: 615 },
  { id: 'philosophy', name: 'فلسفة ومنطق', ...catColors('فلسفة ومنطق'), bookCount: 402 },
  { id: 'development', name: 'تطوير الذات', ...catColors('تطوير الذات'), bookCount: 887 },
  { id: 'business', name: 'اقتصاد وأعمال', ...catColors('اقتصاد وأعمال'), bookCount: 531 },
  { id: 'children', name: 'كتب الأطفال', ...catColors('كتب الأطفال'), bookCount: 694 },
]

// ---------------------------------------------------------------------------
// Trending books (كتب شائعة)
// ---------------------------------------------------------------------------
export const trendingBooks: Book[] = [
  {
    id: 'b1',
    title: 'إحياء علوم الدين',
    author: 'أبو حامد الغزالي',
    category: 'علوم إسلامية',
    categoryColor: '#059669',
    cover: '/covers/book-1.png',
    rating: 4.9,
    year: 2019,
    language: 'العربية',
    saved: true,
  },
  {
    id: 'b2',
    title: 'أساسيات البرمجة الحديثة',
    author: 'د. أحمد الشريف',
    category: 'برمجة وتقنية',
    categoryColor: '#1D4ED8',
    cover: '/covers/book-2.png',
    rating: 4.7,
    year: 2023,
    language: 'العربية',
  },
  {
    id: 'b3',
    title: 'قصة الحضارة العربية',
    author: 'شوقي أبو خليل',
    category: 'تاريخ وحضارة',
    categoryColor: '#B45309',
    cover: '/covers/book-3.png',
    rating: 4.6,
    year: 2015,
    language: 'العربية',
  },
  {
    id: 'b4',
    title: 'ديوان المتنبي',
    author: 'أبو الطيب المتنبي',
    category: 'أدب وشعر',
    categoryColor: '#BE123C',
    cover: '/covers/book-4.png',
    rating: 4.8,
    year: 2011,
    language: 'العربية',
    saved: true,
  },
  {
    id: 'b5',
    title: 'موجز تاريخ الكون',
    author: 'ستيفن هوكينغ',
    category: 'علوم وطبيعة',
    categoryColor: '#0E7490',
    cover: '/covers/book-5.png',
    rating: 4.5,
    year: 2018,
    language: 'مترجم',
  },
  {
    id: 'b6',
    title: 'قوة العادات',
    author: 'تشارلز دويج',
    category: 'تطوير الذات',
    categoryColor: '#047857',
    cover: '/covers/book-6.png',
    rating: 4.4,
    year: 2020,
    language: 'مترجم',
  },
  {
    id: 'b7',
    title: 'تهافت الفلاسفة',
    author: 'أبو حامد الغزالي',
    category: 'فلسفة ومنطق',
    categoryColor: '#6D28D9',
    cover: '/covers/book-7.png',
    rating: 4.3,
    year: 2016,
    language: 'العربية',
  },
  {
    id: 'b8',
    title: 'اقتصادنا',
    author: 'محمد باقر الصدر',
    category: 'اقتصاد وأعمال',
    categoryColor: '#1E40AF',
    cover: '/covers/book-8.png',
    rating: 4.6,
    year: 2014,
    language: 'العربية',
  },
]

// ---------------------------------------------------------------------------
// Search autocomplete + recent searches
// ---------------------------------------------------------------------------
export const searchSuggestions: SearchSuggestion[] = [
  { id: 's1', label: 'إحياء علوم الدين', type: 'book' },
  { id: 's2', label: 'أبو حامد الغزالي', type: 'author' },
  { id: 's3', label: 'أساسيات البرمجة الحديثة', type: 'book' },
  { id: 's4', label: 'علوم إسلامية', type: 'category' },
  { id: 's5', label: 'ديوان المتنبي', type: 'book' },
  { id: 's6', label: 'تطوير الذات', type: 'category' },
]

export const recentSearches: string[] = [
  'الفقه الإسلامي',
  'خوارزميات البيانات',
  'شعر جاهلي',
  'تاريخ الأندلس',
]

// ---------------------------------------------------------------------------
// Advanced filter data
// ---------------------------------------------------------------------------
const catNode = (name: string, count: number) => ({
  ...catColors(name),
  count,
})

export const categoryTree: CategoryNode[] = [
  {
    id: 'islamic',
    name: 'علوم إسلامية',
    ...catNode('علوم إسلامية', 1284),
    children: [
      { id: 'fiqh', name: 'الفقه', ...catNode('علوم إسلامية', 412) },
      { id: 'tafsir', name: 'التفسير', ...catNode('علوم إسلامية', 358) },
      { id: 'hadith', name: 'الحديث', ...catNode('علوم إسلامية', 514) },
    ],
  },
  {
    id: 'programming',
    name: 'برمجة وتقنية',
    ...catNode('برمجة وتقنية', 962),
    children: [
      { id: 'web', name: 'تطوير الويب', ...catNode('برمجة وتقنية', 320) },
      { id: 'ai', name: 'الذكاء الاصطناعي', ...catNode('برمجة وتقنية', 244) },
      { id: 'algorithms', name: 'الخوارزميات', ...catNode('برمجة وتقنية', 398) },
    ],
  },
  {
    id: 'history',
    name: 'تاريخ وحضارة',
    ...catNode('تاريخ وحضارة', 748),
    children: [
      { id: 'islamic-history', name: 'التاريخ الإسلامي', ...catNode('تاريخ وحضارة', 401) },
      { id: 'modern-history', name: 'التاريخ الحديث', ...catNode('تاريخ وحضارة', 347) },
    ],
  },
  { id: 'literature', name: 'أدب وشعر', ...catNode('أدب وشعر', 1103) },
  { id: 'science', name: 'علوم وطبيعة', ...catNode('علوم وطبيعة', 615) },
]

export const languageOptions: LanguageOption[] = [
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'الإنجليزية' },
  { id: 'fr', label: 'الفرنسية' },
  { id: 'tr', label: 'التركية' },
  { id: 'ur', label: 'الأردية' },
  { id: 'fa', label: 'الفارسية' },
]

export const yearBounds = { min: 1990, max: 2024 }

// ---------------------------------------------------------------------------
// Book detail records (keyed by book id) — rich Arabic mock content
// ---------------------------------------------------------------------------
export const bookDetails: Record<string, BookDetail> = {
  b1: {
    ...trendingBooks[0],
    publisher: 'دار المنهاج للنشر والتوزيع',
    pages: 642,
    fileSize: '18.6 MB',
    readingLevel: 'متقدم',
    reviewsCount: 3421,
    synopsis:
      'موسوعة جامعة في التزكية والأخلاق والفقه، يجمع فيها الغزالي بين علوم الظاهر والباطن ليرسم طريق المسلم نحو إحياء قلبه وعمله.',
    description:
      'يُعد كتاب «إحياء علوم الدين» من أعظم ما صُنّف في تهذيب النفوس وتزكيتها، إذ قسّمه أبو حامد الغزالي إلى أربعة أرباع: العبادات، والعادات، والمهلكات، والمنجيات. يتناول المؤلف في كل ربع جملةً من الأبواب التي تُعالج أمراض القلوب وتُبيّن سبل علاجها، ممزوجًا ذلك بالآيات والأحاديث وأقوال السلف. وقد أحدث الكتاب أثرًا بالغًا في الفكر الإسلامي عبر القرون، وما زال مرجعًا أساسيًا لطلاب العلم والباحثين في علوم التصوّف والأخلاق. تتميّز هذه الطبعة بتحقيق دقيق وتخريج شامل للأحاديث مع فهارس تفصيلية تُيسّر الوصول إلى موضوعاته.',
    tags: ['التزكية', 'الأخلاق', 'التصوّف', 'الفقه', 'علوم القلوب', 'السلوك'],
    breadcrumbs: ['علوم إسلامية', 'التزكية والأخلاق'],
    similar: ['b7', 'b3', 'b8'],
    related: ['b4', 'b6', 'b5'],
  },
  b2: {
    ...trendingBooks[1],
    publisher: 'دار الخوارزمي التقنية',
    pages: 384,
    fileSize: '9.2 MB',
    readingLevel: 'مبتدئ',
    reviewsCount: 1876,
    synopsis:
      'دليل عملي شامل لتعلّم أساسيات البرمجة من الصفر، يغطّي المفاهيم الجوهرية بأمثلة عربية واضحة ومشاريع تطبيقية.',
    description:
      'يأخذ هذا الكتاب القارئ في رحلة متدرّجة من المفاهيم الأساسية للبرمجة إلى بناء تطبيقات حقيقية. يبدأ بشرح المتغيّرات وأنواع البيانات والتحكّم في مسار التنفيذ، ثم ينتقل إلى الدوال والبنى المعطياتية والبرمجة كائنية التوجّه. ويولي المؤلف عناية خاصة بأسلوب التفكير الحاسوبي وحلّ المشكلات، مدعّمًا كل فصل بتمارين وتحديات برمجية. الكتاب مثاليّ للطلاب والمبتدئين الراغبين في دخول عالم تطوير البرمجيات بأساس متين وباللغة العربية.',
    tags: ['برمجة', 'خوارزميات', 'هياكل البيانات', 'تطوير البرمجيات', 'مبتدئين'],
    breadcrumbs: ['برمجة وتقنية', 'أساسيات البرمجة'],
    similar: ['b5', 'b8', 'b6'],
    related: ['b7', 'b1', 'b3'],
  },
  b3: {
    ...trendingBooks[2],
    publisher: 'دار الفكر المعاصر',
    pages: 512,
    fileSize: '14.1 MB',
    readingLevel: 'متوسط',
    reviewsCount: 2103,
    synopsis:
      'رحلة موثّقة عبر محطات الحضارة العربية والإسلامية، من صدر الإسلام إلى العصور الذهبية للعلم والعمران.',
    description:
      'يستعرض هذا الكتاب مسيرة الحضارة العربية الإسلامية بأسلوب سرديّ شائق ومنهجية علمية رصينة. يتتبّع المؤلف نشأة الدولة الإسلامية وتوسّعها، ثم يقف عند إسهامات العلماء المسلمين في الطب والفلك والرياضيات والفلسفة. كما يناقش عوامل النهضة وأسباب الأفول، مستندًا إلى مصادر تاريخية موثّقة وخرائط توضيحية. يقدّم الكتاب صورة متوازنة تُبرز عظمة الإنجاز الحضاري دون إغفال التحدّيات، مما يجعله مرجعًا قيّمًا للقارئ العام وطالب التاريخ على حدّ سواء.',
    tags: ['تاريخ', 'حضارة', 'الأندلس', 'العصر الذهبي', 'علماء المسلمين'],
    breadcrumbs: ['تاريخ وحضارة', 'التاريخ الإسلامي'],
    similar: ['b1', 'b8', 'b4'],
    related: ['b7', 'b5', 'b6'],
  },
}

export function getBookDetail(id: string): BookDetail {
  return bookDetails[id] ?? bookDetails.b1
}

export function getBooksByIds(ids: string[]): Book[] {
  return ids
    .map((id) => trendingBooks.find((b) => b.id === id))
    .filter((b): b is Book => Boolean(b))
}
