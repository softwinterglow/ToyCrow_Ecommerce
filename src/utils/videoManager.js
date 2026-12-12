import { VIDEO_URLS } from '../data/figures';

const videos = {};
const prefetched = {};

/**
 * Returns or creates the singleton cross-origin <video> element for group 'g1' or 'g2'.
 * Follows section 1 attributes: crossOrigin="anonymous", muted, loop, playsInline, preload="auto".
 */
export function getTurntableVideo(groupKey) {
  if (videos[groupKey]) return videos[groupKey];

  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');
  video.preload = 'auto';
  video.src = VIDEO_URLS[groupKey];

  videos[groupKey] = video;
  return video;
}

/**
 * Prefetches the turntable video via load() once on hover idle callback (section 5).
 * Avoids calling load() if already buffered or actively playing.
 */
export function prefetchTurntableVideo(groupKey) {
  if (prefetched[groupKey]) return;
  prefetched[groupKey] = true;

  const video = getTurntableVideo(groupKey);
  if (video.readyState < 3 && video.paused) {
    video.load();
  }
}

export function markVideoActive(groupKey) {
  prefetched[groupKey] = true;
  return getTurntableVideo(groupKey);
}
