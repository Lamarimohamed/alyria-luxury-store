/**
 * Client-side canvas image compression before R2 upload.
 * Resizes images to maxWidth (default 1400px) and encodes as WebP (or PNG for transparent logos).
 */
export async function compressImageForUpload(
  file: File,
  options: { maxWidth?: number; quality?: number; preserveTransparency?: boolean } = {},
): Promise<File> {
  const { maxWidth = 1400, quality = 0.84, preserveTransparency = false } = options

  // Skip tiny files already in PNG when preserving logo transparency
  if (preserveTransparency && file.type === 'image/png' && file.size < 350_000) {
    return file
  }

  const bitmap = await createImageBitmap(file)
  try {
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale))
    const targetHeight = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight)

    const outputMime = preserveTransparency ? 'image/png' : 'image/webp'
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputMime, preserveTransparency ? undefined : quality),
    )

    if (!blob) return file

    const ext = outputMime === 'image/png' ? 'png' : 'webp'
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'upload'
    return new File([blob], `${baseName}.${ext}`, { type: outputMime })
  } finally {
    bitmap.close()
  }
}
