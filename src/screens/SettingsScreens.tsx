import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Copy,
  Eye,
  Globe,
  Info,
  Lock,
  MoonStar,
  Palette,
  QrCode,
  Shield,
  Sparkles,
  User,
  Wifi,
} from 'lucide-react';
import type {
  AppLanguage,
  AvatarStyleId,
  Conversation,
  UserProfile,
  UserSettings,
} from '../types/quidibi';
import {
  generateDeterministicQrMatrix,
  isQuietHoursActive,
} from '../utils/quidibiLogic';
import { QIAvatar } from '../components/ui/QIAvatar';
import { QIButton } from '../components/ui/QIButton';
import { QIIconButton } from '../components/ui/QIIconButton';
import { QILogo } from '../components/ui/QILogo';
import { QITextField } from '../components/ui/QITextField';

export type SettingsSubpage =
  | 'main'
  | 'profile'
  | 'edit_profile'
  | 'qr_code'
  | 'privacy'
  | 'visibility'
  | 'notifications'
  | 'dodo'
  | 'data_saver'
  | 'locked_chats'
  | 'appearance'
  | 'language'
  | 'about';

interface SettingsScreensProps {
  subpage: SettingsSubpage;
  onNavigate: (page: SettingsSubpage) => void;
  currentUser: UserProfile;
  contacts: UserProfile[];
  lockedConversations: Conversation[];
  settings: UserSettings;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  onUnblockContact: (userId: string) => void;
  onToggleLockConversation: (convId: string) => void;
  onResetDemo: () => void;
  onShowToast: (msg: string) => void;
}

const ToggleRow: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-3.5 border-b border-[#1B1530]/8 dark:border-[#ECE8F8]/10 last:border-b-0">
    <div className="min-w-0">
      <p className="text-sm font-medium text-[#1B1530] dark:text-[#F8F6FF]">{label}</p>
      {description && (
        <p className="text-xs text-[#1B1530]/60 dark:text-[#F8F6FF]/60 mt-0.5">{description}</p>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
        checked ? 'bg-[#7C4DFF]' : 'bg-[#1B1530]/20 dark:bg-[#ECE8F8]/20'
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-[#F8F6FF] transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const SettingsListView: React.FC<{
  currentUser: UserProfile;
  settings: UserSettings;
  activeSubpage: SettingsSubpage;
  onNavigate: (page: SettingsSubpage) => void;
}> = ({ currentUser, settings, activeSubpage, onNavigate }) => {
  const quietNow = isQuietHoursActive(settings.dodo);

  const items: {
    id: SettingsSubpage;
    label: string;
    subtitle: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[] = [
    {
      id: 'profile',
      label: 'Mon profil',
      subtitle: `@${currentUser.username} · ${currentUser.city}`,
      Icon: User,
    },
    {
      id: 'qr_code',
      label: 'Mon QR code',
      subtitle: 'Partager mon @ sans numéro',
      Icon: QrCode,
    },
    {
      id: 'dodo',
      label: 'Mode Dodo',
      subtitle: settings.dodo.enabled
        ? `${settings.dodo.startTime} – ${settings.dodo.endTime}`
        : 'Désactivé',
      Icon: MoonStar,
      badge: quietNow ? 'Actif' : undefined,
    },
    {
      id: 'data_saver',
      label: 'Économie de données',
      subtitle: settings.dataSaver.enabled ? 'Compression activée' : 'Standard',
      Icon: Wifi,
      badge: settings.dataSaver.enabled ? 'Éco' : undefined,
    },
    {
      id: 'locked_chats',
      label: 'Conversations verrouillées',
      subtitle: 'Code PIN & coffre confidentiel',
      Icon: Lock,
    },
    {
      id: 'privacy',
      label: 'Confidentialité',
      subtitle: 'Demandes, comptes bloqués, lecture',
      Icon: Shield,
    },
    {
      id: 'visibility',
      label: 'Paramètres de visibilité',
      subtitle: 'Recherche par @, photo, statuts',
      Icon: Eye,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      subtitle: 'Sons, vibrations, aperçus',
      Icon: Bell,
    },
    {
      id: 'appearance',
      label: 'Apparence et thème',
      subtitle: settings.theme === 'dark' ? 'Mode sombre' : 'Mode clair',
      Icon: Palette,
    },
    {
      id: 'language',
      label: 'Langue',
      subtitle:
        settings.language === 'fr'
          ? 'Français'
          : settings.language === 'ln'
          ? 'Lingala'
          : settings.language === 'sw'
          ? 'Kiswahili'
          : 'English',
      Icon: Globe,
    },
    {
      id: 'about',
      label: 'À propos de QUID IBI',
      subtitle: 'Cayo Nexus Corp · AI DAY 2026',
      Icon: Info,
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-5 pb-3">
        <h1 className="font-display text-2xl font-bold text-[#1B1530] dark:text-[#F8F6FF]">
          Paramètres
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-28 space-y-4">
        {/* Profile Header Card */}
        <div className="flex items-center justify-between gap-3 p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3.5 min-w-0 text-left flex-1 cursor-pointer"
          >
            <QIAvatar
              initials={currentUser.initials}
              styleId={currentUser.avatarStyle}
              size="lg"
              isOnline
            />
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-[#1B1530] dark:text-[#F8F6FF] truncate">
                {currentUser.displayName}
              </p>
              <p className="text-xs font-semibold text-[#7C4DFF]">@{currentUser.username}</p>
              <p className="text-xs text-[#1B1530]/65 dark:text-[#F8F6FF]/65 truncate mt-0.5">
                {currentUser.bio}
              </p>
            </div>
          </button>
          <QIIconButton
            label="Afficher mon QR code"
            variant="primary"
            size="md"
            onClick={() => onNavigate('qr_code')}
          >
            <QrCode className="w-4 h-4" />
          </QIIconButton>
        </div>

        {/* Settings Navigation List */}
        <div className="space-y-1">
          {items.map(({ id, label, subtitle, Icon, badge }) => {
            const active = activeSubpage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-2xl text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#7C4DFF]/12 dark:bg-[#7C4DFF]/20'
                    : 'hover:bg-[#ECE8F8]/70 dark:hover:bg-[#ECE8F8]/8'
                }`}
              >
                <span className="w-10 h-10 rounded-2xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/12 text-[#7C4DFF] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-display font-semibold text-sm text-[#1B1530] dark:text-[#F8F6FF] truncate">
                    {label}
                  </p>
                  <p className="text-xs text-[#1B1530]/60 dark:text-[#F8F6FF]/60 truncate">
                    {subtitle}
                  </p>
                </div>
                {badge && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#2EE6C5] text-[#1B1530]">
                    {badge}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-[#1B1530]/40 dark:text-[#F8F6FF]/40 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const SettingsDetailView: React.FC<SettingsScreensProps> = ({
  subpage,
  onNavigate,
  currentUser,
  contacts,
  lockedConversations,
  settings,
  onUpdateProfile,
  onUpdateSettings,
  onUnblockContact,
  onToggleLockConversation,
  onResetDemo,
  onShowToast,
}) => {
  const [editName, setEditName] = useState(currentUser.displayName);
  const [editBio, setEditBio] = useState(currentUser.bio);
  const [editCity, setEditCity] = useState(currentUser.city);
  const [editAvatar, setEditAvatar] = useState<AvatarStyleId>(currentUser.avatarStyle);
  const [pinDraft, setPinDraft] = useState(settings.lockPin);

  const qrMatrix = useMemo(
    () => generateDeterministicQrMatrix(`quidibi:@${currentUser.username}`),
    [currentUser.username]
  );

  const blockedUsers = contacts.filter((c) => c.isBlocked);

  const TITLES: Record<SettingsSubpage, string> = {
    main: 'Paramètres',
    profile: 'Mon profil',
    edit_profile: 'Modifier le profil',
    qr_code: 'Mon QR code',
    privacy: 'Confidentialité',
    visibility: 'Visibilité',
    notifications: 'Notifications',
    dodo: 'Mode Dodo',
    data_saver: 'Économie de données',
    locked_chats: 'Conversations verrouillées',
    appearance: 'Apparence et thème',
    language: 'Langue',
    about: 'À propos de QUID IBI',
  };

  return (
    <div className="flex flex-col h-full bg-[#F8F6FF] dark:bg-[#1B1530]">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1B1530]/8 dark:border-[#ECE8F8]/12">
        <QIIconButton
          label="Retour aux paramètres"
          variant="surface"
          size="sm"
          onClick={() => onNavigate(subpage === 'edit_profile' ? 'profile' : 'main')}
        >
          <ArrowLeft className="w-4 h-4" />
        </QIIconButton>
        <h2 className="font-display font-bold text-base text-[#1B1530] dark:text-[#F8F6FF]">
          {TITLES[subpage]}
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-5 pb-28 max-w-xl mx-auto w-full space-y-5">
        {/* 29. Mon profil */}
        {subpage === 'profile' && (
          <div className="space-y-5">
            <div className="flex flex-col items-center text-center gap-3 p-6 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10">
              <QIAvatar
                initials={currentUser.initials}
                styleId={currentUser.avatarStyle}
                size="xl"
                isOnline
              />
              <div>
                <h3 className="font-display text-xl font-bold text-[#1B1530] dark:text-[#F8F6FF]">
                  {currentUser.displayName}
                </h3>
                <p className="text-sm font-semibold text-[#7C4DFF]">@{currentUser.username}</p>
                <p className="text-xs text-[#1B1530]/70 dark:text-[#F8F6FF]/70 mt-1">
                  {currentUser.bio}
                </p>
                <p className="text-xs text-[#1B1530]/55 dark:text-[#F8F6FF]/55 mt-1">
                  {currentUser.city} · Aucun numéro de téléphone associé
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <QIButton
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setEditName(currentUser.displayName);
                    setEditBio(currentUser.bio);
                    setEditCity(currentUser.city);
                    setEditAvatar(currentUser.avatarStyle);
                    onNavigate('edit_profile');
                  }}
                >
                  Modifier le profil
                </QIButton>
                <QIButton
                  variant="turquoise"
                  size="md"
                  leftIcon={<QrCode className="w-4 h-4" />}
                  onClick={() => onNavigate('qr_code')}
                >
                  Mon QR code
                </QIButton>
              </div>
            </div>
          </div>
        )}

        {/* 30. Modification du profil */}
        {subpage === 'edit_profile' && (
          <div className="space-y-4">
            <div className="flex justify-center">
              <QIAvatar initials={currentUser.initials} styleId={editAvatar} size="xl" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['orbit', 'wave', 'prism', 'pulse', 'horizon', 'grid'] as AvatarStyleId[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEditAvatar(st)}
                    className={`p-2 rounded-2xl border text-xs font-medium flex flex-col items-center gap-1.5 cursor-pointer ${
                      editAvatar === st
                        ? 'border-[#7C4DFF] bg-[#7C4DFF]/12'
                        : 'border-transparent bg-[#ECE8F8] dark:bg-[#ECE8F8]/10'
                    }`}
                  >
                    <QIAvatar initials={currentUser.initials} styleId={st} size="sm" />
                    <span className="capitalize">{st}</span>
                  </button>
                )
              )}
            </div>
            <QITextField
              label="Nom affiché"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
            <QITextField
              label="Ville"
              value={editCity}
              onChange={(e) => setEditCity(e.target.value)}
            />
            <QITextField
              label="Bio"
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
            />
            <QIButton
              variant="primary"
              size="lg"
              fullWidth
              leftIcon={<Check className="w-4 h-4" />}
              onClick={() => {
                const initials =
                  editName
                    .trim()
                    .split(/\s+/)
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase() || currentUser.initials;
                onUpdateProfile({
                  displayName: editName.trim() || currentUser.displayName,
                  bio: editBio.trim(),
                  city: editCity.trim() || currentUser.city,
                  avatarStyle: editAvatar,
                  initials,
                });
                onShowToast('Profil mis à jour localement.');
                onNavigate('profile');
              }}
            >
              Enregistrer les modifications
            </QIButton>
          </div>
        )}

        {/* 31. Mon QR code */}
        {subpage === 'qr_code' && (
          <div className="flex flex-col items-center text-center gap-5">
            <div className="w-full max-w-xs p-6 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 flex flex-col items-center gap-4">
              <QIAvatar
                initials={currentUser.initials}
                styleId={currentUser.avatarStyle}
                size="lg"
              />
              <div>
                <h3 className="font-display font-bold text-lg text-[#1B1530] dark:text-[#F8F6FF]">
                  {currentUser.displayName}
                </h3>
                <p className="text-sm font-semibold text-[#7C4DFF]">@{currentUser.username}</p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F6FF] border border-[#7C4DFF]/20">
                <svg
                  width="180"
                  height="180"
                  viewBox="0 0 21 21"
                  role="img"
                  aria-label={`QR code de @${currentUser.username}`}
                >
                  {qrMatrix.map((row, r) =>
                    row.map((filled, c) =>
                      filled ? (
                        <rect
                          key={`${r}-${c}`}
                          x={c}
                          y={r}
                          width="1"
                          height="1"
                          rx="0.22"
                          fill="#1B1530"
                        />
                      ) : null
                    )
                  )}
                </svg>
              </div>

              <p className="text-xs text-[#1B1530]/65 dark:text-[#F8F6FF]/65">
                Scanne ce code pour discuter avec moi sans numéro de téléphone.
              </p>
            </div>

            <QIButton
              variant="primary"
              size="md"
              leftIcon={<Copy className="w-4 h-4" />}
              onClick={() => {
                navigator.clipboard?.writeText(`https://quidibi.app/@${currentUser.username}`).catch(() => {});
                onShowToast(`Lien @${currentUser.username} copié !`);
              }}
            >
              Copier mon lien @
            </QIButton>
          </div>
        )}

        {/* 32. Confidentialité */}
        {subpage === 'privacy' && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 px-4 py-1">
              <ToggleRow
                label="Confirmations de lecture"
                description="Afficher la double coche turquoise quand tu lis un message"
                checked={settings.privacy.readReceipts}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    privacy: { ...prev.privacy, readReceipts: val },
                  }))
                }
              />
              <ToggleRow
                label="Filtrer les inconnus en Demandes"
                description="Les nouveaux @ passent par Demandes de messages"
                checked={settings.privacy.messageRequestsEnabled}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    privacy: { ...prev.privacy, messageRequestsEnabled: val },
                  }))
                }
              />
            </div>

            <div className="space-y-2">
              <h3 className="font-display font-semibold text-sm text-[#1B1530] dark:text-[#F8F6FF]">
                Utilisateurs bloqués ({blockedUsers.length})
              </h3>
              {blockedUsers.length === 0 ? (
                <p className="text-xs text-[#1B1530]/60 dark:text-[#F8F6FF]/60 p-4 rounded-2xl bg-[#ECE8F8]/60 dark:bg-[#ECE8F8]/8">
                  Aucun compte bloqué.
                </p>
              ) : (
                blockedUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10"
                  >
                    <span className="text-sm font-medium">@{u.username}</span>
                    <QIButton variant="secondary" size="sm" onClick={() => onUnblockContact(u.id)}>
                      Débloquer
                    </QIButton>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 33. Paramètres de visibilité */}
        {subpage === 'visibility' && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 px-4 py-1">
              <ToggleRow
                label="Afficher ma présence en ligne"
                description="Pastille turquoise visible près de ton avatar"
                checked={settings.privacy.showOnlineStatus}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    privacy: { ...prev.privacy, showOnlineStatus: val },
                  }))
                }
              />
              <ToggleRow
                label="Trouvable par recherche @username"
                description="Permet de te trouver via ton @ sans partager de numéro"
                checked={settings.privacy.discoverableByHandle}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    privacy: { ...prev.privacy, discoverableByHandle: val },
                  }))
                }
              />
            </div>

            <div className="p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 space-y-2.5">
              <p className="text-xs font-semibold text-[#7C4DFF]">Qui voit mes statuts 24h ?</p>
              <div className="flex gap-2">
                {(['contacts', 'everyone', 'selected'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        privacy: { ...prev.privacy, statusVisibility: opt },
                      }))
                    }
                    className={`flex-1 py-2 px-3 rounded-full text-xs font-medium cursor-pointer ${
                      settings.privacy.statusVisibility === opt
                        ? 'bg-[#7C4DFF] text-[#F8F6FF]'
                        : 'bg-[#F8F6FF] dark:bg-[#1B1530] text-[#1B1530] dark:text-[#F8F6FF]'
                    }`}
                  >
                    {opt === 'contacts'
                      ? 'Contacts'
                      : opt === 'everyone'
                      ? 'Tout le monde'
                      : 'Sélection'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 34. Notifications */}
        {subpage === 'notifications' && (
          <div className="rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 px-4 py-1">
            <ToggleRow
              label="Sons des messages"
              checked={settings.notifications.sounds}
              onChange={(val) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  notifications: { ...prev.notifications, sounds: val },
                }))
              }
            />
            <ToggleRow
              label="Vibrations Android"
              checked={settings.notifications.vibration}
              onChange={(val) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  notifications: { ...prev.notifications, vibration: val },
                }))
              }
            />
            <ToggleRow
              label="Aperçu du texte sur l’écran verrouillé"
              checked={settings.notifications.messagePreviews}
              onChange={(val) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  notifications: { ...prev.notifications, messagePreviews: val },
                }))
              }
            />
            <ToggleRow
              label="Alertes de groupes"
              checked={settings.notifications.groupAlerts}
              onChange={(val) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  notifications: { ...prev.notifications, groupAlerts: val },
                }))
              }
            />
          </div>
        )}

        {/* 35. Mode Dodo */}
        {subpage === 'dodo' && (
          <div className="space-y-4">
            <div className="p-5 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 space-y-2">
              <div className="flex items-center gap-2 text-[#7C4DFF]">
                <MoonStar className="w-5 h-5" />
                <h3 className="font-display font-bold text-base">Mode Dodo</h3>
              </div>
              <p className="text-xs text-[#1B1530]/70 dark:text-[#F8F6FF]/70 leading-relaxed">
                Met automatiquement tes notifications en silence pendant la nuit pour préserver
                ton sommeil.
              </p>
            </div>

            <div className="rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 px-4 py-1">
              <ToggleRow
                label="Activer le Mode Dodo"
                checked={settings.dodo.enabled}
                onChange={(val) => {
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dodo: { ...prev.dodo, enabled: val },
                  }));
                  onShowToast(val ? 'Mode Dodo activé.' : 'Mode Dodo désactivé.');
                }}
              />
              <ToggleRow
                label="Autoriser les contacts favoris"
                checked={settings.dodo.allowFavorites}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dodo: { ...prev.dodo, allowFavorites: val },
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <QITextField
                label="Début"
                type="time"
                value={settings.dodo.startTime}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dodo: { ...prev.dodo, startTime: e.target.value },
                  }))
                }
              />
              <QITextField
                label="Fin"
                type="time"
                value={settings.dodo.endTime}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dodo: { ...prev.dodo, endTime: e.target.value },
                  }))
                }
              />
            </div>
          </div>
        )}

        {/* 36. Économie de données */}
        {subpage === 'data_saver' && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 px-4 py-1">
              <ToggleRow
                label="Mode Économie de données"
                description="Optimise QUID IBI pour les forfaits mobiles limités"
                checked={settings.dataSaver.enabled}
                onChange={(val) => {
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dataSaver: { ...prev.dataSaver, enabled: val },
                  }));
                  onShowToast(val ? 'Économie de données activée.' : 'Mode standard rétabli.');
                }}
              />
              <ToggleRow
                label="Compresser les photos & vidéos"
                checked={settings.dataSaver.compressMedia}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dataSaver: { ...prev.dataSaver, compressMedia: val },
                  }))
                }
              />
              <ToggleRow
                label="Téléchargement auto en Wi-Fi uniquement"
                checked={settings.dataSaver.autoDownloadWifiOnly}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dataSaver: { ...prev.dataSaver, autoDownloadWifiOnly: val },
                  }))
                }
              />
              <ToggleRow
                label="Appels audio/vidéo basse consommation"
                checked={settings.dataSaver.lowDataCalls}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dataSaver: { ...prev.dataSaver, lowDataCalls: val },
                  }))
                }
              />
            </div>
          </div>
        )}

        {/* 37. Conversations verrouillées */}
        {subpage === 'locked_chats' && (
          <div className="space-y-5">
            <div className="p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 space-y-3">
              <QITextField
                label="Code PIN du coffre (4 chiffres · démo)"
                value={pinDraft}
                maxLength={4}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                helperText={`Code actuel : ${settings.lockPin}`}
              />
              <QIButton
                variant="primary"
                size="sm"
                onClick={() => {
                  if (pinDraft.length !== 4) {
                    onShowToast('Le PIN doit contenir 4 chiffres.');
                    return;
                  }
                  onUpdateSettings((prev) => ({ ...prev, lockPin: pinDraft }));
                  onShowToast('Code PIN local mis à jour.');
                }}
              >
                Mettre à jour le PIN
              </QIButton>
            </div>

            <div className="space-y-2">
              <h3 className="font-display font-semibold text-sm text-[#1B1530] dark:text-[#F8F6FF]">
                Discussions dans le coffre ({lockedConversations.length})
              </h3>
              {lockedConversations.length === 0 ? (
                <p className="text-xs text-[#1B1530]/60 dark:text-[#F8F6FF]/60 p-4 rounded-2xl bg-[#ECE8F8]/60 dark:bg-[#ECE8F8]/8">
                  Aucune discussion verrouillée. Tu peux verrouiller une discussion depuis son menu
                  d’actions.
                </p>
              ) : (
                lockedConversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10"
                  >
                    <div className="flex items-center gap-3">
                      <QIAvatar initials={conv.initials} styleId={conv.avatarStyle} size="sm" />
                      <span className="font-display font-semibold text-sm">{conv.title}</span>
                    </div>
                    <QIButton
                      variant="secondary"
                      size="sm"
                      onClick={() => onToggleLockConversation(conv.id)}
                    >
                      Déverrouiller
                    </QIButton>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 38. Apparence et thème */}
        {subpage === 'appearance' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onUpdateSettings((prev) => ({ ...prev, theme: 'light' }))}
                className={`p-4 rounded-3xl border-2 text-left cursor-pointer transition-all bg-[#F8F6FF] text-[#1B1530] ${
                  settings.theme === 'light'
                    ? 'border-[#7C4DFF]'
                    : 'border-[#1B1530]/12 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="w-6 h-6 rounded-full bg-[#ECE8F8] border border-[#7C4DFF]/30" />
                  {settings.theme === 'light' && <Check className="w-4 h-4 text-[#7C4DFF]" />}
                </div>
                <p className="font-display font-bold text-sm">Mode clair</p>
                <p className="text-xs opacity-65">Blanc cassé #F8F6FF</p>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings((prev) => ({ ...prev, theme: 'dark' }))}
                className={`p-4 rounded-3xl border-2 text-left cursor-pointer transition-all bg-[#1B1530] text-[#F8F6FF] ${
                  settings.theme === 'dark'
                    ? 'border-[#2EE6C5]'
                    : 'border-[#ECE8F8]/15 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="w-6 h-6 rounded-full bg-[#7C4DFF]" />
                  {settings.theme === 'dark' && <Check className="w-4 h-4 text-[#2EE6C5]" />}
                </div>
                <p className="font-display font-bold text-sm">Mode sombre</p>
                <p className="text-xs opacity-70">Violet nuit #1B1530</p>
              </button>
            </div>

            <div className="rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 px-4 py-1">
              <ToggleRow
                label="Réduire les animations (Android éco)"
                description="Allège les transitions ressort pour les appareils modestes"
                checked={settings.reduceMotion}
                onChange={(val) =>
                  onUpdateSettings((prev) => ({ ...prev, reduceMotion: val }))
                }
              />
            </div>
          </div>
        )}

        {/* 39. Langue */}
        {subpage === 'language' && (
          <div className="space-y-2">
            {(
              [
                { id: 'fr', label: 'Français', native: 'Langue principale · RDC / Congo' },
                { id: 'ln', label: 'Lingala', native: 'Mbote ! Tokosolola awa' },
                { id: 'sw', label: 'Kiswahili', native: 'Karibu QUID IBI' },
                { id: 'en', label: 'English', native: 'International' },
              ] as { id: AppLanguage; label: string; native: string }[]
            ).map((lang) => {
              const selected = settings.language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings((prev) => ({ ...prev, language: lang.id }));
                    onShowToast(`Langue sélectionnée : ${lang.label}`);
                  }}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl border text-left cursor-pointer ${
                    selected
                      ? 'border-[#7C4DFF] bg-[#7C4DFF]/12'
                      : 'border-transparent bg-[#ECE8F8] dark:bg-[#ECE8F8]/10'
                  }`}
                >
                  <div>
                    <p className="font-display font-semibold text-sm text-[#1B1530] dark:text-[#F8F6FF]">
                      {lang.label}
                    </p>
                    <p className="text-xs text-[#1B1530]/60 dark:text-[#F8F6FF]/60">
                      {lang.native}
                    </p>
                  </div>
                  {selected && <Check className="w-4 h-4 text-[#7C4DFF]" />}
                </button>
              );
            })}
          </div>
        )}

        {/* 40. À propos de QUID IBI */}
        {subpage === 'about' && (
          <div className="space-y-5">
            <div className="p-6 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 text-center space-y-3">
              <div className="flex justify-center">
                <QILogo variant="color" size={64} />
              </div>
              <h3 className="font-display text-2xl font-bold text-[#1B1530] dark:text-[#F8F6FF]">
                QUID IBI
              </h3>
              <p className="text-sm font-medium text-[#7C4DFF]">
                « Qui est là ? C’est toi. On se parle, sans donner son numéro. »
              </p>
              <p className="text-xs text-[#1B1530]/70 dark:text-[#F8F6FF]/70">
                Créée par Cayo · Cayo Nexus Corp · Présentation AI DAY — 4 décembre 2026
              </p>
            </div>

            {/* 3 Logo Variants Showcase */}
            <div className="p-4 rounded-3xl bg-[#ECE8F8] dark:bg-[#ECE8F8]/10 space-y-3">
              <p className="text-xs font-semibold text-[#7C4DFF]">
                Variantes officielles du symbole
              </p>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B1530] flex flex-col items-center gap-2">
                  <QILogo variant="color" size={38} />
                  <span className="text-[11px] font-medium">Couleur</span>
                </div>
                <div className="p-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B1530] flex flex-col items-center gap-2">
                  <QILogo variant="mono" size={38} />
                  <span className="text-[11px] font-medium">Monochrome</span>
                </div>
                <div className="p-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B1530] flex flex-col items-center gap-2">
                  <QILogo variant="app-icon" size={38} />
                  <span className="text-[11px] font-medium">Icône App</span>
                </div>
              </div>
            </div>

            {/* Honest Demo Notice */}
            <div className="p-4 rounded-3xl border border-[#7C4DFF]/25 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7C4DFF]">
                <Sparkles className="w-4 h-4" />
                <span>Prototype UI/UX · Simulation locale</span>
              </div>
              <p className="text-xs text-[#1B1530]/70 dark:text-[#F8F6FF]/70 leading-relaxed">
                Cette version présente l’interface complète, la navigation Glassy Tabs V5, les
                thèmes et les interactions locales. Les messages, appels et comptes sont simulés
                localement en attendant la connexion Supabase.
              </p>
            </div>

            <QIButton variant="secondary" size="md" fullWidth onClick={onResetDemo}>
              Réinitialiser les données de démonstration
            </QIButton>
          </div>
        )}
      </div>
    </div>
  );
};
