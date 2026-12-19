// Maße für Bilder: verkleinern ohne Verzerren (Upload-Komprimierung, PDF-Seiten).

export interface Size {
  width: number
  height: number
}

export class ImageFit {
  /** Passt (w, h) in den Rahmen ein, ohne zu vergrößern; Seitenverhältnis bleibt erhalten. */
  static contain(size: Size, box: Size, upscale = false): Size {
    if (!size.width || !size.height) return { width: 0, height: 0 }
    let scale = Math.min(box.width / size.width, box.height / size.height)
    if (!upscale) scale = Math.min(1, scale)
    return { width: Math.round(size.width * scale), height: Math.round(size.height * scale) }
  }

  /** Längste Seite auf max begrenzen (für Fotos vom Handy) */
  static maxSide(size: Size, max: number): Size {
    return ImageFit.contain(size, { width: max, height: max })
  }
}
