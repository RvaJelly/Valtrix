import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { setVideoCacheSizeAsync, type VideoSource } from 'expo-video';
import { Platform } from 'react-native';

// Reels, story videos and chat photos stay on the phone once they have been seen, so seeing one again (scrolling
// back to it, or opening the app the next day) shows it from the phone instead of downloading it again. The same
// file in Voltrix and Voltrix Coach; on the web the browser decides what it keeps, as before.

// The phone keeps at most this much video and lets go of the videos watched longest ago first. The video library's
// own limit is 1 GB, a lot on a phone that is nearly full.
export const VIDEO_CACHE_BYTES = 256 * 1024 * 1024;
// The same limit for photos on iPhones, where the photo library has none of its own (it only lets go of photos
// older than a week). Android's photo library already keeps at most 250 MB.
export const PHOTO_CACHE_BYTES = 256 * 1024 * 1024;
const LIMIT_KEY = 'voltrix.videoCacheBytes';

// A reel or story video for useVideoPlayer, kept on the phone after it plays. The phone keeps a video under its
// address, so the post's id goes with it, after a # (the part of an address that never leaves the phone): every
// post gets its own copy, even one whose file sits where a deleted post's file was. The web gets the plain address.
export function cachedVideo(uri: string, postId: string): VideoSource {
  if (Platform.OS === 'web') return uri;
  return { uri: `${uri}#post-${postId}`, useCaching: true };
}

// The name a chat photo is kept under on the phone. Its private link changes on every start, so the photo is kept
// under who sent it, the message and its place in storage instead: opening the chat again shows it from the phone,
// and a photo can never stand in for another person's, even one saved later at the same place in storage.
export function chatPhotoKey(message: { sender_id: string; id: string; media_path: string }) {
  return `chat/${message.sender_id}/${message.id}/${message.media_path}`;
}

// The video limit can only change while no video is open, so it is set as the app starts, before any screen shows
// one. The phone remembers it, so it is set once rather than on every start. If it can't be set, the library's own
// limit stays and the next start tries again.
async function setLimits() {
  try {
    if (Platform.OS === 'ios') Image.configureCache({ maxDiskSize: PHOTO_CACHE_BYTES });
  } catch {
    // The photo library's own rule (a week) stays.
  }
  try {
    if ((await AsyncStorage.getItem(LIMIT_KEY)) === String(VIDEO_CACHE_BYTES)) return;
    await setVideoCacheSizeAsync(VIDEO_CACHE_BYTES);
    await AsyncStorage.setItem(LIMIT_KEY, String(VIDEO_CACHE_BYTES));
  } catch {
    // Nothing to tell anyone: the videos still play and are still kept.
  }
}

if (Platform.OS !== 'web') setLimits();
