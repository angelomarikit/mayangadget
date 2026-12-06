import { supabase } from './client'

const baseUrl = () => import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '') ?? ''

export function resolveMediaRef(ref: string, bucket = 'catalog'): string {
  if (!ref) return ''
  if (ref.startsWith('http://') || ref.startsWith('https://') || ref.startsWith('data:') || ref.startsWith('/')) return ref
  const url = baseUrl()
  if (!url) return ref
  return `${url}/storage/v1/object/public/${bucket}/${ref.replace(/^\//, '')}`
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; contentType: string } {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl)
  if (!match) throw new Error('Unsupported image data.')
  const contentType = match[1]
  const binary = atob(match[2])
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return { blob: new Blob([bytes], { type: contentType }), contentType }
}

export async function uploadBlob(bucket: string, path: string, blob: Blob, contentType: string): Promise<string> {
  const db = supabase()
  if (!db) throw new Error('Supabase is not configured.')
  const { error } = await db.storage.from(bucket).upload(path, blob, { upsert: true, contentType })
  if (error) throw error
  return path
}

export async function uploadDataUrl(bucket: string, path: string, dataUrl: string): Promise<string> {
  const { blob, contentType } = dataUrlToBlob(dataUrl)
  return uploadBlob(bucket, path, blob, contentType)
}

export async function ensureStoredImage(
  bucket: string,
  path: string,
  value: string,
): Promise<{ path: string; url: string }> {
  if (!value) return { path: '', url: '' }
  if (value.startsWith('data:image/')) {
    const stored = await uploadDataUrl(bucket, path, value)
    return { path: stored, url: resolveMediaRef(stored, bucket) }
  }
  if (value.includes('/storage/v1/object/public/')) {
    const stored = value.split('/storage/v1/object/public/')[1]?.split('/').slice(1).join('/') ?? ''
    return { path: stored, url: value }
  }
  if (!value.includes('/') || value.startsWith('/')) return { path: '', url: value }
  return { path: value, url: resolveMediaRef(value, bucket) }
}