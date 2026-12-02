import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterConversations,
  formatCallDuration,
  generateDeterministicQrMatrix,
  isQuietHoursActive,
  isStatusActive,
  searchUsersByHandle,
  validateUsername,
} from './quidibiLogic';
import type { Conversation, UserProfile } from '../types/quidibi';

test('validateUsername enforces @username rules cleanly', () => {
  assert.deepEqual(validateUsername('@Cayo.Kin'), {
    valid: true,
    normalized: 'cayo.kin',
  });
  assert.equal(validateUsername('ab').valid, false);
  assert.equal(validateUsername('cayo!kin').valid, false);
  assert.equal(validateUsername('.badstart').valid, false);
  assert.equal(validateUsername('admin').valid, false);
});

test('formatCallDuration formats mm:ss accurately', () => {
  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(9), '00:09');
  assert.equal(formatCallDuration(125), '02:05');
});

test('filterConversations separates locked chats and sorts pinned first', () => {
  const contacts: UserProfile[] = [
    {
      id: 'u1',
      username: 'nadia.kin',
      displayName: 'Nadia',
      bio: '',
      city: 'Kinshasa',
      avatarStyle: 'orbit',
      initials: 'NK',
      isOnline: true,
      lastSeenLabel: 'En ligne',
    },
  ];
  const convs: Conversation[] = [
    {
      id: 'c1',
      type: 'direct',
      title: 'Nadia',
      participantIds: ['u1'],
      avatarStyle: 'orbit',
      initials: 'NK',
      unreadCount: 0,
      isPinned: false,
      isMuted: false,
      isLocked: false,
      lastMessageText: 'Salut !',
      lastMessageAt: 2000,
      lastMessageSenderId: 'u1',
    },
    {
      id: 'c2',
      type: 'group',
      title: 'AI Day Team',
      participantIds: ['u1'],
      avatarStyle: 'prism',
      initials: 'AI',
      unreadCount: 2,
      isPinned: true,
      isMuted: false,
      isLocked: false,
      lastMessageText: 'Ready pour le 4 décembre',
      lastMessageAt: 1000,
      lastMessageSenderId: 'u1',
    },
    {
      id: 'c3',
      type: 'direct',
      title: 'Secret',
      participantIds: ['u1'],
      avatarStyle: 'wave',
      initials: 'SC',
      unreadCount: 1,
      isPinned: false,
      isMuted: false,
      isLocked: true,
      lastMessageText: 'Verrouillé',
      lastMessageAt: 3000,
      lastMessageSenderId: 'u1',
    },
  ];

  const all = filterConversations(convs, contacts, '', 'all');
  assert.deepEqual(
    all.map((c) => c.id),
    ['c2', 'c1']
  );

  const locked = filterConversations(convs, contacts, '', 'locked');
  assert.deepEqual(
    locked.map((c) => c.id),
    ['c3']
  );

  const byHandle = filterConversations(convs, contacts, '@nadia', 'all');
  assert.equal(byHandle.length, 2);
});

test('searchUsersByHandle matches @username and excludes blocked users', () => {
  const users: UserProfile[] = [
    {
      id: 'u1',
      username: 'glody_dev',
      displayName: 'Glody M.',
      bio: '',
      city: 'Kinshasa',
      avatarStyle: 'pulse',
      initials: 'GM',
      isOnline: true,
      lastSeenLabel: 'En ligne',
    },
    {
      id: 'u2',
      username: 'blocked_user',
      displayName: 'Blocked',
      bio: '',
      city: 'Goma',
      avatarStyle: 'grid',
      initials: 'BU',
      isOnline: false,
      lastSeenLabel: 'Hier',
      isBlocked: true,
    },
  ];

  assert.equal(searchUsersByHandle(users, '@glody').length, 1);
  assert.equal(searchUsersByHandle(users, 'blocked').length, 0);
});

test('isStatusActive checks 24h expiry and isQuietHoursActive handles overnight Mode Dodo', () => {
  const now = 1_700_000_000_000;
  assert.equal(isStatusActive({ expiresAt: now + 1000 }, now), true);
  assert.equal(isStatusActive({ expiresAt: now - 1000 }, now), false);

  const dodo = { enabled: true, startTime: '22:00', endTime: '07:00', allowFavorites: true };
  assert.equal(isQuietHoursActive(dodo, new Date('2026-12-02T23:30:00')), true);
  assert.equal(isQuietHoursActive(dodo, new Date('2026-12-02T05:00:00')), true);
  assert.equal(isQuietHoursActive(dodo, new Date('2026-12-02T14:00:00')), false);
});

test('generateDeterministicQrMatrix builds a 21x21 matrix deterministically', () => {
  const m1 = generateDeterministicQrMatrix('quidibi:@cayo.kin');
  const m2 = generateDeterministicQrMatrix('quidibi:@cayo.kin');
  assert.equal(m1.length, 21);
  assert.equal(m1[0].length, 21);
  assert.deepEqual(m1, m2);
  assert.equal(m1[0][0], true);
  assert.equal(m1[3][3], true);
});
