'use client'

import { Copy } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { Modal } from './shared'

export type LegalModalType = 'terms' | 'privacy_policy' | 'contact_us'

interface LegalModalsProps {
  activeModal: LegalModalType | null
  onClose: () => void
  showToast: (msg: string) => void
}

function TermsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage()
  return (
    <Modal open={open} onClose={onClose} title={t('settings.terms')}>
      <div className="max-h-80 space-y-3 overflow-y-auto text-sm text-muted-foreground">
        <p>{t('legal.terms_intro')}</p>
        <p><strong>1. {t('legal.terms_1_title')}</strong> {t('legal.terms_1_text')}</p>
        <p><strong>2. {t('legal.terms_2_title')}</strong> {t('legal.terms_2_text')}</p>
        <p><strong>3. {t('legal.terms_3_title')}</strong> {t('legal.terms_3_text')}</p>
        <p><strong>4. {t('legal.terms_4_title')}</strong> {t('legal.terms_4_text')}</p>
        <p><strong>5. {t('legal.terms_5_title')}</strong> {t('legal.terms_5_text')}</p>
        <p>{t('legal.last_updated')}</p>
      </div>
    </Modal>
  )
}

function PrivacyPolicyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage()
  return (
    <Modal open={open} onClose={onClose} title={t('settings.privacy_policy')}>
      <div className="max-h-80 space-y-3 overflow-y-auto text-sm text-muted-foreground">
        <p>{t('legal.privacy_intro')}</p>
        <p><strong>{t('legal.privacy_data_title')}</strong> {t('legal.privacy_data_text')}</p>
        <p><strong>{t('legal.privacy_usage_title')}</strong> {t('legal.privacy_usage_text')}</p>
        <p><strong>{t('legal.privacy_protection_title')}</strong> {t('legal.privacy_protection_text')}</p>
        <p><strong>{t('legal.privacy_sharing_title')}</strong> {t('legal.privacy_sharing_text')}</p>
        <p><strong>{t('legal.privacy_rights_title')}</strong> {t('legal.privacy_rights_text')}</p>
        <p>{t('legal.last_updated')}</p>
      </div>
    </Modal>
  )
}

function ContactUsModal({ open, onClose, showToast }: { open: boolean; onClose: () => void; showToast: (msg: string) => void }) {
  const { t } = useLanguage()
  return (
    <Modal open={open} onClose={onClose} title={t('settings.contact_us')}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('settings.contact_description')}</p>
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => { navigator.clipboard.writeText('support@bayanlibrary.com'); showToast(t('common.copy', {})) }}
            className="flex w-full items-center gap-3 rounded-xl bg-accent/30 px-4 py-3 text-right transition-colors hover:bg-accent"
          >
            <span className="flex-1 text-sm font-semibold text-foreground">{t('settings.contact_email')}</span>
            <Copy className="size-4 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={() => { navigator.clipboard.writeText('@bayanlibrary'); showToast(t('common.copy', {})) }}
            className="flex w-full items-center gap-3 rounded-xl bg-accent/30 px-4 py-3 text-right transition-colors hover:bg-accent"
          >
            <span className="flex-1 text-sm font-semibold text-foreground">{t('settings.contact_twitter')}</span>
            <Copy className="size-4 text-muted-foreground" />
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110"
        >
          {t('settings.close')}
        </button>
      </div>
    </Modal>
  )
}

export function LegalModals({ activeModal, onClose, showToast }: LegalModalsProps) {
  return (
    <>
      <TermsModal open={activeModal === 'terms'} onClose={onClose} />
      <PrivacyPolicyModal open={activeModal === 'privacy_policy'} onClose={onClose} />
      <ContactUsModal open={activeModal === 'contact_us'} onClose={onClose} showToast={showToast} />
    </>
  )
}
