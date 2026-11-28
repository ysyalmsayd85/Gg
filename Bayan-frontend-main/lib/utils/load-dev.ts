type DevFixtureModule = { default?: unknown } & Record<string, unknown>

export function loadDev<T>(name: string): T | null {
  if (process.env.NODE_ENV !== 'development') return null
  try {
    // eval('require') prevents Webpack from statically resolving the import
    // and creating a context module that bundles dev-fixtures into production.
    // This is safe because it's gated by NODE_ENV !== 'development' and only
    // accesses known fixture files under @/lib/dev-fixtures/.
    // eslint-disable-next-line no-eval
    const mod = eval('require')('@/lib/dev-fixtures/' + name) as DevFixtureModule
    return (mod.default ?? mod) as T
  } catch {
    return null
  }
}
