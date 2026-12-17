import JSZip from 'jszip';
import { FollowRecord } from '../types/tiktok';

interface ParsedAccountEntry {
  username: string;
  dateAdded: string;
}

function normalizeHandle(raw: string): string | null {
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Extract handle from TikTok URLs like https://www.tiktok.com/@username
  const urlMatch = cleaned.match(/tiktok\.com\/@([a-zA-Z0-9._]+)/i);
  if (urlMatch?.[1]) {
    cleaned = urlMatch[1];
  }

  cleaned = cleaned.replace(/^@+/, '').replace(/[,\s;]+$/g, '').toLowerCase();
  if (!/^[a-z0-9._]{2,32}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function parseTxtEntries(content: string): ParsedAccountEntry[] {
  const lines = content.split(/\r?\n/);
  const map = new Map<string, string>();
  let currentDate = 'غير محدد';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const dateMatch = trimmed.match(/^Date:\s*(.+)$/i);
    if (dateMatch?.[1]) {
      currentDate = dateMatch[1].trim().slice(0, 10);
      continue;
    }

    const userMatch = trimmed.match(/^(?:Username|UserName|User):\s*(.+)$/i);
    if (userMatch?.[1]) {
      const handle = normalizeHandle(userMatch[1]);
      if (handle && !map.has(handle)) {
        map.set(handle, currentDate);
      }
      continue;
    }

    // Fallback for plain list of handles or links
    if (!trimmed.toLowerCase().startsWith('link:')) {
      const tokens = trimmed.split(/[\s,]+/);
      for (const token of tokens) {
        const handle = normalizeHandle(token);
        if (handle && !map.has(handle)) {
          map.set(handle, currentDate);
        }
      }
    }
  }

  return Array.from(map.entries()).map(([username, dateAdded]) => ({
    username,
    dateAdded,
  }));
}

function extractListFromJsonArray(arr: unknown): ParsedAccountEntry[] {
  if (!Array.isArray(arr)) return [];
  const results = new Map<string, string>();

  for (const item of arr) {
    if (typeof item === 'string') {
      const handle = normalizeHandle(item);
      if (handle && !results.has(handle)) {
        results.set(handle, 'غير محدد');
      }
    } else if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      const rawName =
        record['UserName'] ??
        record['userName'] ??
        record['username'] ??
        record['Username'] ??
        record['Link'];
      const rawDate = record['Date'] ?? record['date'] ?? '';
      if (typeof rawName === 'string') {
        const handle = normalizeHandle(rawName);
        if (handle && !results.has(handle)) {
          results.set(
            handle,
            typeof rawDate === 'string' && rawDate.trim()
              ? rawDate.trim().slice(0, 10)
              : 'غير محدد'
          );
        }
      }
    }
  }

  return Array.from(results.entries()).map(([username, dateAdded]) => ({
    username,
    dateAdded,
  }));
}

function parseTikTokJsonPayload(jsonText: string): {
  followers: ParsedAccountEntry[];
  following: ParsedAccountEntry[];
} {
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;

  let followers: ParsedAccountEntry[] = [];
  let following: ParsedAccountEntry[] = [];

  // Search common TikTok export structures safely
  const searchObject = (node: unknown, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 5) return;
    const obj = node as Record<string, unknown>;

    for (const [key, value] of Object.entries(obj)) {
      const lowerKey = key.toLowerCase();
      if (
        (lowerKey === 'fanslist' || lowerKey === 'follower list' || lowerKey === 'followers') &&
        Array.isArray(value)
      ) {
        followers = extractListFromJsonArray(value);
      } else if (
        (lowerKey === 'following' || lowerKey === 'following list') &&
        Array.isArray(value)
      ) {
        following = extractListFromJsonArray(value);
      } else if (lowerKey === 'follower list' && value && typeof value === 'object') {
        const sub = value as Record<string, unknown>;
        if (Array.isArray(sub['FansList'])) {
          followers = extractListFromJsonArray(sub['FansList']);
        }
      } else if (lowerKey === 'following list' && value && typeof value === 'object') {
        const sub = value as Record<string, unknown>;
        if (Array.isArray(sub['Following'])) {
          following = extractListFromJsonArray(sub['Following']);
        }
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        searchObject(value, depth + 1);
      }
    }
  };

  searchObject(parsed);
  return { followers, following };
}

export function buildRelationshipRecords(
  followers: ParsedAccountEntry[],
  following: ParsedAccountEntry[],
  source: 'export' | 'paste' | 'sample',
  existingWhitelist: Set<string> = new Set()
): FollowRecord[] {
  const followerMap = new Map<string, string>();
  const followingMap = new Map<string, string>();

  for (const item of followers) {
    followerMap.set(item.username, item.dateAdded);
  }
  for (const item of following) {
    followingMap.set(item.username, item.dateAdded);
  }

  const allUsernames = new Set<string>([
    ...followerMap.keys(),
    ...followingMap.keys(),
  ]);

  return Array.from(allUsernames)
    .sort((a, b) => a.localeCompare(b))
    .map((username) => {
      const followsYou = followerMap.has(username);
      const youFollow = followingMap.has(username);
      const dateAdded =
        followingMap.get(username) || followerMap.get(username) || 'غير محدد';

      return {
        id: `tt_${username}`,
        username,
        dateAdded,
        followsYou,
        youFollow,
        whitelisted: existingWhitelist.has(username),
        source,
      };
    });
}

export async function parseTikTokDataFile(
  file: File,
  existingWhitelist: Set<string> = new Set()
): Promise<{
  records: FollowRecord[];
  followersCount: number;
  followingCount: number;
}> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.json')) {
    const text = await file.text();
    const { followers, following } = parseTikTokJsonPayload(text);
    if (followers.length === 0 && following.length === 0) {
      throw new Error(
        'لم يتم العثور على قوائم المتابعين أو المتابَعين داخل ملف JSON. تأكد من تصدير بياناتك من تيك توك بصيغة JSON.'
      );
    }
    return {
      records: buildRelationshipRecords(followers, following, 'export', existingWhitelist),
      followersCount: followers.length,
      followingCount: following.length,
    };
  }

  if (lowerName.endsWith('.zip')) {
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    let followers: ParsedAccountEntry[] = [];
    let following: ParsedAccountEntry[] = [];

    const jsonFiles = Object.keys(zip.files).filter(
      (name) => !zip.files[name].dir && name.toLowerCase().endsWith('.json')
    );

    for (const jsonPath of jsonFiles) {
      const content = await zip.files[jsonPath].async('string');
      try {
        const parsed = parseTikTokJsonPayload(content);
        if (parsed.followers.length > 0) followers = parsed.followers;
        if (parsed.following.length > 0) following = parsed.following;
      } catch {
        // Ignore unrelated JSON files in archive
      }
    }

    if (followers.length === 0 && following.length === 0) {
      const txtFiles = Object.keys(zip.files).filter(
        (name) => !zip.files[name].dir && name.toLowerCase().endsWith('.txt')
      );
      for (const txtPath of txtFiles) {
        const lowerPath = txtPath.toLowerCase();
        if (lowerPath.includes('follower') && !lowerPath.includes('following')) {
          const content = await zip.files[txtPath].async('string');
          followers = parseTxtEntries(content);
        } else if (lowerPath.includes('following')) {
          const content = await zip.files[txtPath].async('string');
          following = parseTxtEntries(content);
        }
      }
    }

    if (followers.length === 0 && following.length === 0) {
      throw new Error(
        'ملف ZIP لا يحتوي على ملفات المتابعة (Followers.txt / Following.txt / user_data_tiktok.json).'
      );
    }

    return {
      records: buildRelationshipRecords(followers, following, 'export', existingWhitelist),
      followersCount: followers.length,
      followingCount: following.length,
    };
  }

  throw new Error('يرجى رفع ملف .zip أو .json الناتج عن تصدير بيانات تيك توك الرسمي.');
}

export function parseManualUserLists(
  followersText: string,
  followingText: string,
  existingWhitelist: Set<string> = new Set()
): {
  records: FollowRecord[];
  followersCount: number;
  followingCount: number;
} {
  const followers = parseTxtEntries(followersText);
  const following = parseTxtEntries(followingText);
  return {
    records: buildRelationshipRecords(followers, following, 'paste', existingWhitelist),
    followersCount: followers.length,
    followingCount: following.length,
  };
}

export function sanitizeCsvCell(value: string): string {
  const trimmed = value.replace(/[\r\n]+/g, ' ').trim();
  const safe = /^[=+\-@]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildRelationshipsCsv(records: FollowRecord[]): string {
  const headers = [
    'Username',
    'Profile_URL',
    'You_Follow',
    'Follows_You',
    'Status',
    'Whitelisted',
    'Date_Added',
  ];
  const rows = records.map((r) => {
    const status =
      r.youFollow && r.followsYou
        ? 'Mutual'
        : r.youFollow && !r.followsYou
          ? 'Not_Following_Back'
          : 'Fan_Only';
    return [
      sanitizeCsvCell(r.username),
      sanitizeCsvCell(`https://www.tiktok.com/@${r.username}`),
      sanitizeCsvCell(r.youFollow ? 'Yes' : 'No'),
      sanitizeCsvCell(r.followsYou ? 'Yes' : 'No'),
      sanitizeCsvCell(status),
      sanitizeCsvCell(r.whitelisted ? 'Yes' : 'No'),
      sanitizeCsvCell(r.dateAdded),
    ].join(',');
  });
  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}
