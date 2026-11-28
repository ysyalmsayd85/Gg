export type Book = {
  id: string
  title: string
  author: string
  category: string
  year: number
  rating: number
  pages: number
  color: string
  description: string
}

export const categories = [
  'الكل',
  'الأدب',
  'التاريخ',
  'الفلسفة',
  'العلوم',
  'التنمية',
] as const

export const books: Book[] = [
  {
    id: 'b1',
    title: 'ألف ليلة وليلة',
    author: 'مؤلف مجهول',
    category: 'الأدب',
    year: 1704,
    rating: 4.8,
    pages: 1120,
    color: 'oklch(0.52 0.088 178)',
    description:
      'مجموعة من الحكايات الشعبية العربية التي نُسجت عبر القرون، تروى على لسان شهرزاد لتأسر القارئ بعوالمها الساحرة من السحر والمغامرة والحكمة.',
  },
  {
    id: 'b2',
    title: 'مقدمة ابن خلدون',
    author: 'عبد الرحمن بن خلدون',
    category: 'التاريخ',
    year: 1377,
    rating: 4.9,
    pages: 640,
    color: 'oklch(0.65 0.12 40)',
    description:
      'عمل تأسيسي في علم الاجتماع والعمران البشري، يحلل فيه ابن خلدون قيام الدول وسقوطها وطبائع المجتمعات الإنسانية.',
  },
  {
    id: 'b3',
    title: 'حي بن يقظان',
    author: 'ابن طفيل',
    category: 'الفلسفة',
    year: 1160,
    rating: 4.6,
    pages: 180,
    color: 'oklch(0.55 0.09 230)',
    description:
      'رواية فلسفية رمزية عن إنسان نشأ منعزلاً في جزيرة، يكتشف الحقائق الكبرى بعقله وحده في رحلة نحو المعرفة.',
  },
  {
    id: 'b4',
    title: 'كتاب الحيوان',
    author: 'الجاحظ',
    category: 'العلوم',
    year: 847,
    rating: 4.5,
    pages: 890,
    color: 'oklch(0.6 0.13 155)',
    description:
      'موسوعة أدبية علمية رائدة تجمع بين الملاحظة الطبيعية والطرائف الأدبية، تعد من أوائل ما كُتب في علم الحيوان.',
  },
  {
    id: 'b5',
    title: 'رسالة الغفران',
    author: 'أبو العلاء المعري',
    category: 'الأدب',
    year: 1033,
    rating: 4.7,
    pages: 420,
    color: 'oklch(0.77 0.11 72)',
    description:
      'رحلة خيالية إلى العالم الآخر يلتقي فيها الكاتب بالشعراء والأدباء، في نص يمزج السخرية بعمق الفكرة الفلسفية.',
  },
  {
    id: 'b6',
    title: 'تهافت الفلاسفة',
    author: 'أبو حامد الغزالي',
    category: 'الفلسفة',
    year: 1095,
    rating: 4.4,
    pages: 310,
    color: 'oklch(0.52 0.088 178)',
    description:
      'نقد منهجي لآراء الفلاسفة، يعد من أهم النصوص في تاريخ الفكر الإسلامي وأثره في الجدل العقلي.',
  },
  {
    id: 'b7',
    title: 'فن اللامبالاة',
    author: 'مارك مانسون',
    category: 'التنمية',
    year: 2016,
    rating: 4.2,
    pages: 224,
    color: 'oklch(0.65 0.12 40)',
    description:
      'مقاربة عملية غير تقليدية للعيش حياة أفضل عبر التركيز على ما يهم حقاً والتخلي عما لا يستحق طاقتنا.',
  },
  {
    id: 'b8',
    title: 'العادات الذرية',
    author: 'جيمس كلير',
    category: 'التنمية',
    year: 2018,
    rating: 4.8,
    pages: 320,
    color: 'oklch(0.6 0.13 155)',
    description:
      'دليل عملي لبناء العادات الجيدة وكسر السيئة عبر تغييرات صغيرة تتراكم لتحدث فرقاً هائلاً مع الوقت.',
  },
]

/** Simulates a network fetch to demonstrate loading / error / empty states. */
export function fetchBooks(options?: {
  query?: string
  category?: string
  fail?: boolean
  delay?: number
}): Promise<Book[]> {
  const { query = '', category = 'الكل', fail = false, delay = 900 } = options ?? {}
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (fail) {
        reject(new Error('تعذّر الاتصال بالخادم'))
        return
      }
      const q = query.trim()
      const result = books.filter((b) => {
        const matchesCategory = category === 'الكل' || b.category === category
        const matchesQuery =
          q === '' ||
          b.title.includes(q) ||
          b.author.includes(q) ||
          b.category.includes(q)
        return matchesCategory && matchesQuery
      })
      resolve(result)
    }, delay)
  })
}

export function getBook(id: string): Book | undefined {
  return books.find((b) => b.id === id)
}
