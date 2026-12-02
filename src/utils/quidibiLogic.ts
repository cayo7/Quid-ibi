import type {
  Conversation,
  DodoModeSettings,
  StatusItem,
  UserProfile,
} from '../types/quidibi';

export interface UsernameValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

const RESERVED_HANDLES = new Set(['admin', 'support', 'quidibi', 'cayo', 'system']);

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function validateUsername(raw: string): UsernameValidationResult {
  const normalized = normalizeUsername(raw);

  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: 'Minimum 3 caractères après @.',
    };
  }
  if (normalized.length > 20) {
    return {
      valid: false,
      normalized,
      error: 'Maximum 20 caractères.',
    };
  }
  if (!/^[a-z0-9._]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Utilise uniquement lettres, chiffres, points ou underscores.',
    };
  }
  if (/^[._]|[._]$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Ne commence pas et ne termine pas par un point ou underscore.',
    };
  }
  if (RESERVED_HANDLES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Ce @username est réservé.',
    };
  }

  return { valid: true, normalized };
}

export function formatShortTime(timestamp: number, now = Date.now()): string {
  const date = new Date(timestamp);
  const diffMs = Math.max(0, now - timestamp);
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffDays === 0) {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
  if (diffDays === 1) {
    return 'Hier';
  }
  if (diffDays < 7) {
    const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    return days[date.getDay()];
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export function formatCallDuration(durationSec: number): string {
  if (durationSec <= 0) return '00:00';
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export type ConversationFilter = 'all' | 'unread' | 'groups' | 'locked';

export function filterConversations(
  conversations: Conversation[],
  contacts: UserProfile[],
  query: string,
  filter: ConversationFilter
): Conversation[] {
  const q = normalizeUsername(query);
  const contactMap = new Map(contacts.map((c) => [c.id, c]));

  return [...conversations]
    .filter((conv) => {
      if (filter === 'unread' && conv.unreadCount === 0) return false;
      if (filter === 'groups' && conv.type !== 'group') return false;
      if (filter === 'locked' && !conv.isLocked) return false;
      if (!filter || filter === 'all') {
        if (conv.isLocked) return false; // locked chats live in locked filter/vault
      }

      if (!q) return true;
      const titleMatch = conv.title.toLowerCase().includes(q);
      const msgMatch = conv.lastMessageText.toLowerCase().includes(q);
      const participantMatch = conv.participantIds.some((pid) => {
        const user = contactMap.get(pid);
        return user ? user.username.toLowerCase().includes(q) : false;
      });
      return titleMatch || msgMatch || participantMatch;
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.lastMessageAt - a.lastMessageAt;
    });
}

export function searchUsersByHandle(
  users: UserProfile[],
  query: string,
  excludeIds: string[] = []
): UserProfile[] {
  const q = normalizeUsername(query);
  const excluded = new Set(excludeIds);
  return users.filter((u) => {
    if (excluded.has(u.id) || u.isBlocked) return false;
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.city.toLowerCase().includes(q)
    );
  });
}

export function isStatusActive(status: Pick<StatusItem, 'expiresAt'>, now = Date.now()): boolean {
  return status.expiresAt > now;
}

export function isQuietHoursActive(dodo: DodoModeSettings, date = new Date()): boolean {
  if (!dodo.enabled) return false;
  const [sh, sm] = dodo.startTime.split(':').map(Number);
  const [eh, em] = dodo.endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;

  const currentMins = date.getHours() * 60 + date.getMinutes();
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  if (startMins <= endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  return currentMins >= startMins || currentMins < endMins;
}

/**
 * Generates a deterministic 21x21 QR-style visual matrix for a user's @username
 * with authentic 7x7 finder patterns at top-left, top-right, and bottom-left.
 */
export function generateDeterministicQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinder = (rowOffset: number, colOffset: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[rowOffset + r][colOffset + c] = isBorder || isCore;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  const inFinderZone = (r: number, c: number) => {
    const topLeft = r < 8 && c < 8;
    const topRight = r < 8 && c >= size - 8;
    const bottomLeft = r >= size - 8 && c < 8;
    return topLeft || topRight || bottomLeft;
  };

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (inFinderZone(r, c)) continue;
      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (hash >>> 0) % 11 < 6;
    }
  }

  return matrix;
}
