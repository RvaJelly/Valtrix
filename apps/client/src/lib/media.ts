import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { t } from '@/i18n/runtime';

// Photos and videos for stories and reels.

export type PickedMedia = {
  type: 'image' | 'video';
  // Shown in the preview before posting.
  uri: string;
  bytes: ArrayBuffer | Uint8Array;
  mimeType: string;
  extension: string;
  durationSeconds: number | null;
  width: number;
  height: number;
};

export const MAX_VIDEO_SECONDS = 60;
// The largest file the storage accepts, in megabytes.
const MAX_MB = 50;
const MAX_BYTES = MAX_MB * 1024 * 1024;

// iPhones shrink a video to a medium size before it uploads, so a whole minute fits in
// 50 MB. Android phones send the clip as it was filmed, and a full-quality phone clip
// passes 50 MB after about half a minute. The words for a reel's length name these
// (client.social.post.reelIntro), chosen by the kind of device.
export const REEL_LIMITS = { seconds: 30, max: MAX_VIDEO_SECONDS, mb: MAX_MB };

// The kind of device, for words that differ between them.
export function deviceKind(): 'android' | 'ios' | 'web' {
  return Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web';
}
// Photos are shrunk to this width, which is what Instagram uses too.
const PHOTO_WIDTH = 1080;

// MP4 and MOV play on every phone. iPhones can't play WebM (what Chrome records on a
// computer), so those are turned away.
const VIDEO_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

export class MediaError extends Error {}

function toBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Opens the camera or the phone's photos. Stories can be a photo or a video;
// reels are always a video. Returns null if the person cancelled.
export async function pickMedia(kind: 'story' | 'reel', from: 'camera' | 'library'): Promise<PickedMedia | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: kind === 'reel' ? ['videos'] : ['images', 'videos'],
    videoMaxDuration: MAX_VIDEO_SECONDS,
    quality: 1,
    // On iPhones: film at medium quality, and make a chosen video a 960x540 MP4 (H.264,
    // which every phone plays), so a minute stays under 50 MB.
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    videoExportPreset: ImagePicker.VideoExportPreset.H264_960x540,
    // iPhones save HEIC photos and HEVC videos; ask for ones every phone can show.
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  if (from === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new MediaError(t('client.social.media.camera'));
    }
  }
  const result =
    from === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;

  const isVideo = asset.type === 'video' || asset.mimeType?.startsWith('video/');
  if (kind === 'reel' && !isVideo) throw new MediaError(t('client.social.media.reelIsVideo'));
  return isVideo ? prepareVideo(asset) : preparePhoto(asset);
}

async function preparePhoto(asset: ImagePicker.ImagePickerAsset): Promise<PickedMedia> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > PHOTO_WIDTH) context.resize({ width: PHOTO_WIDTH });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!saved.base64) throw new MediaError(t('client.social.media.photoUnreadable'));
  return {
    type: 'image',
    uri: saved.uri,
    bytes: toBytes(saved.base64),
    mimeType: 'image/jpeg',
    extension: 'jpg',
    durationSeconds: null,
    width: saved.width,
    height: saved.height,
  };
}

async function prepareVideo(asset: ImagePicker.ImagePickerAsset): Promise<PickedMedia> {
  // The picker gives the length in milliseconds on phones and in seconds on the web, when it knows it.
  const length = asset.duration ? (Platform.OS === 'web' ? asset.duration : asset.duration / 1000) : null;
  const seconds = length ? Math.round(length * 100) / 100 : null;
  if (seconds && seconds > MAX_VIDEO_SECONDS + 0.5) {
    throw new MediaError(t('client.social.media.tooLong', { max: MAX_VIDEO_SECONDS, seconds: Math.round(seconds) }));
  }
  const mimeType = asset.mimeType && asset.mimeType in VIDEO_TYPES ? asset.mimeType : guessVideoType(asset);
  if (!mimeType) throw new MediaError(t('client.social.media.format'));
  if (asset.fileSize && asset.fileSize > MAX_BYTES) throw tooBig();

  const bytes = await fetch(asset.uri).then((r) => r.arrayBuffer());
  if (bytes.byteLength > MAX_BYTES) throw tooBig();
  return {
    type: 'video',
    uri: asset.uri,
    bytes,
    mimeType,
    extension: VIDEO_TYPES[mimeType],
    durationSeconds: seconds ? Math.min(seconds, MAX_VIDEO_SECONDS) : null,
    width: asset.width,
    height: asset.height,
  };
}

function tooBig() {
  return new MediaError(
    t('client.social.media.tooBig', { device: deviceKind(), mb: MAX_MB, seconds: REEL_LIMITS.seconds }),
  );
}

function guessVideoType(asset: ImagePicker.ImagePickerAsset) {
  const name = (asset.fileName ?? asset.uri).toLowerCase();
  if (name.endsWith('.mp4') || name.endsWith('.m4v')) return 'video/mp4';
  if (name.endsWith('.mov')) return 'video/quicktime';
  // Phones record MP4 when nothing says otherwise.
  return asset.mimeType ? null : 'video/mp4';
}
