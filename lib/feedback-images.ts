import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';

import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_FEEDBACK_ATTACHMENTS,
  base64SizeBytes,
  type FeedbackAttachmentPayload,
} from '@/lib/feedback-validation';

export type FeedbackImageDraft = FeedbackAttachmentPayload & {
  id: string;
  uri: string;
  sizeBytes: number;
};

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function sanitizeFileName(fileName: string, mimeType: string): string {
  const fallbackExt = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('webp')
      ? 'webp'
      : 'jpg';
  const trimmed = fileName.trim().replace(/[^\w.\- ]+/g, '_');
  if (trimmed) return trimmed;
  return `feedback-${Date.now()}.${fallbackExt}`;
}

async function readBase64(uri: string): Promise<string> {
  return FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

function assetToDraft(
  asset: ImagePicker.ImagePickerAsset,
  index: number,
  base64: string,
): FeedbackImageDraft | null {
  const mimeType = (asset.mimeType ?? 'image/jpeg').toLowerCase();
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
    return null;
  }

  const sizeBytes = base64SizeBytes(base64);
  if (sizeBytes <= 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
    return null;
  }

  return {
    id: createId(),
    uri: asset.uri,
    fileName: sanitizeFileName(asset.fileName ?? `image-${index + 1}.jpg`, mimeType),
    mimeType,
    content: base64,
    sizeBytes,
  };
}

export type PickFeedbackImagesResult =
  | { ok: true; images: FeedbackImageDraft[] }
  | { ok: false; error: string };

export async function pickFeedbackImages(
  currentCount: number,
): Promise<PickFeedbackImagesResult> {
  const remaining = MAX_FEEDBACK_ATTACHMENTS - currentCount;
  if (remaining <= 0) {
    return { ok: false, error: `You can attach up to ${MAX_FEEDBACK_ATTACHMENTS} images.` };
  }

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return { ok: false, error: 'Photo library access is needed to attach images.' };
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: remaining > 1,
    selectionLimit: remaining,
    quality: 0.65,
    base64: true,
  });

  if (result.canceled || !result.assets?.length) {
    return { ok: true, images: [] };
  }

  const images: FeedbackImageDraft[] = [];
  let skipped = 0;

  for (const [index, asset] of result.assets.entries()) {
    let base64 = asset.base64 ?? null;

    if (!base64) {
      try {
        base64 = await readBase64(asset.uri);
      } catch {
        skipped += 1;
        continue;
      }
    }

    const draft = assetToDraft(asset, index, base64);
    if (draft) {
      images.push(draft);
    } else {
      skipped += 1;
    }
  }

  if (images.length === 0 && skipped > 0) {
    return {
      ok: false,
      error: 'Images must be JPEG, PNG, HEIC, or WebP and 2 MB or smaller each.',
    };
  }

  return { ok: true, images };
}
