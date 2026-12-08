// YouTube チャンネルの動画一覧を、ビルドのときに公式の RSS フィードから取ってくる。
// RSS には新しい順に最大15本が入っている。取れなかったときは空の一覧を返す（ページ側で案内を出す）。
import { LINKS } from '../consts';

export interface Video {
  id: string;
  title: string;
  published: string;
  short: boolean;
}

// チャンネルID（UC で始まる）。分かっていればここに書くと、ハンドルからの検索を省ける
const CHANNEL_ID = 'UC0cxGk2SlTSZ9PrAKVURZkw'; // ラクダ理学

const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

async function channelId(): Promise<string | null> {
  if (CHANNEL_ID) return CHANNEL_ID;
  const res = await fetch(LINKS.youtube, { headers: { 'Accept-Language': 'ja' } });
  if (!res.ok) return null;
  const html = await res.text();
  const m =
    html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ||
    html.match(/"externalId":"(UC[\w-]{22})"/) ||
    html.match(/"channelId":"(UC[\w-]{22})"/);
  return m ? m[1] : null;
}

let cache: Promise<Video[]> | null = null;

export function getVideos(): Promise<Video[]> {
  cache ??= (async () => {
    try {
      const id = await channelId();
      console.log(`[youtube] channel id: ${id}`);
      if (!id) return [];
      const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
      if (!res.ok) return [];
      const xml = await res.text();
      const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
        const vid = e.match(/<yt:videoId>([^<]+)</)?.[1] ?? '';
        const link = e.match(/<link rel="alternate" href="([^"]+)"/)?.[1] ?? '';
        return {
          id: vid,
          title: decode(e.match(/<title>([^<]*)</)?.[1] ?? ''),
          published: e.match(/<published>([^<]+)</)?.[1] ?? '',
          short: link.includes('/shorts/'),
        };
      });
      console.log(`[youtube] ${videos.length} videos`);
      return videos.filter((v) => v.id);
    } catch (err) {
      console.warn('[youtube] 動画一覧を取得できませんでした', err);
      return [];
    }
  })();
  return cache;
}
