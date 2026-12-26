import assert from 'node:assert/strict';
import {nativeMediaHref} from './WebGLTemplate/FastGame/showcase.js';
const help='https://example.test/simbar/FastGame/new/media-app-help.html';
const android='Mozilla/5.0 (Linux; Android 15; Galaxy) AppleWebKit/537.36 Chrome/131';
const samsung='Mozilla/5.0 (Linux; Android 15; SM-S928N) SamsungBrowser/28.0';
const desktop='Mozilla/5.0 (Windows NT 10.0) Chrome/131';
const ios='Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)';
const cases=[
 ['https://www.youtube.com/','com.google.android.youtube','www.youtube.com/'],
 ['https://m.youtube.com/watch?v=abcdefghijk','com.google.android.youtube','www.youtube.com/watch?v=abcdefghijk'],
 ['https://www.youtube.com/watch_videos?video_ids=abcdefghijk,ABCDEFGHIJK','com.google.android.youtube','www.youtube.com/watch_videos?video_ids=abcdefghijk,ABCDEFGHIJK'],
 ['https://open.spotify.com/','com.spotify.music','open.spotify.com/'],
 ['https://open.spotify.com/playlist/example?si=abc','com.spotify.music','open.spotify.com/playlist/example?si=abc']
];
for(const [url,pkg,dest] of cases){
 for(const ua of [android,samsung,'Android']){
  const href=nativeMediaHref(url,ua,help);
  assert(href.startsWith('intent://'+dest+'#Intent;scheme=https;'));
  assert(href.includes(';package='+pkg+';'));
  const fallback=decodeURIComponent(href.match(/S.browser_fallback_url=([^;]+);end$/)[1]);
  assert.equal(new URL(fallback).origin,new URL(help).origin);
  assert.equal(new URL(fallback).pathname,new URL(help).pathname);
 }
 for(const ua of [desktop,ios,''])assert.equal(nativeMediaHref(url,ua,help),url);
}
for(const u of ['https://youtube.com.evil.test/watch','http://www.youtube.com/','https://a@www.youtube.com/','https://example.test/'])assert.equal(nativeMediaHref(u,android,help),u);
console.log('PASS: Galaxy Chrome/Samsung Android intent routes, video and playlist parameters, Spotify package, local help fallback, unchanged desktop/iOS, host allowlist');
