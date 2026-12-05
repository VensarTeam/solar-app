import { File } from 'expo-file-system';
import { FlipType, ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_JPEG_BYTES = 700_000;

export function removeFacePhoto(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // The camera and manipulator use temporary files.
  }
}

export async function compressFacePhoto(uri: string, capturedMirrored: boolean) {
  for (const [edge, quality] of [[1280, 0.84], [960, 0.72], [640, 0.55]]) {
    // Decode using the JPEG's EXIF orientation before checking the output size.
    const context = ImageManipulator.manipulate(uri, { maxWidth: edge, maxHeight: edge });
    try {
      // Match the live selfie preview if the camera returns an unmirrored photo.
      if (!capturedMirrored) context.flip(FlipType.Horizontal);
      const image = await context.renderAsync();
      try {
        const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: quality });
        const size = new File(result.uri).size;
        if (size > 0 && size <= MAX_JPEG_BYTES) return result.uri;
        removeFacePhoto(result.uri);
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  }
  throw new Error('The selfie could not be compressed. Try scanning again.');
}
