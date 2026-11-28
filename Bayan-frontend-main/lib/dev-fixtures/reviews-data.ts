/* ---------- Types ---------- */

export interface Review {
  id: string
  name: string
  avatar?: string
  /** initials fallback for avatar */
  initials: string
  rating: number
  date: string
  /** sortable timestamp (ms) */
  timestamp: number
  text: string
  helpfulCount: number
}

export interface RatingDistribution {
  /** star value 1..5 */
  star: number
  count: number
}

/* ---------- Mock reviews ---------- */

export const mockReviews: Review[] = [
  {
    id: 'r1',
    name: 'ريم القحطاني',
    initials: 'ر ق',
    rating: 5,
    date: 'قبل يومين',
    timestamp: Date.now() - 2 * 86400000,
    text: 'رواية آسرة من أولها لآخرها، لغة الكاتب شاعرية والترجمة أمينة جداً. أنهيتها في جلستين ولم أستطع تركها. أنصح بها كل محبي الأدب الواقعي السحري.',
    helpfulCount: 48,
  },
  {
    id: 'r2',
    name: 'خالد المطيري',
    initials: 'خ م',
    rating: 4,
    date: 'قبل ٥ أيام',
    timestamp: Date.now() - 5 * 86400000,
    text: 'كتاب ممتاز وثري بالأفكار، لكن الفصول الوسطى كانت بطيئة الإيقاع بعض الشيء. مع ذلك، النهاية عوّضت كل شيء وتركت أثراً عميقاً.',
    helpfulCount: 27,
  },
  {
    id: 'r3',
    name: 'نورة العتيبي',
    initials: 'ن ع',
    rating: 5,
    date: 'قبل أسبوع',
    timestamp: Date.now() - 7 * 86400000,
    text: 'من أجمل ما قرأت هذا العام. الشخصيات مرسومة بعناية والحبكة محكمة. سأعيد قراءته بالتأكيد.',
    helpfulCount: 63,
  },
  {
    id: 'r4',
    name: 'عبدالله الشهري',
    initials: 'ع ش',
    rating: 3,
    date: 'قبل ١٠ أيام',
    timestamp: Date.now() - 10 * 86400000,
    text: 'فكرة الكتاب جيدة لكن التنفيذ لم يكن بالمستوى المتوقع. مناسب لمن يبحث عن قراءة خفيفة دون تعمّق.',
    helpfulCount: 9,
  },
  {
    id: 'r5',
    name: 'سارة الدوسري',
    initials: 'س د',
    rating: 5,
    date: 'قبل ٣ أسابيع',
    timestamp: Date.now() - 21 * 86400000,
    text: 'تحفة أدبية حقيقية! كل صفحة فيها تستحق التأمل. اقتنيت نسخة ورقية بعد قراءتي الإلكترونية لأنها تستحق مكاناً في مكتبتي.',
    helpfulCount: 35,
  },
]

/* ---------- Rating summary ---------- */

export const mockRatingDistribution: RatingDistribution[] = [
  { star: 5, count: 182 },
  { star: 4, count: 74 },
  { star: 3, count: 21 },
  { star: 2, count: 6 },
  { star: 1, count: 3 },
]

export function computeAverage(dist: RatingDistribution[]): number {
  const total = dist.reduce((sum, d) => sum + d.count, 0)
  if (total === 0) return 0
  const weighted = dist.reduce((sum, d) => sum + d.star * d.count, 0)
  return weighted / total
}

export function totalRatings(dist: RatingDistribution[]): number {
  return dist.reduce((sum, d) => sum + d.count, 0)
}
