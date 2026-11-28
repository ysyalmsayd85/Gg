export async function register() {
  const { init } = await import('@sentry/nextjs')
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  const env = process.env.NEXT_PUBLIC_ENV || process.env.NODE_ENV || 'development'

  if (dsn) {
    init({
      dsn,
      environment: env,
      tracesSampleRate: env === 'production' ? 0.1 : 0,
    })
  }
}
