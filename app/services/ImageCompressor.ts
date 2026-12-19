// Verkleinert Fotos vom Handy vor dem Hochladen (JPEG, längste Seite begrenzt, Drehung aus EXIF übernommen).
import { ImageFit, type Size } from '#shared'

export interface CompressedImage extends Size {
  blob: Blob
}

export class ImageCompressor {
  constructor(
    private readonly maxSide = 2200,
    private readonly quality = 0.82,
  ) {}

  async compress(file: Blob): Promise<CompressedImage> {
    if (!file.type.startsWith('image/')) throw new Error('Bitte ein Foto auswählen')
    const source = await ImageCompressor.load(file)
    try {
      const size = ImageFit.maxSide({ width: source.width, height: source.height }, this.maxSide)
      const canvas = document.createElement('canvas')
      canvas.width = size.width
      canvas.height = size.height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Bild konnte nicht verarbeitet werden')
      ctx.fillStyle = '#fff' // transparente PNGs nicht schwarz werden lassen
      ctx.fillRect(0, 0, size.width, size.height)
      ctx.drawImage(source, 0, 0, size.width, size.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', this.quality))
      if (!blob) throw new Error('Bild konnte nicht verarbeitet werden')
      return { blob, ...size }
    } finally {
      if ('close' in source) source.close()
    }
  }

  /** ImageBitmap (dreht nach EXIF), sonst <img> als Rückfall für ältere Browser */
  private static async load(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' })
      } catch {
        // z. B. HEIC in Chrome – unten mit <img> versuchen
      }
    }
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } catch {
      throw new Error('Dieses Bildformat wird vom Browser nicht unterstützt (bitte JPEG oder PNG)')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}
