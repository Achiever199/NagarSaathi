export type MediaPreview = { file: File; url: string };

export function createMediaPreviews(files: File[], createUrl: (file: File) => string = (file) => URL.createObjectURL(file)): MediaPreview[] {
  return files.map((file) => ({ file, url: createUrl(file) }));
}

export function revokeMediaPreviews(previews: MediaPreview[], revokeUrl: (url: string) => void = (url) => URL.revokeObjectURL(url)): void {
  previews.forEach(({ url }) => revokeUrl(url));
}
