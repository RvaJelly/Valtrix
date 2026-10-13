import AsyncStorage from '@react-native-async-storage/async-storage';
import { setVideoCacheSizeAsync, type VideoSource } from 'expo-video';
import { Platform } from 'react-native';

// Reels and story videos stay on the phone once they have played, so watching one again (scrolling
// back to it, or opening the app the next day) plays it from the phone instead of downloading it
// again. The phone keeps at most this much and lets go of the videos watched longest ago first.
// The video library's own limit is 1 GB, a lot on a phone that is nearly full.
export const VIDEO_CACHE_BYTES = 256 * 1024 * 1024;
const LIMIT_KEY = 'voltrix.videoCacheBytes';

// A reel or story video for useVideoPlayer, kept on the phone after it plays. The web ignores it:
// there the browser decides what it keeps.
export function cachedVideo(uri: string): VideoSource {
  return { uri, useCaching: true };
}

// The limit can only change while no video is open, so it is set as the app starts, before any
// screen shows one. The phone remembers it, so it is set once rather than on every start. If it
// can't be set, the library's own limit stays and the next start tries again.
async function setLimit() {
  try {
    if ((await AsyncStorage.getItem(LIMIT_KEY)) === String(VIDEO_CACHE_BYTES)) return;
    await setVideoCacheSizeAsync(VIDEO_CACHE_BYTES);
    await AsyncStorage.setItem(LIMIT_KEY, String(VIDEO_CACHE_BYTES));
  } catch {
    // Nothing to tell anyone: the videos still play and are still kept.
  }
}

if (Platform.OS !== 'web') setLimit();
