// Existing callers passing a string always use the original host.
export type SearchKey = string | { blipbirdApiKey: string };

interface TweetAuthor {
  userName?: string;
}

export interface TweetEntityUrl {
  url?: string;
  display_url?: string;
  expanded_url?: string;
}

export interface TweetVideoVariant {
  url?: string;
  bitrate?: number;
  bit_rate?: number;
  content_type?: string;
}

export interface TweetVideoInfo {
  variants?: TweetVideoVariant[];
}

export interface TweetMedia {
  type?: string;
  media_key?: string;
  media_url_https?: string;
  url?: string;
  preview_image_url?: string;
  duration_ms?: number;
  width?: number;
  height?: number;
  original_info?: {
    width?: number;
    height?: number;
  };
  variants?: TweetVideoVariant[];
  video_info?: TweetVideoInfo;
}

export interface TweetEntities {
  urls?: TweetEntityUrl[];
  media?: TweetMedia[];
}

export interface TweetExtendedEntities {
  media?: TweetMedia[];
}

export interface Tweet {
  id: string;
  text?: string;
  url?: string;
  createdAt?: string;
  viewCount?: number;
  likeCount?: number;
  quoteCount?: number;
  retweetCount?: number;
  bookmarkCount?: number;
  replyCount?: number;
  retweeted_tweet?: unknown;
  isReply?: boolean;
  quoted_tweet?: unknown;
  author?: TweetAuthor;
  entities?: TweetEntities;
  extendedEntities?: TweetExtendedEntities;
  card?: unknown;
}

export interface SearchResult {
  tweets: Tweet[];
  cursor: string | null;
}

interface SearchApiResponse {
  status?: string;
  has_next_page?: boolean;
  tweets?: Tweet[];
  next_cursor?: string | null;
}

export interface TweetRow {
  tweet_id: string;
  canonical_tweet_id: string;
  is_latest_version: boolean;
  tweet_time: string | null;
  username: string | null;
  link: string | null;
  tweet_text: string | null;
  raw: Tweet;
  impressions: number | null;
  likes: number | null;
  quotes: number | null;
  retweets: number | null;
  bookmarks: number | null;
  replies: number | null;
  is_retweet: boolean;
  is_reply: boolean;
  is_quote: boolean;
  is_breakout: boolean;
}

export async function searchTweets(
  apiKey: SearchKey,
  query: string,
  cursor?: string | null
): Promise<SearchResult> {
  const params = new URLSearchParams({ query, queryType: "Latest" });
  if (cursor) params.set("cursor", cursor);

  const legacy = typeof apiKey === "string";
  const host = legacy ? "api.twitterapi.io" : "api.blipbird.com";
  const resp = await fetch(`https://${host}/twitter/tweet/advanced_search?${params}`, {
    redirect: "error",
    headers: { "X-API-Key": legacy ? apiKey : apiKey.blipbirdApiKey },
    signal: AbortSignal.timeout(30000),
  });

  if (!resp.ok) {
    if (legacy && resp.status === 410) throw new Error("TwitterAPI.io has shut down (410)");
    throw new Error(`X search on ${host} returned HTTP ${resp.status}`);
  }

  const data = (await resp.json()) as SearchApiResponse;
  if (data.status === "error" || !Array.isArray(data.tweets)) {
    throw new Error("Invalid X search response");
  }
  return {
    tweets: data.tweets,
    cursor: data.has_next_page === false ? null : data.next_cursor || null,
  };
}

export async function searchTweetsPaginated(
  apiKey: SearchKey,
  query: string,
  pages = 1
): Promise<Tweet[]> {
  const allTweets: Tweet[] = [];
  let cursor: string | null = null;
  const seen = new Set<string>();

  for (let p = 0; p < pages; p++) {
    const result = await searchTweets(apiKey, query, cursor);
    allTweets.push(...result.tweets);
    if (!result.cursor || seen.has(result.cursor)) break;
    seen.add(result.cursor);
    cursor = result.cursor;
    if (p < pages - 1) await new Promise((r) => setTimeout(r, 5500));
  }

  return allTweets;
}

export function tweetToRow(tweet: Tweet): TweetRow {
  const author = tweet.author ?? {};
  const tweetTime = tweet.createdAt
    ? new Date(tweet.createdAt).toISOString()
    : null;

  return {
    tweet_id: tweet.id,
    canonical_tweet_id: tweet.id,
    is_latest_version: true,
    tweet_time: tweetTime,
    username: author.userName ?? null,
    link: tweet.url ?? null,
    tweet_text: tweet.text ?? null,
    raw: tweet,
    impressions: tweet.viewCount ?? null,
    likes: tweet.likeCount ?? null,
    quotes: tweet.quoteCount ?? null,
    retweets: tweet.retweetCount ?? null,
    bookmarks: tweet.bookmarkCount ?? null,
    replies: tweet.replyCount ?? null,
    is_retweet: !!tweet.retweeted_tweet,
    is_reply: !!tweet.isReply,
    is_quote: !!tweet.quoted_tweet,
    is_breakout: false,
  };
}
