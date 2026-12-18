export type WorkspaceTab =
  | 'overview'
  | 'tiktoklist'
  | 'nonfollowers'
  | 'campaigns'
  | 'api';

export type RelationshipFilter =
  | 'non_followers'
  | 'mutual'
  | 'fans'
  | 'all_following'
  | 'all_followers'
  | 'repeat_history';

export type DataSourceMode = 'sample' | 'export' | 'manual' | 'empty';

export interface TikTokUserProfile {
  open_id?: string;
  union_id?: string;
  avatar_url?: string;
  display_name?: string;
  username?: string;
  bio_description?: string;
  profile_deep_link?: string;
  is_verified?: boolean;
  follower_count?: number;
  following_count?: number;
  likes_count?: number;
  video_count?: number;
}

export interface FollowRecord {
  id: string;
  username: string;
  displayName?: string;
  dateAdded: string;
  followsYou: boolean;
  youFollow: boolean;
  whitelisted: boolean;
  source: 'export' | 'paste' | 'sample' | 'manual_follow';
  followedAt?: string;
  graceDays?: number;
  timerActive?: boolean;
}

export interface UnfollowedHistoryEntry {
  username: string;
  unfollowedAt: string;
  followedAt?: string;
  reason: string;
  repeatAttempts: number;
}

export interface MessageTemplate {
  id: string;
  title: string;
  category: string;
  body: string;
}

export type DispatchStatus = 'pending' | 'opened' | 'sent' | 'skipped';

export interface DispatchRecipient {
  id: string;
  username: string;
  personalizedMessage: string;
  status: DispatchStatus;
  updatedAt?: string;
}

export interface TikFlowPersistedState {
  records: FollowRecord[];
  unfollowedHistory: UnfollowedHistoryEntry[];
  defaultGraceDays: number;
  dataSource: DataSourceMode;
  lastImportedFileName: string | null;
  lastImportedAt: string | null;
  templates: MessageTemplate[];
  activeTemplateId: string;
  customMessageBody: string;
  dispatchQueue: DispatchRecipient[];
  cooldownSeconds: number;
}
