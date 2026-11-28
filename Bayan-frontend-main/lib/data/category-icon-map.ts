import {
  Moon, BookOpen, ScrollText, Heart, BookMarked, BookA, Code2, Globe, Brain, BarChart3,
  Shield, Smartphone, Landmark, Newspaper, Pyramid, Feather, Quote, BookHeart, Bookmark,
  PenLine, Atom, Zap, FlaskConical, Leaf, Sigma, Telescope, BrainCircuit, Library, Compass,
  GitBranch, Sparkles, Users, Crown, Timer, TrendingUp, Briefcase, Megaphone, Coins, Rocket,
  ToyBrick, Rabbit, GraduationCap, HeartPulse, Milestone, Handshake, Languages, Scale, Building2,
  type LucideIcon,
} from 'lucide-react'

export const categoryIconMap: Record<string, LucideIcon> = {
  Moon, BookOpen, ScrollText, Heart, BookMarked, BookA, Code2, Globe, Brain, BarChart3,
  Shield, Smartphone, Landmark, Newspaper, Pyramid, Feather, Quote, BookHeart, Bookmark,
  PenLine, Atom, Zap, FlaskConical, Leaf, Sigma, Telescope, BrainCircuit, Library, Compass,
  GitBranch, Sparkles, Users, Crown, Timer, TrendingUp, Briefcase, Megaphone, Coins, Rocket,
  ToyBrick, Rabbit, GraduationCap, HeartPulse, Milestone, Handshake, Languages, Scale, Building2,
}

export function getCategoryIcon(iconName: string, fallback: LucideIcon = BookOpen): LucideIcon {
  return categoryIconMap[iconName] ?? fallback
}
