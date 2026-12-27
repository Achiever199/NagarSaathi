import { describe, expect, it, vi } from 'vitest';
import { createMediaPreviews, revokeMediaPreviews } from './media-preview';

describe('media preview lifecycle', () => {
  it('creates one object URL per selected file and revokes every URL during cleanup', () => {
    const files = [{ name: 'one.jpg' }, { name: 'two.jpg' }] as File[];
    const createUrl = vi.fn((file: File) => `blob:${file.name}`); const revokeUrl = vi.fn();
    const previews = createMediaPreviews(files, createUrl);
    expect(previews.map((preview) => preview.url)).toEqual(['blob:one.jpg', 'blob:two.jpg']);
    revokeMediaPreviews(previews, revokeUrl);
    expect(revokeUrl).toHaveBeenCalledWith('blob:one.jpg');
    expect(revokeUrl).toHaveBeenCalledWith('blob:two.jpg');
  });
});
