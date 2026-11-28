'use client'

import { Component, type ReactNode } from 'react'
import { AlertTriangle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error?: Error
}

function ContentErrorFallback({ message, onRetry }: { message?: string; onRetry: () => void }) {
  const { t } = useLanguage()

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-12 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-8" aria-hidden="true" />
        </span>
        <h2 className="text-balance text-xl font-bold text-foreground">
          {t('error.title')}
        </h2>
        <p className="text-pretty leading-relaxed text-muted-foreground">
          {message || t('error.description')}
        </p>
        <Button
          onClick={onRetry}
          className="touch-target mt-2 gap-2 rounded-full px-6"
        >
          <RotateCw className="size-4" aria-hidden="true" />
          {t('error.try_again')}
        </Button>
      </div>
    </div>
  )
}

export class ContentErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error) {
    console.error('Content error boundary caught:', error)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }
      return <ContentErrorFallback message={this.state.error?.message} onRetry={() => this.setState({ hasError: false, error: undefined })} />
    }
    return this.props.children
  }
}