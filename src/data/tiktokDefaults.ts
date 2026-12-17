import {
  FollowRecord,
  MessageTemplate,
  UnfollowedHistoryEntry,
} from '../types/tiktok';
import { buildRelationshipRecords } from '../utils/tiktokExportParser';

const nowMs = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;

const SAMPLE_FOLLOWING = [
  { username: 'ahmed.creates', dateAdded: '2026-12-10' },
  { username: 'noura_tech', dateAdded: '2026-12-08' },
  { username: 'khalid.vlogs', dateAdded: '2026-12-11' },
  { username: 'studio.riyadh', dateAdded: '2026-12-05' },
  { username: 'fahad_design', dateAdded: '2026-12-11' },
  { username: 'sara.lifestyle', dateAdded: '2026-12-07' },
  { username: 'omar.edits', dateAdded: '2026-12-14' },
  { username: 'lama_podcast', dateAdded: '2026-12-06' },
  { username: 'yasser.fit', dateAdded: '2026-12-14' },
  { username: 'reem.kitchen', dateAdded: '2026-12-03' },
  { username: 'tariq_dev', dateAdded: '2026-12-02' },
  { username: 'dana.travel', dateAdded: '2026-12-12' },
];

const SAMPLE_FOLLOWERS = [
  { username: 'noura_tech', dateAdded: '2026-12-08' },
  { username: 'studio.riyadh', dateAdded: '2026-12-05' },
  { username: 'sara.lifestyle', dateAdded: '2026-12-07' },
  { username: 'lama_podcast', dateAdded: '2026-12-06' },
  { username: 'reem.kitchen', dateAdded: '2026-12-03' },
  { username: 'tariq_dev', dateAdded: '2026-12-02' },
  { username: 'zaid.clips', dateAdded: '2026-12-13' },
  { username: 'mona_art99', dateAdded: '2026-12-14' },
  { username: 'hassan.media', dateAdded: '2026-12-15' },
];

export const SAMPLE_FOLLOW_RECORDS: FollowRecord[] = buildRelationshipRecords(
  SAMPLE_FOLLOWERS,
  SAMPLE_FOLLOWING,
  'sample',
  new Set(['ahmed.creates'])
).map((rec) => {
  if (rec.username === 'khalid.vlogs' || rec.username === 'fahad_design') {
    return {
      ...rec,
      timerActive: true,
      graceDays: 3,
      // Started 4 days ago -> 3-day timer expired!
      followedAt: new Date(nowMs - 4 * DAY_MS).toISOString(),
    };
  }
  if (rec.username === 'omar.edits' || rec.username === 'yasser.fit') {
    return {
      ...rec,
      timerActive: true,
      graceDays: 3,
      // Started 1 day ago -> ~2 days remaining
      followedAt: new Date(nowMs - 1 * DAY_MS).toISOString(),
    };
  }
  return rec;
});

export const SAMPLE_UNFOLLOWED_HISTORY: UnfollowedHistoryEntry[] = [
  {
    username: 'tariq.ghost',
    followedAt: new Date(nowMs - 9 * DAY_MS).toISOString(),
    unfollowedAt: new Date(nowMs - 6 * DAY_MS).toISOString(),
    reason: 'مرت 3 أيام ولم يرد المتابعة',
    repeatAttempts: 1,
  },
  {
    username: 'dana.travel',
    followedAt: new Date(nowMs - 12 * DAY_MS).toISOString(),
    unfollowedAt: new Date(nowMs - 8 * DAY_MS).toISOString(),
    reason: 'مرت 3 أيام ولم يرد المتابعة',
    repeatAttempts: 1,
  },
];

export const DEFAULT_MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: 'tpl-collab',
    title: 'دعوة تعاون وتبادل دعم',
    category: 'للمتابعة المتبادلة',
    body: 'أهلاً @{username}، أسعدني تواصلك وتفاعلك مع محتواي! إذا يناسبك نعمل تعاون أو بث مشترك هذا الأسبوع يسعدني التنسيق معك.',
  },
  {
    id: 'tpl-welcome',
    title: 'رسالة ترحيب للمعجبين الجدد',
    category: 'متابعون لا تتابعهم',
    body: 'مرحباً @{username}، شكراً جزيلاً لمتابعتك لحسابي! يسعدني معرفة أكثر نوع محتوى يعجبك لنركز عليه في الفيديوهات القادمة.',
  },
  {
    id: 'tpl-reminder',
    title: 'متابعة ودية قبل انتهاء المهلة',
    category: 'لمن لا يتابعك',
    body: 'مرحباً @{username}، أتابع حسابك وأقدّر محتواك الرائع. أقوم حالياً بتنظيم قائمة المتابعة لدعم المتفاعلين، يسعدني استمرار التواصل بيننا!',
  },
];

export const BUSINESS_MESSAGING_SNIPPET = `// واجهة TikTok Business Messaging API الرسمية (لحسابات الأعمال الموثقة فقط)
// تشترط موافقة TikTok Developer Portal ورداً خلال نافذة 48 ساعة من رسالة العميل

export async function sendTikTokBusinessReply(
  businessAccessToken: string,
  conversationId: string,
  recipientOpenId: string,
  messageText: string
) {
  const response = await fetch('https://business-api.tiktok.com/open_api/v1.3/business/message/send/', {
    method: 'POST',
    headers: {
      'Access-Token': businessAccessToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      conversation_id: conversationId,
      recipient_type: 'CONVERSATION',
      recipient: recipientOpenId,
      message_type: 'TEXT',
      text: {
        body: messageText,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(\`TikTok Business API error: \${response.status}\`);
  }

  return response.json();
}`;
