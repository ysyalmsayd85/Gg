export type RequestStatus = "PENDING" | "PROCESSING" | "FULFILLED" | "FAILED"

export type TimelineStep = {
  id: string
  label: string
  timestamp?: string
  state: "done" | "current" | "upcoming" | "failed"
}

export type BookRequest = {
  id: string
  title: string
  author?: string
  isbn?: string
  notes?: string
  dateRequested: string
  estimatedTimeRemaining?: string
  status: RequestStatus
  /** 0-100, used for the active search progress bar */
  progress?: number
  timeline: TimelineStep[]
}

export const STATUS_LABELS: Record<RequestStatus, string> = {
  PENDING: "في الانتظار",
  PROCESSING: "جارٍ البحث",
  FULFILLED: "تم العثور عليه",
  FAILED: "تعذّر العثور",
}

export const mockRequests: BookRequest[] = [
  {
    id: "req-1",
    title: "مقدمة ابن خلدون",
    author: "عبد الرحمن بن خلدون",
    dateRequested: "٢ يوليو ٢٠٢٦",
    estimatedTimeRemaining: "بانتظار المعالجة",
    status: "PENDING",
    progress: 8,
    timeline: [
      { id: "t1", label: "تم استلام الطلب", timestamp: "قبل ٥ دقائق", state: "current" },
      { id: "t2", label: "جارٍ البحث في المصادر", state: "upcoming" },
      { id: "t3", label: "تم العثور على الكتاب", state: "upcoming" },
    ],
  },
  {
    id: "req-2",
    title: "الأيام",
    author: "طه حسين",
    dateRequested: "١ يوليو ٢٠٢٦",
    estimatedTimeRemaining: "يتبقّى ٣ ساعات تقريبًا",
    status: "PROCESSING",
    progress: 62,
    timeline: [
      { id: "t1", label: "تم استلام الطلب", timestamp: "أمس ٩:١٤ ص", state: "done" },
      { id: "t2", label: "جارٍ البحث في المصادر", timestamp: "أمس ٩:٢٠ ص", state: "current" },
      { id: "t3", label: "تم العثور على الكتاب", state: "upcoming" },
    ],
  },
  {
    id: "req-3",
    title: "رجال في الشمس",
    author: "غسان كنفاني",
    isbn: "9789953265032",
    dateRequested: "٢٨ يونيو ٢٠٢٦",
    estimatedTimeRemaining: "اكتمل الطلب",
    status: "FULFILLED",
    progress: 100,
    timeline: [
      { id: "t1", label: "تم استلام الطلب", timestamp: "٢٨ يونيو ٨:٠٠ ص", state: "done" },
      { id: "t2", label: "جارٍ البحث في المصادر", timestamp: "٢٨ يونيو ٨:٤٥ ص", state: "done" },
      { id: "t3", label: "تم العثور على الكتاب", timestamp: "٢٩ يونيو ١٠:٣٠ ص", state: "done" },
    ],
  },
  {
    id: "req-4",
    title: "موسم الهجرة إلى الشمال",
    author: "الطيب صالح",
    dateRequested: "٢٥ يونيو ٢٠٢٦",
    estimatedTimeRemaining: "غير متوفّر حاليًا",
    status: "FAILED",
    progress: 100,
    timeline: [
      { id: "t1", label: "تم استلام الطلب", timestamp: "٢٥ يونيو ١:٠٠ م", state: "done" },
      { id: "t2", label: "جارٍ البحث في المصادر", timestamp: "٢٥ يونيو ٢:١٠ م", state: "done" },
      { id: "t3", label: "تعذّر العثور على الكتاب", timestamp: "٢٦ يونيو ٩:٠٠ ص", state: "failed" },
    ],
  },
]
