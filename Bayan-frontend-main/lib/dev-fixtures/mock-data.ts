export type Review = {
  id: string
  name: string
  avatar: string
  rating: number
  date: string
  text: string
  helpfulCount: number
}

export type Achievement = {
  id: string
  name: string
  description: string
  icon: string
  unlocked: boolean
  progress: number
  total: number
}

export type Challenge = {
  id: string
  title: string
  description: string
  deadline: string
  current: number
  goal: number
  unit: string
  completed?: boolean
}

export const reviews: Review[] = [
  {
    id: 'r1',
    name: 'ليان الحربي',
    avatar: '/avatars/reader-1.png',
    rating: 5,
    date: '2026-06-24',
    text: 'رواية آسرة من أول صفحة! أسلوب الكاتب سلس والوصف يجعلك تعيش الأحداث لحظة بلحظة. أنصح بها بشدة لكل محبي الأدب العربي المعاصر.',
    helpfulCount: 128,
  },
  {
    id: 'r2',
    name: 'يوسف العتيبي',
    avatar: '/avatars/reader-2.png',
    rating: 4,
    date: '2026-06-19',
    text: 'كتاب ممتع ومليء بالأفكار العميقة، لكن الفصول الأخيرة كانت أطول من اللازم. رغم ذلك يستحق القراءة والتأمل.',
    helpfulCount: 74,
  },
  {
    id: 'r3',
    name: 'مريم الشمري',
    avatar: '/avatars/reader-3.png',
    rating: 5,
    date: '2026-06-11',
    text: 'من أجمل ما قرأت هذا العام. المعالجة النفسية للشخصيات رائعة والنهاية غير متوقعة أبداً. عدت لقراءته مرة أخرى فوراً.',
    helpfulCount: 96,
  },
  {
    id: 'r4',
    name: 'خالد المطيري',
    avatar: '/avatars/reader-4.png',
    rating: 3,
    date: '2026-05-30',
    text: 'فكرة جيدة لكن التنفيذ كان متوسطاً. بعض الحوارات شعرت أنها مكررة، ومع ذلك الرسالة التي يحملها الكتاب قيّمة.',
    helpfulCount: 21,
  },
  {
    id: 'r5',
    name: 'سارة القحطاني',
    avatar: '/avatars/reader-5.png',
    rating: 5,
    date: '2026-05-22',
    text: 'تجربة قراءة استثنائية! اللغة راقية والمواضيع تلامس الواقع. مكتبة بيان دائماً تختار الأفضل.',
    helpfulCount: 63,
  },
]

// Distribution of star ratings (index 0 = 1 star ... index 4 = 5 stars)
export const ratingDistribution = [4, 8, 19, 62, 184]

export const achievements: Achievement[] = [
  {
    id: 'a1',
    name: 'دودة كتب',
    description: 'أكمل قراءة ٥٠ كتاباً',
    icon: 'book',
    unlocked: true,
    progress: 50,
    total: 50,
  },
  {
    id: 'a2',
    name: 'ناقد بارع',
    description: 'اكتب ٢٥ مراجعة مفيدة',
    icon: 'pen',
    unlocked: true,
    progress: 25,
    total: 25,
  },
  {
    id: 'a3',
    name: 'قارئ الفجر',
    description: 'اقرأ ٣٠ يوماً متتالياً',
    icon: 'sun',
    unlocked: false,
    progress: 18,
    total: 30,
  },
  {
    id: 'a4',
    name: 'موسوعة المعرفة',
    description: 'اقرأ من ١٠ تصنيفات مختلفة',
    icon: 'library',
    unlocked: false,
    progress: 6,
    total: 10,
  },
  {
    id: 'a5',
    name: 'سلطان الصفحات',
    description: 'اقرأ ١٠٬٠٠٠ صفحة',
    icon: 'trophy',
    unlocked: false,
    progress: 7200,
    total: 10000,
  },
  {
    id: 'a6',
    name: 'صديق المكتبة',
    description: 'شارك ١٥ كتاباً مع الأصدقاء',
    icon: 'heart',
    unlocked: true,
    progress: 15,
    total: 15,
  },
]

export const activeChallenges: Challenge[] = [
  {
    id: 'c1',
    title: 'تحدي القراءة السنوي',
    description: 'اقرأ ٣٦ كتاباً خلال عام ٢٠٢٦',
    deadline: '2026-12-31',
    current: 24,
    goal: 36,
    unit: 'كتاب',
  },
  {
    id: 'c2',
    title: 'ماراثون الصيف',
    description: 'أنهِ ٦ روايات قبل نهاية الصيف',
    deadline: '2026-09-01',
    current: 5,
    goal: 6,
    unit: 'رواية',
  },
  {
    id: 'c3',
    title: 'رحلة المعرفة',
    description: 'اقرأ ١٥ كتاباً في تطوير الذات',
    deadline: '2026-08-15',
    current: 4,
    goal: 15,
    unit: 'كتاب',
  },
]

export const completedChallenges: Challenge[] = [
  {
    id: 'cc1',
    title: 'تحدي الشتاء',
    description: 'قرأت ١٠ كتب كلاسيكية',
    deadline: '2026-03-01',
    current: 10,
    goal: 10,
    unit: 'كتاب',
    completed: true,
  },
  {
    id: 'cc2',
    title: 'أسبوع القصة القصيرة',
    description: 'أنهيت ٧ مجموعات قصصية',
    deadline: '2026-04-10',
    current: 7,
    goal: 7,
    unit: 'مجموعة',
    completed: true,
  },
]

export const currentStreak = 18
export const readingGoalProgress = { current: 24, total: 36 }
