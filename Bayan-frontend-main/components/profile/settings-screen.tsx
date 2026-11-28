'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  ChevronRight,
  User,
  Lock,
  ShieldCheck,
  AlertTriangle,
  Check,
  Download,
  Info,
} from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { isFeatureEnabled } from '@/lib/feature-flags'
import type { UserProfile } from '@/lib/types/profile'
import { SettingsSection, NavRow, Row } from './settings/shared'
import { ProfileFormModal } from './settings/profile-form-modal'
import { FavCategoriesModal } from './settings/fav-categories-modal'
import { EmailPasswordModal } from './settings/email-password-modal'
import { TwoFactorModal } from './settings/two-factor-modal'
import { NotificationPrefsSection } from './settings/notification-prefs'
import { PushNotificationsSection } from './settings/push-notifications'
import { DataPermissionsModal } from './settings/data-permissions-modal'
import { ReadingHistoryModal } from './settings/reading-history-modal'
import { AccountDangerZone } from './settings/account-danger-zone'
import { LanguageSection } from './settings/language-section'
import { ThemeSection } from './settings/theme-section'
import { AccessibilitySection } from './settings/accessibility-section'
import { LegalModals, type LegalModalType } from './settings/legal-modals'

interface SettingsScreenProps {
  onBack?: () => void
  onDeleteAccount?: (password?: string) => Promise<void>
  onOpenApiKeys?: () => void
  onExportData?: () => Promise<void>
  onInstallApp?: () => void
  user?: UserProfile
  updateProfile?: (data: { name?: string; avatar_url?: string; bio?: string }) => Promise<void>
  onEditAvatar?: () => void
}

type ModalType =
  | 'name_avatar'
  | 'bio'
  | 'fav_categories'
  | 'email_password'
  | 'two_factor'
  | 'data_permissions'
  | 'reading_history'
  | LegalModalType
  | null

export function SettingsScreen({
  onBack,
  onDeleteAccount,
  onOpenApiKeys,
  onExportData,
  onInstallApp,
  user: propUser,
  updateProfile: updateProfileCb,
  onEditAvatar,
}: SettingsScreenProps) {
  const router = useRouter()
  const { t } = useLanguage()
  const [activeModal, setActiveModal] = useState<ModalType>(null)
  const [showDelete, setShowDelete] = useState(false)
  const [savedToast, setSavedToast] = useState<string | null>(null)
  const [errorToast, setErrorToast] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setSavedToast(msg)
    setTimeout(() => setSavedToast(null), 2000)
  }, [])

  const showError = useCallback((msg: string) => {
    setErrorToast(msg)
    setTimeout(() => setErrorToast(null), 4000)
  }, [])

  const closeModal = useCallback(() => setActiveModal(null), [])

  const activeLegalModal: LegalModalType | null =
    activeModal === 'terms' || activeModal === 'privacy_policy' || activeModal === 'contact_us'
      ? activeModal
      : null

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common.back')}
            className="flex size-9 items-center justify-center rounded-full glass text-foreground transition-colors hover:bg-accent"
          >
            <ChevronRight className="size-5" />
          </button>
        )}
        <h1 className="font-heading text-xl font-extrabold text-foreground sm:text-2xl">
          {t('settings.title')}
        </h1>
      </div>

      <SettingsSection icon={User} title={t('settings.profile')}>
        <NavRow title={t('settings.name_avatar')} onClick={() => setActiveModal('name_avatar')} />
        <NavRow title={t('settings.bio')} onClick={() => setActiveModal('bio')} />
        {isFeatureEnabled('FAV_CATEGORIES') && (
          <NavRow title={t('settings.fav_categories')} onClick={() => setActiveModal('fav_categories')} />
        )}
      </SettingsSection>

      <SettingsSection icon={Lock} title={t('settings.account')}>
        <NavRow title={t('settings.email_password')} onClick={() => setActiveModal('email_password')} />
        <NavRow title={t('settings.two_factor')} onClick={() => setActiveModal('two_factor')} />
        <button
          type="button"
          onClick={onOpenApiKeys}
          className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-2.5 text-right transition-colors hover:bg-accent/60"
        >
          <span className="text-sm font-semibold text-foreground glass-text-strong">{t('settings.api_keys')}</span>
          <ChevronRight className="size-4 shrink-0 rotate-180 text-muted-foreground" />
        </button>
        <button
          type="button"
          onClick={() => router.push('/billing')}
          className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-2.5 text-right transition-colors hover:bg-accent/60"
        >
          <span className="text-sm font-semibold text-foreground glass-text-strong">{t('settings.payment_methods')}</span>
          <ChevronRight className="size-4 shrink-0 rotate-180 text-muted-foreground" />
        </button>
      </SettingsSection>

      <LanguageSection />

      <ThemeSection />

      <AccessibilitySection showToast={showToast} />

      <NotificationPrefsSection showToast={showToast} />

      <PushNotificationsSection showToast={showToast} />

      <SettingsSection icon={ShieldCheck} title={t('settings.privacy')}>
        {isFeatureEnabled('PRIVACY_SETTINGS') && (
          <NavRow title={t('settings.data_permissions')} onClick={() => setActiveModal('data_permissions')} />
        )}
        {isFeatureEnabled('READING_HISTORY') && (
          <NavRow title={t('settings.reading_history')} onClick={() => setActiveModal('reading_history')} />
        )}
        <button
          type="button"
          onClick={onExportData}
          className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-2.5 text-right transition-colors hover:bg-accent/60"
        >
          <span className="text-sm font-semibold text-foreground glass-text-strong">{t('settings.export_data')}</span>
          <ChevronRight className="size-4 shrink-0 rotate-180 text-muted-foreground" />
        </button>
        <button
          type="button"
          onClick={() => setShowDelete(true)}
          className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-2.5 text-right transition-colors hover:bg-destructive/10"
        >
          <span className="text-sm font-semibold text-destructive">{t('settings.delete_account')}</span>
          <ChevronRight className="size-4 shrink-0 rotate-180 text-destructive/60" />
        </button>
      </SettingsSection>

      {onInstallApp && (
        <SettingsSection icon={Download} title={t('settings.install_app')}>
          <button
            type="button"
            onClick={onInstallApp}
            className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-2.5 text-right transition-colors hover:bg-accent/60"
          >
            <span className="text-sm font-semibold text-foreground glass-text-strong">{t('settings.install_bayan')}</span>
            <Download className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </SettingsSection>
      )}

      <SettingsSection icon={Info} title={t('settings.about')}>
        <Row title={t('settings.version')} control={<span className="text-sm text-muted-foreground glass-text" dir="ltr">{process.env.NEXT_PUBLIC_APP_VERSION || 'v3.2.0'}</span>} />
        <NavRow title={t('settings.terms')} onClick={() => setActiveModal('terms')} />
        <NavRow title={t('settings.privacy_policy')} onClick={() => setActiveModal('privacy_policy')} />
        <NavRow title={t('settings.contact_us')} onClick={() => setActiveModal('contact_us')} />
      </SettingsSection>

      <ProfileFormModal
        open={activeModal === 'name_avatar'}
        type="name_avatar"
        onClose={closeModal}
        user={propUser}
        updateProfile={updateProfileCb}
        onEditAvatar={onEditAvatar}
        showToast={showToast}
        showError={showError}
      />
      <ProfileFormModal
        open={activeModal === 'bio'}
        type="bio"
        onClose={closeModal}
        user={propUser}
        updateProfile={updateProfileCb}
        showToast={showToast}
        showError={showError}
      />
      {isFeatureEnabled('FAV_CATEGORIES') && (
        <FavCategoriesModal open={activeModal === 'fav_categories'} onClose={closeModal} showToast={showToast} showError={showError} />
      )}
      <EmailPasswordModal open={activeModal === 'email_password'} onClose={closeModal} email={propUser?.email} showToast={showToast} showError={showError} />
      <TwoFactorModal open={activeModal === 'two_factor'} onClose={closeModal} showToast={showToast} showError={showError} />
      {isFeatureEnabled('PRIVACY_SETTINGS') && (
        <DataPermissionsModal open={activeModal === 'data_permissions'} onClose={closeModal} showToast={showToast} />
      )}
      {isFeatureEnabled('READING_HISTORY') && (
        <ReadingHistoryModal open={activeModal === 'reading_history'} onClose={closeModal} />
      )}

      <LegalModals activeModal={activeLegalModal} onClose={closeModal} showToast={showToast} />

      <AccountDangerZone show={showDelete} onDeleteAccount={onDeleteAccount} onClose={() => setShowDelete(false)} />

      {savedToast && (
        <div aria-live="polite" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background shadow-lg lg:bottom-6">
          <div className="flex items-center gap-2">
            <Check className="size-4" />
            {savedToast}
          </div>
        </div>
      )}

      {errorToast && (
        <div role="alert" aria-live="assertive" className="fixed bottom-36 left-1/2 z-50 -translate-x-1/2 rounded-full bg-destructive px-5 py-2.5 text-sm font-semibold text-destructive-foreground shadow-lg lg:bottom-16">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4" />
            {errorToast}
          </div>
        </div>
      )}
    </div>
  )
}
