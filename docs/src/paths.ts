export const base = import.meta.env.BASE_URL.replace(/\/$/, '')

// Keep the preview and the copyable source identical, including script imports.
export function prepare(client: string) {
  return client.replace(/(["'])\/(?=api\/|site\/|docs\/|tint-editor\.)/g, `$1${base}/`)
}
