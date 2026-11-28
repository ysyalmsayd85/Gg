"use client"

import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { AlertTriangle, Compass, Loader2, WifiOff } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import { useDiscover } from "@/lib/hooks/use-discover"
import { useOnline } from "@/lib/hooks/use-online"
import { AuthorSpotlight } from "./author-spotlight"
import { ContentRow } from "./content-row"
import { GenreMoodBoard } from "./genre-mood-board"
import { PersonalizedRow } from "./personalized-row"
import { SeasonalSection } from "./seasonal-section"

/** Pure presentational body shared by the online and graceful-offline views. */
function DiscoverContent({
  direction,
  onOpen,
  trendingRow,
  newArrivalsRow,
  personalizedRow,
  genres,
  authors,
  seasonalSection,
}: {
  direction: "rtl" | "ltr"
  onOpen: (id: string | number) => void
  trendingRow: ReturnType<typeof useDiscover>["trendingRow"]
  newArrivalsRow: ReturnType<typeof useDiscover>["newArrivalsRow"]
  personalizedRow: ReturnType<typeof useDiscover>["personalizedRow"]
  genres: ReturnType<typeof useDiscover>["genres"]
  authors: ReturnType<typeof useDiscover>["authors"]
  seasonalSection: ReturnType<typeof useDiscover>["seasonalSection"]
}) {
  const { t } = useLanguage()
  const router = useRouter()
  return (
    <main dir={direction} className="relative mx-auto min-h-dvh w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      {/* Ambient animated gradient background */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-gradient-ambient opacity-40"
      />

      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="mb-8 flex items-center gap-3"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
          <Compass size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-foreground" suppressHydrationWarning>
            {t('discover.title')}
          </h1>
          <p className="text-sm text-muted-foreground" suppressHydrationWarning>
            {t('discover.subtitle')}
          </p>
        </div>
      </motion.header>

      <div className="flex flex-col gap-10">
        <PersonalizedRow
          basedOn={personalizedRow.basedOn}
          books={personalizedRow.books}
          onOpen={onOpen}
        />
        <ContentRow
          title={trendingRow.title}
          books={trendingRow.books}
          onOpen={onOpen}
          onSeeAll={() => router.push('/explore')}
          layout="bento"
        />
        <GenreMoodBoard
          genres={genres}
          onSelect={(g) => router.push(`/explore?category=${encodeURIComponent(g.id)}`)}
        />
        <ContentRow
          title={newArrivalsRow.title}
          books={newArrivalsRow.books}
          onOpen={onOpen}
          onSeeAll={() => router.push('/explore')}
          layout="bento"
        />
        <AuthorSpotlight
          authors={authors}
          onSelect={(a) => router.push(`/author/${encodeURIComponent(a.name)}`)}
        />
        <SeasonalSection
          content={seasonalSection}
          onOpen={onOpen}
        />
      </div>
    </main>
  )
}

export function DiscoverScreen() {
  const { t, direction } = useLanguage()
  const router = useRouter()
  const {
    trendingRow: apiTrendingRow,
    newArrivalsRow: apiNewArrivalsRow,
    personalizedRow: apiPersonalizedRow,
    genres: apiGenres,
    authors: apiAuthors,
    seasonalSection: apiSeasonalSection,
    loading,
    error,
  } = useDiscover()
  const online = useOnline()

  const hasCachedData =
    (apiTrendingRow?.books?.length ?? 0) > 0 ||
    (apiNewArrivalsRow?.books?.length ?? 0) > 0 ||
    (apiPersonalizedRow?.books?.length ?? 0) > 0 ||
    (apiGenres?.length ?? 0) > 0

  // S8: discovery fallback. When the request fails because the device is
  // offline, degrade gracefully — keep showing the last cached/fixture rows
  // (the discover store retains them across errors) with a non-blocking
  // offline notice instead of a hard error screen.
  if (error && !online && hasCachedData) {
    return (
      <main dir={direction} className="relative mx-auto min-h-dvh w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          <WifiOff className="size-4" />
          {t('common.offline_notice')}
        </div>
        <DiscoverContent
          direction={direction}
          onOpen={(id) => router.push(`/book/${id}`)}
          trendingRow={apiTrendingRow}
          newArrivalsRow={apiNewArrivalsRow}
          personalizedRow={apiPersonalizedRow}
          genres={apiGenres}
          authors={apiAuthors}
          seasonalSection={apiSeasonalSection}
        />
      </main>
    )
  }

  if (error) {
    return (
      <main dir={direction} className="mx-auto flex min-h-dvh w-full max-w-5xl items-center justify-center px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <AlertTriangle className="h-12 w-12 text-destructive" />
          <p className="max-w-sm text-balance leading-relaxed text-muted-foreground">{t(error)}</p>
        </div>
      </main>
    )
  }

  if (loading) {
    return (
      <main dir={direction} className="mx-auto flex min-h-dvh w-full max-w-5xl items-center justify-center px-4">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </main>
    )
  }

  return (
    <DiscoverContent
      direction={direction}
      onOpen={(id) => router.push(`/book/${id}`)}
      trendingRow={apiTrendingRow}
      newArrivalsRow={apiNewArrivalsRow}
      personalizedRow={apiPersonalizedRow}
      genres={apiGenres}
      authors={apiAuthors}
      seasonalSection={apiSeasonalSection}
    />
  )
}
