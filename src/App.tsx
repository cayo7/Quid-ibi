import React, { useEffect, useMemo, useState } from 'react';
import { MessageCircle, Phone, CircleDot, Settings as SettingsIcon } from 'lucide-react';
import type {
  AppLanguage,
  CallRecord,
  ChatMessage,
  Conversation,
  MainTab,
  MessageAttachment,
  QuidIbiStore,
  StatusItem,
  UserProfile,
  UserSettings,
} from './types/quidibi';
import { localDemoRepository } from './services/mockRepository';
import { isQuietHoursActive } from './utils/quidibiLogic';
import { QILogo } from './components/ui/QILogo';
import { QINavigationBar } from './components/ui/QINavigationBar';
import { QIStatusViewer } from './components/ui/QIStatusViewer';
import { QIToast, type ToastItem } from './components/ui/QIToast';
import { AuthFlowScreens } from './screens/AuthFlowScreens';
import { ChatRoomView, DiscussionsListView } from './screens/DiscussionsScreens';
import { ActiveCallOverlay, CallDetailView, CallsListView } from './screens/CallsScreens';
import { StatusesListView } from './screens/StatusesScreens';
import {
  SettingsDetailView,
  SettingsListView,
  type SettingsSubpage,
} from './screens/SettingsScreens';

const TAB_LABELS_BY_LANG: Record<AppLanguage, Record<MainTab, string>> = {
  fr: {
    discussions: 'Discussions',
    appels: 'Appels',
    statuts: 'Statuts',
    parametres: 'Paramètres',
  },
  ln: {
    discussions: 'Masolo',
    appels: 'Mabenga',
    statuts: 'Makambo',
    parametres: 'Boponi',
  },
  sw: {
    discussions: 'Mazungumzo',
    appels: 'Simu',
    statuts: 'Hali',
    parametres: 'Mipangilio',
  },
  en: {
    discussions: 'Chats',
    appels: 'Calls',
    statuts: 'Statuses',
    parametres: 'Settings',
  },
};

const GREETING_BY_LANG: Record<AppLanguage, string> = {
  fr: 'Qui est là ? C’est toi',
  ln: 'Nani azali ? Ezali yo',
  sw: 'Nani yupo? Ni wewe',
  en: 'Who’s there? It’s you',
};

const DEMO_AUTO_REPLIES = [
  'Reçu sur QUID IBI ! Le design violet électrique rend super bien.',
  'Top ! On reste connectés par @ sans jamais donner nos numéros.',
  'Bien noté pour la démo de l’AI DAY du 4 décembre 🚀',
  'Message bien reçu, fluide et rapide même en éco données !',
];

export default function App() {
  const [store, setStore] = useState<QuidIbiStore>(() => {
    const loaded = localDemoRepository.load();
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return { ...loaded, isAuthenticated: true };
    }
    return loaded;
  });

  const [activeTab, setActiveTab] = useState<MainTab>('discussions');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>('conv_nadia');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [activeCall, setActiveCall] = useState<{
    peer: UserProfile;
    mediaType: 'audio' | 'video';
  } | null>(null);

  const [viewerSession, setViewerSession] = useState<{
    statuses: StatusItem[];
    initialIndex: number;
  } | null>(null);
  const [viewersTarget, setViewersTarget] = useState<StatusItem | null>(null);

  const [settingsSubpage, setSettingsSubpage] = useState<SettingsSubpage>('main');
  const [toast, setToast] = useState<ToastItem | null>(null);

  // Persist store changes cleanly
  useEffect(() => {
    localDemoRepository.save(store);
  }, [store]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (store.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [store.settings.theme]);

  const showToast = (message: string, tone: ToastItem['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  };

  const contactsMap = useMemo(
    () => new Map(store.contacts.map((c) => [c.id, c])),
    [store.contacts]
  );

  // Compute badges for the 4 bottom navigation tabs
  const navBadges = useMemo(() => {
    const unreadChats = store.conversations
      .filter((c) => !c.isLocked)
      .reduce((acc, c) => acc + c.unreadCount, 0);
    const missedCalls = store.calls.filter((c) => c.direction === 'missed').length;
    const unseenStatuses = store.statuses.filter(
      (s) => s.authorId !== store.currentUser.id && !s.viewedByMe
    ).length;

    return {
      discussions: unreadChats,
      appels: missedCalls,
      statuts: unseenStatuses,
      parametres: 0,
    };
  }, [store.conversations, store.calls, store.statuses, store.currentUser.id]);

  const selectTab = (tab: MainTab) => {
    setActiveTab(tab);
    setMobileDetailOpen(false);
    if (tab !== 'parametres') {
      setSettingsSubpage('main');
    }
  };

  // --- Handlers ---
  const handleSelectConversation = (convId: string) => {
    setSelectedConversationId(convId);
    setMobileDetailOpen(true);
    setStore((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId ? { ...c, unreadCount: 0 } : c
      ),
    }));
  };

  const handleStartDirectChat = (user: UserProfile) => {
    const existing = store.conversations.find(
      (c) => c.type === 'direct' && c.participantIds.includes(user.id)
    );
    if (existing) {
      handleSelectConversation(existing.id);
      return;
    }

    const newConvId = `conv_${user.id}_${Date.now()}`;
    const newConv: Conversation = {
      id: newConvId,
      type: 'direct',
      title: user.displayName,
      participantIds: [user.id],
      avatarStyle: user.avatarStyle,
      initials: user.initials,
      unreadCount: 0,
      isPinned: false,
      isMuted: false,
      isLocked: false,
      lastMessageText: `Nouvelle discussion avec @${user.username}`,
      lastMessageAt: Date.now(),
      lastMessageSenderId: store.currentUser.id,
    };

    setStore((prev) => ({
      ...prev,
      conversations: [newConv, ...prev.conversations],
      messages: { ...prev.messages, [newConvId]: [] },
    }));
    setSelectedConversationId(newConvId);
    setMobileDetailOpen(true);
  };

  const handleCreateGroup = (title: string, memberIds: string[]) => {
    const convId = `conv_grp_${Date.now()}`;
    const initials = title
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const newGroup: Conversation = {
      id: convId,
      type: 'group',
      title,
      participantIds: memberIds,
      adminIds: [store.currentUser.id],
      avatarStyle: 'prism',
      initials: initials || 'GR',
      unreadCount: 0,
      isPinned: false,
      isMuted: false,
      isLocked: false,
      lastMessageText: 'Groupe créé sur QUID IBI',
      lastMessageAt: Date.now(),
      lastMessageSenderId: store.currentUser.id,
    };

    setStore((prev) => ({
      ...prev,
      conversations: [newGroup, ...prev.conversations],
      messages: { ...prev.messages, [convId]: [] },
    }));
    setSelectedConversationId(convId);
    setMobileDetailOpen(true);
    showToast(`Groupe « ${title} » créé !`);
  };

  const handleSendMessage = (
    convId: string,
    payload: {
      text: string;
      attachment?: MessageAttachment;
      voiceDurationSec?: number;
      replyToId?: string;
    }
  ) => {
    const now = Date.now();
    const msgId = `msg_${now}`;
    const newMsg: ChatMessage = {
      id: msgId,
      conversationId: convId,
      senderId: store.currentUser.id,
      text: payload.text,
      createdAt: now,
      status: 'sending',
      replyToId: payload.replyToId,
      attachment: payload.attachment,
      voiceNote: payload.voiceDurationSec
        ? {
            durationSec: payload.voiceDurationSec,
            waveform: [30, 62, 48, 84, 55, 90, 42, 74, 50, 66, 38, 80, 44, 58],
          }
        : undefined,
      reactions: [],
    };

    const previewText = payload.voiceDurationSec
      ? `Message vocal · 0:${String(payload.voiceDurationSec).padStart(2, '0')}`
      : payload.attachment && !payload.text
      ? `📎 ${payload.attachment.title}`
      : payload.text;

    setStore((prev) => ({
      ...prev,
      drafts: { ...prev.drafts, [convId]: '' },
      messages: {
        ...prev.messages,
        [convId]: [...(prev.messages[convId] ?? []), newMsg],
      },
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              lastMessageText: previewText,
              lastMessageAt: now,
              lastMessageSenderId: prev.currentUser.id,
            }
          : c
      ),
    }));

    // Simulate delivery & read progression + friendly demo auto-reply
    window.setTimeout(() => {
      setStore((prev) => ({
        ...prev,
        messages: {
          ...prev.messages,
          [convId]: (prev.messages[convId] ?? []).map((m) =>
            m.id === msgId ? { ...m, status: 'delivered' } : m
          ),
        },
      }));
    }, 350);

    window.setTimeout(() => {
      setStore((prev) => ({
        ...prev,
        messages: {
          ...prev.messages,
          [convId]: (prev.messages[convId] ?? []).map((m) =>
            m.id === msgId ? { ...m, status: 'read' } : m
          ),
        },
        conversations: prev.conversations.map((c) =>
          c.id === convId && c.type === 'direct' ? { ...c, isTyping: true } : c
        ),
      }));
    }, 800);

    window.setTimeout(() => {
      setStore((prev) => {
        const targetConv = prev.conversations.find((c) => c.id === convId);
        if (!targetConv || targetConv.type !== 'direct') {
          return {
            ...prev,
            conversations: prev.conversations.map((c) =>
              c.id === convId ? { ...c, isTyping: false } : c
            ),
          };
        }

        const peerId = targetConv.participantIds[0];
        const replyText =
          DEMO_AUTO_REPLIES[
            (prev.messages[convId]?.length ?? 0) % DEMO_AUTO_REPLIES.length
          ];
        const replyMsg: ChatMessage = {
          id: `msg_reply_${Date.now()}`,
          conversationId: convId,
          senderId: peerId,
          text: replyText,
          createdAt: Date.now(),
          status: 'read',
          reactions: [],
        };

        return {
          ...prev,
          messages: {
            ...prev.messages,
            [convId]: [...(prev.messages[convId] ?? []), replyMsg],
          },
          conversations: prev.conversations.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  isTyping: false,
                  lastMessageText: replyText,
                  lastMessageAt: replyMsg.createdAt,
                  lastMessageSenderId: peerId,
                }
              : c
          ),
        };
      });
    }, 1850);
  };

  const handleReactMessage = (convId: string, msgId: string, emoji: string) => {
    setStore((prev) => ({
      ...prev,
      messages: {
        ...prev.messages,
        [convId]: (prev.messages[convId] ?? []).map((m) => {
          if (m.id !== msgId) return m;
          const existing = m.reactions.find((r) => r.emoji === emoji);
          if (!existing) {
            return {
              ...m,
              reactions: [...m.reactions, { emoji, count: 1, reactedByMe: true }],
            };
          }
          if (existing.reactedByMe) {
            return {
              ...m,
              reactions: m.reactions
                .map((r) =>
                  r.emoji === emoji
                    ? { ...r, count: r.count - 1, reactedByMe: false }
                    : r
                )
                .filter((r) => r.count > 0),
            };
          }
          return {
            ...m,
            reactions: m.reactions.map((r) =>
              r.emoji === emoji
                ? { ...r, count: r.count + 1, reactedByMe: true }
                : r
            ),
          };
        }),
      },
    }));
  };

  const handleAcceptRequest = (reqId: string) => {
    const req = store.requests.find((r) => r.id === reqId);
    if (!req) return;
    const sender = contactsMap.get(req.fromUserId);
    if (!sender) return;

    const convId = `conv_${sender.id}_${Date.now()}`;
    const newConv: Conversation = {
      id: convId,
      type: 'direct',
      title: sender.displayName,
      participantIds: [sender.id],
      avatarStyle: sender.avatarStyle,
      initials: sender.initials,
      unreadCount: 0,
      isPinned: false,
      isMuted: false,
      isLocked: false,
      lastMessageText: req.previewMessage,
      lastMessageAt: req.receivedAt,
      lastMessageSenderId: sender.id,
    };

    const initialMsg: ChatMessage = {
      id: `msg_req_${Date.now()}`,
      conversationId: convId,
      senderId: sender.id,
      text: req.previewMessage,
      createdAt: req.receivedAt,
      status: 'read',
      reactions: [],
    };

    setStore((prev) => ({
      ...prev,
      requests: prev.requests.filter((r) => r.id !== reqId),
      conversations: [newConv, ...prev.conversations],
      messages: { ...prev.messages, [convId]: [initialMsg] },
    }));
    setSelectedConversationId(convId);
    setMobileDetailOpen(true);
    showToast(`Demande de @${sender.username} acceptée.`);
  };

  const handleEndCall = (durationSec: number) => {
    if (!activeCall) return;
    const record: CallRecord = {
      id: `call_${Date.now()}`,
      peerId: activeCall.peer.id,
      direction: 'outgoing',
      mediaType: activeCall.mediaType,
      startedAt: Date.now(),
      durationSec,
    };
    setStore((prev) => ({
      ...prev,
      calls: [record, ...prev.calls],
    }));
    setActiveCall(null);
    showToast(`Appel terminé (${durationSec}s) · Enregistré dans l’historique.`);
  };

  // --- Auth Flow before entering Main App ---
  if (!store.isAuthenticated) {
    return (
      <div className={store.settings.reduceMotion ? 'qi-motion-safe' : ''}>
        <AuthFlowScreens
          existingProfile={store.currentUser}
          reduceMotion={store.settings.reduceMotion}
          onCompleteAuth={(updates) => {
            setStore((prev) => ({
              ...prev,
              isAuthenticated: true,
              currentUser: { ...prev.currentUser, ...updates },
            }));
            showToast('Bienvenue sur QUID IBI !');
          }}
          onQuickDemoEnter={() => {
            setStore((prev) => ({ ...prev, isAuthenticated: true }));
            showToast('Connecté en démo en tant que @cayo.kin');
          }}
        />
        <QIToast toast={toast} reduceMotion={store.settings.reduceMotion} />
      </div>
    );
  }

  const activeConversation =
    store.conversations.find((c) => c.id === selectedConversationId) ?? null;
  const activeCallRecord =
    store.calls.find((c) => c.id === selectedCallId) ?? null;

  const isDodoActive = isQuietHoursActive(store.settings.dodo);
  const tabLabels = TAB_LABELS_BY_LANG[store.settings.language];
  const greetingLabel = GREETING_BY_LANG[store.settings.language];

  // Hide bottom floating Glassy Navigation Tabs V5 on mobile only when inside a pushed detail subscreen (e.g. active chat room)
  const hideMobileNavBar =
    mobileDetailOpen &&
    ((activeTab === 'discussions' && activeConversation !== null) ||
      (activeTab === 'appels' && activeCallRecord !== null) ||
      (activeTab === 'parametres' && settingsSubpage !== 'main'));

  return (
    <div
      className={`h-screen w-full bg-[#F8F6FF] dark:bg-[#1B1530] text-[#1B1530] dark:text-[#F8F6FF] overflow-hidden ${
        store.settings.reduceMotion ? 'qi-motion-safe' : ''
      }`}
    >
      <div className="max-w-[1440px] mx-auto h-full flex">
        {/* LEFT PANE (Full screen on mobile when detail closed; 410px sidebar on desktop) */}
        <aside
          className={`${
            hideMobileNavBar ? 'hidden lg:flex' : 'flex'
          } flex-col w-full lg:w-[410px] xl:w-[430px] shrink-0 h-full relative lg:border-r border-[#1B1530]/8 dark:border-[#ECE8F8]/12 bg-[#F8F6FF] dark:bg-[#1B1530]`}
        >
          <main className="flex-1 min-h-0 flex flex-col">
            {activeTab === 'discussions' && (
              <DiscussionsListView
                currentUser={store.currentUser}
                contacts={store.contacts}
                conversations={store.conversations}
                messagesByConversation={store.messages}
                requests={store.requests}
                statuses={store.statuses}
                selectedConversationId={selectedConversationId}
                lockPin={store.settings.lockPin}
                reduceMotion={store.settings.reduceMotion}
                isDodoActive={isDodoActive}
                isDataSaver={store.settings.dataSaver.enabled}
                greetingLabel={greetingLabel}
                onSelectConversation={handleSelectConversation}
                onStartDirectChat={handleStartDirectChat}
                onCreateGroup={handleCreateGroup}
                onAcceptRequest={handleAcceptRequest}
                onIgnoreRequest={(reqId) => {
                  setStore((prev) => ({
                    ...prev,
                    requests: prev.requests.filter((r) => r.id !== reqId),
                  }));
                  showToast('Demande ignorée.', 'info');
                }}
                onBlockRequestUser={(reqId) => {
                  const req = store.requests.find((r) => r.id === reqId);
                  setStore((prev) => ({
                    ...prev,
                    requests: prev.requests.filter((r) => r.id !== reqId),
                    contacts: prev.contacts.map((c) =>
                      c.id === req?.fromUserId ? { ...c, isBlocked: true } : c
                    ),
                  }));
                  showToast('Utilisateur bloqué.', 'warning');
                }}
                onOpenProfile={() => {
                  setActiveTab('parametres');
                  setSettingsSubpage('profile');
                  setMobileDetailOpen(true);
                }}
              />
            )}

            {activeTab === 'appels' && (
              <CallsListView
                calls={store.calls}
                contactsMap={contactsMap}
                selectedCallId={selectedCallId}
                onSelectCall={(id) => {
                  setSelectedCallId(id);
                  setMobileDetailOpen(Boolean(id));
                }}
                onStartCall={(peer, mediaType) => setActiveCall({ peer, mediaType })}
                onOpenChatWithPeer={handleStartDirectChat}
              />
            )}

            {activeTab === 'statuts' && (
              <StatusesListView
                statuses={store.statuses}
                currentUser={store.currentUser}
                contactsMap={contactsMap}
                reduceMotion={store.settings.reduceMotion}
                onOpenViewer={(initialIndex, filteredStatuses) =>
                  setViewerSession({ statuses: filteredStatuses, initialIndex })
                }
                onCreateStatus={(payload) => {
                  const now = Date.now();
                  const newStatus: StatusItem = {
                    id: `st_${now}`,
                    authorId: store.currentUser.id,
                    kind: payload.kind,
                    text: payload.text,
                    caption: payload.caption,
                    backgroundToken: payload.backgroundToken,
                    mediaVariant: payload.mediaVariant,
                    createdAt: now,
                    expiresAt: now + 24 * 3_600_000,
                    viewers: [
                      { userId: 'u_nadia', viewedAt: now + 1000 },
                    ],
                    viewedByMe: true,
                  };
                  setStore((prev) => ({
                    ...prev,
                    statuses: [newStatus, ...prev.statuses],
                  }));
                  showToast('Statut publié pour 24 heures !');
                }}
                viewersTarget={viewersTarget}
                onCloseViewers={() => setViewersTarget(null)}
              />
            )}

            {activeTab === 'parametres' && (
              <SettingsListView
                currentUser={store.currentUser}
                settings={store.settings}
                activeSubpage={settingsSubpage}
                onNavigate={(page) => {
                  setSettingsSubpage(page);
                  setMobileDetailOpen(page !== 'main');
                }}
              />
            )}
          </main>

          {/* Signature Floating Glassy Navigation Tabs V5 */}
          <div className="pointer-events-none fixed lg:absolute bottom-0 inset-x-0 z-40 pb-2">
            <div className="pointer-events-auto">
              <QINavigationBar
                activeTab={activeTab}
                onSelectTab={selectTab}
                badges={navBadges}
                reduceMotion={store.settings.reduceMotion}
                labels={tabLabels}
              />
            </div>
          </div>
        </aside>

        {/* RIGHT PANE (Full screen on mobile when detail open; always visible on lg+ desktop) */}
        <section
          className={`${
            hideMobileNavBar ? 'flex' : 'hidden lg:flex'
          } flex-1 min-w-0 h-full flex-col bg-[#F8F6FF] dark:bg-[#1B1530]`}
        >
          {activeTab === 'discussions' && activeConversation ? (
            <ChatRoomView
              conversation={activeConversation}
              messages={store.messages[activeConversation.id] ?? []}
              currentUser={store.currentUser}
              contacts={store.contacts}
              draft={store.drafts[activeConversation.id] ?? ''}
              reduceMotion={store.settings.reduceMotion}
              isDataSaver={store.settings.dataSaver.enabled}
              onDraftChange={(txt) =>
                setStore((prev) => ({
                  ...prev,
                  drafts: { ...prev.drafts, [activeConversation.id]: txt },
                }))
              }
              onBack={() => setMobileDetailOpen(false)}
              onSendMessage={(payload) => handleSendMessage(activeConversation.id, payload)}
              onReactMessage={(msgId, emoji) =>
                handleReactMessage(activeConversation.id, msgId, emoji)
              }
              onDeleteMessage={(msgId) => {
                setStore((prev) => ({
                  ...prev,
                  messages: {
                    ...prev.messages,
                    [activeConversation.id]: (
                      prev.messages[activeConversation.id] ?? []
                    ).filter((m) => m.id !== msgId),
                  },
                }));
                showToast('Message supprimé.', 'info');
              }}
              onCopyText={(txt) => {
                navigator.clipboard?.writeText(txt).catch(() => {});
                showToast('Texte copié.');
              }}
              onStartCall={(peer, mediaType) => setActiveCall({ peer, mediaType })}
              onTogglePin={(cid) => {
                setStore((prev) => ({
                  ...prev,
                  conversations: prev.conversations.map((c) =>
                    c.id === cid ? { ...c, isPinned: !c.isPinned } : c
                  ),
                }));
                showToast('Épinglage mis à jour.');
              }}
              onToggleMute={(cid) => {
                setStore((prev) => ({
                  ...prev,
                  conversations: prev.conversations.map((c) =>
                    c.id === cid ? { ...c, isMuted: !c.isMuted } : c
                  ),
                }));
                showToast('Préférence de sourdine mise à jour.');
              }}
              onToggleLock={(cid) => {
                setStore((prev) => ({
                  ...prev,
                  conversations: prev.conversations.map((c) =>
                    c.id === cid ? { ...c, isLocked: !c.isLocked } : c
                  ),
                }));
                showToast('Statut de verrouillage mis à jour.');
              }}
              onClearHistory={(cid) => {
                setStore((prev) => ({
                  ...prev,
                  messages: { ...prev.messages, [cid]: [] },
                  conversations: prev.conversations.map((c) =>
                    c.id === cid ? { ...c, lastMessageText: 'Historique effacé' } : c
                  ),
                }));
                showToast('Messages effacés.', 'info');
              }}
              onDeleteConversation={(cid) => {
                setStore((prev) => ({
                  ...prev,
                  conversations: prev.conversations.filter((c) => c.id !== cid),
                }));
                setSelectedConversationId(null);
                setMobileDetailOpen(false);
                showToast('Conversation supprimée.', 'info');
              }}
              onBlockUser={(uid) => {
                setStore((prev) => ({
                  ...prev,
                  contacts: prev.contacts.map((c) =>
                    c.id === uid ? { ...c, isBlocked: true } : c
                  ),
                }));
                showToast('Contact bloqué.', 'warning');
              }}
              onAddGroupMember={(cid, uid) => {
                setStore((prev) => ({
                  ...prev,
                  conversations: prev.conversations.map((c) =>
                    c.id === cid && !c.participantIds.includes(uid)
                      ? { ...c, participantIds: [...c.participantIds, uid] }
                      : c
                  ),
                }));
                showToast('Membre ajouté au groupe.');
              }}
              onRemoveGroupMember={(cid, uid) => {
                setStore((prev) => ({
                  ...prev,
                  conversations: prev.conversations.map((c) =>
                    c.id === cid
                      ? {
                          ...c,
                          participantIds: c.participantIds.filter((id) => id !== uid),
                        }
                      : c
                  ),
                }));
                showToast('Membre retiré du groupe.', 'info');
              }}
            />
          ) : activeTab === 'appels' &&
            activeCallRecord &&
            contactsMap.get(activeCallRecord.peerId) ? (
            <CallDetailView
              call={activeCallRecord}
              peer={contactsMap.get(activeCallRecord.peerId)!}
              allCallsWithPeer={store.calls.filter(
                (c) => c.peerId === activeCallRecord.peerId
              )}
              onBack={() => setMobileDetailOpen(false)}
              onStartCall={(peer, mediaType) => setActiveCall({ peer, mediaType })}
              onOpenChat={(peer) => {
                setActiveTab('discussions');
                handleStartDirectChat(peer);
              }}
            />
          ) : activeTab === 'parametres' && settingsSubpage !== 'main' ? (
            <SettingsDetailView
              subpage={settingsSubpage}
              onNavigate={(page) => {
                setSettingsSubpage(page);
                setMobileDetailOpen(page !== 'main');
              }}
              currentUser={store.currentUser}
              contacts={store.contacts}
              lockedConversations={store.conversations.filter((c) => c.isLocked)}
              settings={store.settings}
              onUpdateProfile={(updates) =>
                setStore((prev) => ({
                  ...prev,
                  currentUser: { ...prev.currentUser, ...updates },
                }))
              }
              onUpdateSettings={(updater) =>
                setStore((prev) => ({
                  ...prev,
                  settings: updater(prev.settings),
                }))
              }
              onUnblockContact={(uid) => {
                setStore((prev) => ({
                  ...prev,
                  contacts: prev.contacts.map((c) =>
                    c.id === uid ? { ...c, isBlocked: false } : c
                  ),
                }));
                showToast('Contact débloqué.');
              }}
              onToggleLockConversation={(cid) => {
                setStore((prev) => ({
                  ...prev,
                  conversations: prev.conversations.map((c) =>
                    c.id === cid ? { ...c, isLocked: !c.isLocked } : c
                  ),
                }));
                showToast('Discussion retirée du coffre.');
              }}
              onResetDemo={() => {
                const fresh = localDemoRepository.reset();
                setStore({ ...fresh, isAuthenticated: true });
                setSelectedConversationId('conv_nadia');
                setSettingsSubpage('main');
                showToast('Données de démonstration réinitialisées.');
              }}
              onShowToast={showToast}
            />
          ) : (
            /* Desktop Workspace Welcome State when no item is open in Right Pane */
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <div className="w-20 h-20 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 flex items-center justify-center mb-5">
                <QILogo variant="color" size={52} />
              </div>
              <h2 className="font-display text-2xl font-bold text-[#1B1530] dark:text-[#F8F6FF]">
                QUID IBI · @{store.currentUser.username}
              </h2>
              <p className="text-sm text-[#1B1530]/65 dark:text-[#F8F6FF]/65 max-w-md mt-2 leading-relaxed">
                « Qui est là ? C’est toi. On se parle, sans donner son numéro. »
              </p>

              <div className="grid grid-cols-2 gap-3 mt-8 max-w-md w-full text-left">
                <button
                  type="button"
                  onClick={() => {
                    selectTab('discussions');
                    handleSelectConversation('conv_nadia');
                  }}
                  className="p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 hover:bg-[#7C4DFF]/12 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5 text-[#7C4DFF] mb-2" />
                  <p className="font-display font-semibold text-sm">Discussions</p>
                  <p className="text-xs opacity-65">Ouvrir un échange par @</p>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('appels')}
                  className="p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 hover:bg-[#7C4DFF]/12 transition-colors cursor-pointer"
                >
                  <Phone className="w-5 h-5 text-[#FF4F9A] mb-2" />
                  <p className="font-display font-semibold text-sm">Appels</p>
                  <p className="text-xs opacity-65">Audio & vidéo fluides</p>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('statuts')}
                  className="p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 hover:bg-[#7C4DFF]/12 transition-colors cursor-pointer"
                >
                  <CircleDot className="w-5 h-5 text-[#2EE6C5] mb-2" />
                  <p className="font-display font-semibold text-sm">Statuts 24h</p>
                  <p className="text-xs opacity-65">Partages éphémères</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    selectTab('parametres');
                    setSettingsSubpage('qr_code');
                  }}
                  className="p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 hover:bg-[#7C4DFF]/12 transition-colors cursor-pointer"
                >
                  <SettingsIcon className="w-5 h-5 text-[#7C4DFF] mb-2" />
                  <p className="font-display font-semibold text-sm">Mon QR Code</p>
                  <p className="text-xs opacity-65">Partager @{store.currentUser.username}</p>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Fullscreen Status Viewer (Screen 23) */}
      {viewerSession && (
        <QIStatusViewer
          statuses={viewerSession.statuses}
          initialIndex={viewerSession.initialIndex}
          contactsMap={contactsMap}
          currentUser={store.currentUser}
          onClose={() => setViewerSession(null)}
          onViewed={(statusId) => {
            setStore((prev) => ({
              ...prev,
              statuses: prev.statuses.map((s) =>
                s.id === statusId ? { ...s, viewedByMe: true } : s
              ),
            }));
          }}
          onOpenViewers={(st) => setViewersTarget(st)}
          onQuickReply={(authorId, txt) => {
            const peer = contactsMap.get(authorId);
            if (!peer) return;
            const existing = store.conversations.find(
              (c) => c.type === 'direct' && c.participantIds.includes(peer.id)
            );
            if (existing) {
              setActiveTab('discussions');
              setSelectedConversationId(existing.id);
              setMobileDetailOpen(true);
              handleSendMessage(existing.id, { text: `Sur ton statut : ${txt}` });
            } else {
              handleStartDirectChat(peer);
            }
            showToast(`Réponse envoyée à @${peer.username}`);
          }}
        />
      )}

      {/* Fullscreen Audio / Video Call Overlay (Screens 20 & 21) */}
      {activeCall && (
        <ActiveCallOverlay
          peer={activeCall.peer}
          mediaType={activeCall.mediaType}
          currentUser={store.currentUser}
          onHangup={handleEndCall}
        />
      )}

      <QIToast toast={toast} reduceMotion={store.settings.reduceMotion} />
    </div>
  );
}
