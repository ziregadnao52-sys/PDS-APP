export type PublicVideoRecord = {
  id: string
  title: string
  uploader_name: string
  genre: string
  kind: 'Short Drama' | 'Movie' | 'Series' | 'AI Story' | 'Other'
  description: string
  video_url: string
  created_at: string
}

const baseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

function config() {
  if (!baseUrl || !anonKey) throw new Error('Public video Library is not configured yet.')
  return { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
}

export async function fetchPublicVideos(): Promise<PublicVideoRecord[]> {
  if (!baseUrl || !anonKey) return []
  const response = await fetch(`${baseUrl}/rest/v1/public_videos?select=id,title,uploader_name,genre,kind,description,video_url,created_at&status=eq.published&order=created_at.desc&limit=100`, {
    headers: { ...config() },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('Unable to load the public video Library.')
  return response.json()
}

export async function uploadPublicVideo(input: {
  file: File
  title: string
  uploaderName: string
  genre: string
  kind: PublicVideoRecord['kind']
  description: string
}): Promise<PublicVideoRecord> {
  if (!baseUrl || !anonKey) throw new Error('Public video Library is not configured yet.')
  const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v']
  if (!allowed.includes(input.file.type)) throw new Error('Use an MP4, WebM, MOV, or M4V video.')
  if (input.file.size > 50 * 1024 * 1024) throw new Error('Maximum video size is 50 MB.')
  const id = crypto.randomUUID()
  const ext = input.file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4'
  const path = `public/${id}.${ext}`
  const upload = await fetch(`${baseUrl}/storage/v1/object/zsa-public-videos/${path}`, {
    method: 'POST',
    headers: { ...config(), 'Content-Type': input.file.type, 'x-upsert': 'false' },
    body: input.file,
  })
  if (!upload.ok) {
    const detail = await upload.text().catch(() => '')
    throw new Error(detail || 'Video upload failed. Please try again.')
  }
  const videoUrl = `${baseUrl}/storage/v1/object/public/zsa-public-videos/${path}`
  const response = await fetch(`${baseUrl}/rest/v1/public_videos`, {
    method: 'POST',
    headers: { ...config(), 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({
      id,
      title: input.title.trim(),
      uploader_name: input.uploaderName.trim(),
      genre: input.genre,
      kind: input.kind,
      description: input.description.trim(),
      video_path: path,
      video_url: videoUrl,
      status: 'published',
    }),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(detail || 'Video uploaded but could not be added to the public Library.')
  }
  const rows = await response.json()
  return rows[0] as PublicVideoRecord
}
