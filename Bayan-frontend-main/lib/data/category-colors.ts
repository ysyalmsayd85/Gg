export type CategoryColorEntry = {
  icon: string
  bg: string
  fg: string
  gradientFrom: string
  gradientTo: string
}

export const categoryColorMap: Record<string, CategoryColorEntry> = {
  'علوم إسلامية':           { icon: 'Moon',       bg: 'oklch(0.95 0.04 163)', fg: '#059669', gradientFrom: '#059669', gradientTo: '#34D399' },
  'الفقه':                  { icon: 'Scale',      bg: 'oklch(0.93 0.06 150)', fg: '#047857', gradientFrom: '#047857', gradientTo: '#10B981' },
  'التفسير':                { icon: 'BookOpen',   bg: 'oklch(0.94 0.04 180)', fg: '#0F766E', gradientFrom: '#0F766E', gradientTo: '#14B8A6' },
  'الحديث':                 { icon: 'ScrollText', bg: 'oklch(0.94 0.06 160)', fg: '#065F46', gradientFrom: '#065F46', gradientTo: '#22C55E' },
  'العقيدة':                { icon: 'Heart',      bg: 'oklch(0.93 0.05 140)', fg: '#166534', gradientFrom: '#166534', gradientTo: '#4ADE80' },
  'السيرة النبوية':         { icon: 'BookMarked', bg: 'oklch(0.95 0.05 120)', fg: '#15803D', gradientFrom: '#15803D', gradientTo: '#4ADE80' },
  'القرآن وعلومه':           { icon: 'BookA',      bg: 'oklch(0.95 0.05 100)', fg: '#92400E', gradientFrom: '#92400E', gradientTo: '#FBBF24' },
  'برمجة وتقنية':            { icon: 'Code2',      bg: 'oklch(0.94 0.05 264)', fg: '#1D4ED8', gradientFrom: '#1D4ED8', gradientTo: '#60A5FA' },
  'تطوير الويب':             { icon: 'Globe',      bg: 'oklch(0.93 0.06 250)', fg: '#1E40AF', gradientFrom: '#1E40AF', gradientTo: '#3B82F6' },
  'الذكاء الاصطناعي':        { icon: 'Brain',      bg: 'oklch(0.93 0.06 290)', fg: '#6D28D9', gradientFrom: '#6D28D9', gradientTo: '#A78BFA' },
  'علم البيانات':            { icon: 'BarChart3',  bg: 'oklch(0.92 0.07 280)', fg: '#7C3AED', gradientFrom: '#7C3AED', gradientTo: '#8B5CF6' },
  'الأمن السيبراني':         { icon: 'Shield',     bg: 'oklch(0.93 0.06 30)',  fg: '#991B1B', gradientFrom: '#991B1B', gradientTo: '#EF4444' },
  'تطبيقات الجوال':          { icon: 'Smartphone', bg: 'oklch(0.94 0.05 240)', fg: '#0E7490', gradientFrom: '#0E7490', gradientTo: '#06B6D4' },
  'تاريخ وحضارة':            { icon: 'Landmark',   bg: 'oklch(0.95 0.05 70)',  fg: '#B45309', gradientFrom: '#B45309', gradientTo: '#D97706' },
  'التاريخ الإسلامي':        { icon: 'Building2',  bg: 'oklch(0.94 0.05 60)',  fg: '#92400E', gradientFrom: '#92400E', gradientTo: '#F59E0B' },
  'التاريخ الحديث':          { icon: 'Newspaper',  bg: 'oklch(0.94 0.04 50)',  fg: '#78350F', gradientFrom: '#78350F', gradientTo: '#B45309' },
  'التاريخ القديم':           { icon: 'Pyramid',    bg: 'oklch(0.93 0.05 80)',  fg: '#7C2D12', gradientFrom: '#7C2D12', gradientTo: '#D97706' },
  'أدب وشعر':               { icon: 'Feather',    bg: 'oklch(0.94 0.06 20)',  fg: '#BE123C', gradientFrom: '#BE123C', gradientTo: '#FB7185' },
  'الشعر العربي':            { icon: 'Quote',      bg: 'oklch(0.93 0.07 10)',  fg: '#9F1239', gradientFrom: '#9F1239', gradientTo: '#E11D48' },
  'الروايات':                { icon: 'BookHeart',  bg: 'oklch(0.94 0.06 0)',   fg: '#881337', gradientFrom: '#881337', gradientTo: '#F43F5E' },
  'القصص القصيرة':           { icon: 'Bookmark',   bg: 'oklch(0.94 0.05 350)', fg: '#9F1239', gradientFrom: '#9F1239', gradientTo: '#FB7185' },
  'النقد الأدبي':            { icon: 'PenLine',    bg: 'oklch(0.93 0.05 340)', fg: '#831843', gradientFrom: '#831843', gradientTo: '#EC4899' },
  'علوم وطبيعة':             { icon: 'Atom',       bg: 'oklch(0.94 0.05 220)', fg: '#0E7490', gradientFrom: '#0E7490', gradientTo: '#22D3EE' },
  'الفيزياء':                { icon: 'Zap',        bg: 'oklch(0.93 0.06 235)', fg: '#0369A1', gradientFrom: '#0369A1', gradientTo: '#38BDF8' },
  'الكيمياء':                { icon: 'FlaskConical',bg: 'oklch(0.93 0.07 260)', fg: '#4338CA', gradientFrom: '#4338CA', gradientTo: '#6366F1' },
  'الأحياء':                 { icon: 'Leaf',       bg: 'oklch(0.94 0.05 170)', fg: '#15803D', gradientFrom: '#15803D', gradientTo: '#4ADE80' },
  'الرياضيات':               { icon: 'Sigma',      bg: 'oklch(0.93 0.06 300)', fg: '#6B21A8', gradientFrom: '#6B21A8', gradientTo: '#C084FC' },
  'الفلك':                   { icon: 'Telescope',  bg: 'oklch(0.93 0.05 270)', fg: '#3730A3', gradientFrom: '#3730A3', gradientTo: '#818CF8' },
  'فلسفة ومنطق':             { icon: 'BrainCircuit',bg: 'oklch(0.93 0.04 300)', fg: '#6D28D9', gradientFrom: '#6D28D9', gradientTo: '#A78BFA' },
  'الفلسفة الغربية':         { icon: 'Library',    bg: 'oklch(0.92 0.05 310)', fg: '#7C3AED', gradientFrom: '#7C3AED', gradientTo: '#8B5CF6' },
  'الفلسفة الشرقية':         { icon: 'Compass',    bg: 'oklch(0.92 0.05 290)', fg: '#5B21B6', gradientFrom: '#5B21B6', gradientTo: '#7C3AED' },
  'المنطق':                  { icon: 'GitBranch',  bg: 'oklch(0.95 0.03 260)', fg: '#4338CA', gradientFrom: '#4338CA', gradientTo: '#6366F1' },
  'تطوير الذات':             { icon: 'Sparkles',   bg: 'oklch(0.95 0.05 150)', fg: '#047857', gradientFrom: '#047857', gradientTo: '#34D399' },
  'المهارات الشخصية':        { icon: 'Users',      bg: 'oklch(0.94 0.05 165)', fg: '#065F46', gradientFrom: '#065F46', gradientTo: '#10B981' },
  'القيادة':                 { icon: 'Crown',      bg: 'oklch(0.95 0.05 90)',  fg: '#92400E', gradientFrom: '#92400E', gradientTo: '#F59E0B' },
  'الإنتاجية':               { icon: 'Timer',      bg: 'oklch(0.95 0.05 120)', fg: '#4D7C0F', gradientFrom: '#4D7C0F', gradientTo: '#84CC16' },
  'اقتصاد وأعمال':           { icon: 'TrendingUp', bg: 'oklch(0.94 0.05 255)', fg: '#1E40AF', gradientFrom: '#1E40AF', gradientTo: '#3B82F6' },
  'إدارة الأعمال':           { icon: 'Briefcase',  bg: 'oklch(0.93 0.05 245)', fg: '#1E3A8A', gradientFrom: '#1E3A8A', gradientTo: '#2563EB' },
  'التسويق':                 { icon: 'Megaphone',  bg: 'oklch(0.94 0.06 35)',  fg: '#C2410C', gradientFrom: '#C2410C', gradientTo: '#F97316' },
  'المالية':                 { icon: 'Coins',      bg: 'oklch(0.94 0.05 140)', fg: '#166534', gradientFrom: '#166534', gradientTo: '#22C55E' },
  'ريادة الأعمال':           { icon: 'Rocket',     bg: 'oklch(0.93 0.06 280)', fg: '#6D28D9', gradientFrom: '#6D28D9', gradientTo: '#8B5CF6' },
  'كتب الأطفال':             { icon: 'ToyBrick',   bg: 'oklch(0.95 0.06 55)',  fg: '#C2410C', gradientFrom: '#C2410C', gradientTo: '#FB923C' },
  'قصص الأطفال':             { icon: 'Rabbit',     bg: 'oklch(0.95 0.06 40)',  fg: '#EA580C', gradientFrom: '#EA580C', gradientTo: '#FBBF24' },
  'التربية':                 { icon: 'GraduationCap',bg: 'oklch(0.94 0.05 200)', fg: '#0F766E', gradientFrom: '#0F766E', gradientTo: '#14B8A6' },
  'الصحة والطب':             { icon: 'HeartPulse', bg: 'oklch(0.94 0.06 10)',  fg: '#BE123C', gradientFrom: '#BE123C', gradientTo: '#FB7185' },
  'علم النفس':               { icon: 'Milestone',  bg: 'oklch(0.93 0.05 330)', fg: '#9D174D', gradientFrom: '#9D174D', gradientTo: '#EC4899' },
  'الاجتماع':                { icon: 'Handshake',  bg: 'oklch(0.94 0.04 25)',  fg: '#9A3412', gradientFrom: '#9A3412', gradientTo: '#D97706' },
  'اللغات':                  { icon: 'Languages',  bg: 'oklch(0.94 0.05 230)', fg: '#0369A1', gradientFrom: '#0369A1', gradientTo: '#38BDF8' },
}

export function getCategoryColors(categoryName: string): CategoryColorEntry {
  return categoryColorMap[categoryName] ?? {
    icon: 'BookOpen',
    bg: 'oklch(0.95 0.03 264)',
    fg: '#1D4ED8',
    gradientFrom: '#1D4ED8',
    gradientTo: '#60A5FA',
  }
}
