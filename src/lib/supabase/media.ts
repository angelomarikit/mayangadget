import { supabase } from './client'

const baseUrl = () => import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '') ?? ''

export function resolveMediaRef(ref: string, bucket = 'catalog'): string {
  if (!ref) return ''
  if (ref.startsWith('http://') || ref.startsWith('https://') || ref.startsWith('data:') || ref.startsWith('/')) return ref
  const url = baseUrl()
  if (!url) return ref
  return `${url}/storage/v1/object/public/${bucket}/${ref.replace(/^\//, '')}`
}

const PAYMENT_PROOF_BUCKET = 'payment-proofs'

export function paymentProofStoragePath(proof: string): string {
  if (!proof || proof.startsWith('data:')) return ''
  if (proof.includes(`/${PAYMENT_PROOF_BUCKET}/`)) {
    return proof.split(`/${PAYMENT_PROOF_BUCKET}/`)[1]?.split('?')[0]?.replace(/^\//, '') ?? ''
  }
  if (proof.startsWith('http://') || proof.startsWith('https://')) return ''
  return proof.replace(/^\//, '')
}

/** Admin UI: data URLs work locally; stored proofs need a signed URL (private bucket). */
export async function paymentProofDisplayUrl(proof: string): Promise<string> {
  if (!proof) return ''
  if (proof.startsWith('data:') || (proof.startsWith('http') && !proof.includes('/object/public/payment-proofs/'))) {
    return proof
  }
  const path = paymentProofStoragePath(proof)
  if (!path) return proof
  const db = supabase()
  if (!db) return resolveMediaRef(path, PAYMENT_PROOF_BUCKET)
  const { data, error } = await db.storage.from(PAYMENT_PROOF_BUCKET).createSignedUrl(path, 60 * 60)
  if (!error && data?.signedUrl) return data.signedUrl
  return resolveMediaRef(path, PAYMENT_PROOF_BUCKET)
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