'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { WelcomeScreen } from '@/components/bayan/auth/welcome-screen'
import { VerifiedScreen } from '@/components/bayan/auth/verified-screen'
import { LoginScreen } from '@/components/bayan/auth/login-screen'
import { RegisterScreen, type RegisterValues } from '@/components/bayan/auth/register-screen'
import { VerifyEmailScreen } from '@/components/bayan/auth/verify-email-screen'
import { ForgotPasswordScreen } from '@/components/bayan/auth/forgot-password-screen'
import { ResetPasswordScreen } from '@/components/bayan/auth/reset-password-screen'
import { Challenge2faScreen } from '@/components/bayan/auth/challenge-2fa-screen'
import { useAuth } from '@/lib/hooks/use-auth'
import { useApiError } from '@/lib/hooks/use-api-error'
import { useLanguageStore } from '@/lib/stores/language-store'
import { sanitizeRedirect } from '@/lib/utils/redirect'
import { SUPPORTED_LANGUAGES } from '@/lib/stores/language-store'
import { useGoogleSignIn, verifyGoogleIdToken } from '@/lib/hooks/use-google-signin'
import { useLanguage } from '@/lib/hooks/use-language'
import { accountApi } from '@/lib/api/account'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

type Screen = 'welcome' | 'login' | 'register' | 'verify' | 'verified' | 'forgot_password' | 'reset_password' | 'challenge_2fa'

const LANGUAGES = SUPPORTED_LANGUAGES.map((l) => ({ code: l.code, label: l.label }))
const RESEND_SECONDS = 60
const TELEGRAM_BOT_USERNAME = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME

function AuthPageContent({ googleClientId, redirect }: { googleClientId?: string; redirect?: string }) {
  const router = useRouter()
  const rawRedirect = redirect || '/'
  const redirectTo = sanitizeRedirect(rawRedirect)
  const { language } = useLanguageStore()
  const {
    isAuthenticated,
    isInitialized,
    loginLoading,
    registerLoading,
    verifyLoading,
    loginError,
    registerErrors,
    verifyError,
    generalError,
    twoFaLoading,
    twoFaError,
    login,
    register,
    verifyEmail,
    resendVerification,
    googleLogin,
    telegramLogin,
    challenge2fa,
    googleLoading,
  } = useAuth()

  const { signIn: googleSignIn } = useGoogleSignIn({
    clientId: googleClientId,
    redirectTo,
    onError: (msg) => {
      console.error('[GoogleSignIn]', msg)
      toast.error(msg)
    },
  })
  const { t, changeLanguage } = useLanguage()
  const { getErrorDisplay } = useApiError()

  const [screen, setScreen] = useState<Screen>('welcome')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [registerValues, setRegisterValues] = useState<RegisterValues>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    tenantName: '',
  })
  const [code, setCode] = useState('')
  const [resendIn, setResendIn] = useState(RESEND_SECONDS)
  const [resetToken, setResetToken] = useState('')
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('reset_token')
    if (token) {
      setResetToken(token)
      setScreen('reset_password')
      return
    }
    const hash = window.location.hash
    if (hash.includes('id_token=')) {
      const idToken = new URLSearchParams(hash.slice(1)).get('id_token')
      if (idToken) {
        window.location.hash = ''
        // T4.2: verify the credential (nonce/exp/iss/aud, fail-closed) before
        // it is forwarded to the API. A missing stored nonce means this
        // client did not start the flow.
        const verification = verifyGoogleIdToken(idToken, { clientId: googleClientId })
        if (!verification.valid) {
          console.error('[GoogleSignIn] credential rejected:', verification.reason)
          toast.error(t('auth.google_verification_failed'))
          return
        }
        googleLogin(idToken)
      }
    }
  }, [googleLogin, googleClientId, t])

  useEffect(() => {
    if (isAuthenticated && isInitialized) {
      router.replace(redirectTo)
    }
  }, [isAuthenticated, isInitialized, router, redirectTo])

  useEffect(() => {
    if (screen !== 'verify') return
    const id = setInterval(() => setResendIn((s) => {
      if (s <= 0) return s
      return s - 1
    }), 1000)
    return () => clearInterval(id)
  }, [screen])

  const [validationErrors, setValidationErrors] = useState<Partial<Record<string, string>>>()

  const handleLogin = async () => {
    // H-011: Client-side validation before submit
    const errs: Partial<Record<string, string>> = {}
    if (!email.trim()) errs.email = t('auth.error_email_required') || 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = t('auth.error_email_invalid') || 'Invalid email'
    if (!password) errs.password = t('auth.error_password_required') || 'Password is required'
    // T4.2: no client-side min-length hard block on LOGIN — the server is the
    // authority on password rules and its message surfaces via loginError.
    if (Object.keys(errs).length > 0) {
      setValidationErrors(errs)
      return
    }
    setValidationErrors(undefined)
    const result = await login(email, password, redirectTo)
    if (result?.type === '2fa_challenge') {
      setScreen('challenge_2fa')
    } else if (result?.type === 'verification_required') {
      setResendIn(RESEND_SECONDS)
      setScreen('verify')
    }
  }

  const handleRegister = async () => {
    // H-011: Client-side validation before submit
    const errs: Partial<Record<string, string>> = {}
    if (!registerValues.name.trim()) errs.name = t('auth.error_name_required') || 'Name is required'
    if (!registerValues.tenantName.trim()) errs.tenantName = t('auth.error_tenant_required') || 'Tenant name is required'
    if (!registerValues.email.trim()) errs.email = t('auth.error_email_required') || 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerValues.email)) errs.email = t('auth.error_email_invalid') || 'Invalid email'
    // T4.2: no client-side min-length hard block — the server is the
    // authority on password rules and its message surfaces via registerErrors.
    if (!registerValues.password) errs.password = t('auth.error_password_required') || 'Password is required'
    if (registerValues.password !== registerValues.confirmPassword) errs.confirmPassword = t('auth.error_password_mismatch') || 'Passwords do not match'
    if (Object.keys(errs).length > 0) {
      setValidationErrors(errs)
      return
    }
    setValidationErrors(undefined)
    const result = await register(
      registerValues.name,
      registerValues.email,
      registerValues.password,
      registerValues.tenantName,
      language,
    )
    if (result.success) {
      if (result.emailVerified) {
        // Dev mode (SMTP unset): the backend auto-verified the account, so
        // there is no emailed code to enter — jump straight to the success
        // screen and prompt the user to log in.
        setScreen('verified')
      } else {
        setResendIn(RESEND_SECONDS)
        setScreen('verify')
      }
    }
  }

  const handleVerify = async () => {
    const targetEmail = registerValues.email || email
    const success = await verifyEmail(targetEmail, code)
    if (success) {
      // D5: no blind 2-second auto-redirect. Land on the explicit verified
      // screen; the user chooses when to continue, and the verification
      // `redirectTo` intent survives the subsequent login.
      setCode('')
      setScreen('verified')
    }
  }

  const goToLoginAfterVerify = () => {
    const targetEmail = registerValues.email || email
    setScreen('login')
    setEmail(targetEmail)
    setCode('')
  }

  const handleForgotPassword = async (email: string): Promise<{ success: boolean; error?: string }> => {
    // T4.2: surface the real API error instead of swallowing it — the screen
    // renders `error` inline.
    try {
      await accountApi.forgotPassword({ email })
      return { success: true }
    } catch (error) {
      return { success: false, error: getErrorDisplay(error).message }
    }
  }

  const handleResetPassword = async (token: string, newPassword: string): Promise<{ success: boolean; error?: string }> => {
    try {
      await accountApi.resetPassword({ token, new_password: newPassword })
      return { success: true }
    } catch (error) {
      return { success: false, error: getErrorDisplay(error).message }
    }
  }

  const handleChallenge2fa = async (code: string): Promise<boolean> => {
    return challenge2fa(code, redirectTo)
  }

  const handleResend = async () => {
    const targetEmail = registerValues.email || email
    await resendVerification(targetEmail)
    setResendIn(RESEND_SECONDS)
  }

  if (!isInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <AnimatePresence mode="wait">
      {generalError && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-0 left-0 right-0 z-50 border-b border-destructive/30 bg-destructive/5 px-4 py-2.5 text-center text-sm font-medium text-destructive"
        >
          {generalError}
        </div>
      )}

      {screen === 'welcome' && (
        <WelcomeScreen
          key="welcome"
          languages={LANGUAGES}
          language={language}
          onLanguageChange={(code) => changeLanguage(code as never)}
          onContinueWithGoogle={googleSignIn}
          onContinueWithEmail={() => setScreen('login')}
          telegram={TELEGRAM_BOT_USERNAME ? {
            botUsername: TELEGRAM_BOT_USERNAME,
            onAuth: (payload) => { telegramLogin(payload, redirectTo) },
          } : undefined}
          googleLoading={googleLoading}
          googleAvailable={Boolean(googleClientId)}
        />
      )}

      {screen === 'login' && (
        <LoginScreen
          key="login"
          email={email}
          password={password}
          onEmailChange={(v) => { setEmail(v); setValidationErrors(undefined) }}
          onPasswordChange={(v) => { setPassword(v); setValidationErrors(undefined) }}
          onSubmit={handleLogin}
          onForgotPassword={() => setScreen('forgot_password')}
          onGoToRegister={() => setScreen('register')}
          loading={loginLoading}
          emailError={validationErrors?.email || loginError}
          passwordError={validationErrors?.password}
        />
      )}

      {screen === 'register' && (
        <RegisterScreen
          key="register"
          values={registerValues}
          onChange={(field, value) => {
            setRegisterValues((r) => ({ ...r, [field]: value }))
            setValidationErrors(undefined)
          }}
          onSubmit={handleRegister}
          onGoToLogin={() => setScreen('login')}
          loading={registerLoading}
          errors={validationErrors || registerErrors}
        />
      )}

      {screen === 'forgot_password' && (
        <ForgotPasswordScreen
          key="forgot_password"
          onSubmit={handleForgotPassword}
          onBack={() => setScreen('login')}
        />
      )}

      {screen === 'reset_password' && (
        <ResetPasswordScreen
          key="reset_password"
          token={resetToken}
          onSubmit={handleResetPassword}
          onBackToLogin={() => setScreen('login')}
        />
      )}

      {screen === 'challenge_2fa' && (
        <Challenge2faScreen
          key="challenge_2fa"
          userEmail={email}
          onVerify={handleChallenge2fa}
          onBack={() => setScreen('login')}
          loading={twoFaLoading}
          error={twoFaError}
        />
      )}

      {screen === 'verify' && (
        <VerifyEmailScreen
          key="verify"
          email={registerValues.email || email}
          code={code}
          onCodeChange={setCode}
          onSubmit={handleVerify}
          onResend={handleResend}
          resendIn={resendIn}
          loading={verifyLoading}
          error={verifyError}
        />
      )}

      {screen === 'verified' && (
        <VerifiedScreen
          key="verified"
          onContinueToLogin={goToLoginAfterVerify}
          onGoHome={() => router.replace(redirectTo)}
        />
      )}
    </AnimatePresence>
  )
}

export default function AuthPage({
  googleClientId,
  searchParams,
}: {
  googleClientId?: string
  searchParams?: { redirect?: string }
}) {
  // redirect is read server-side (force-dynamic) and passed in, so this page
  // needs no useSearchParams/Suspense — that combination suspends on the
  // server (fallback markup) while the client hydrates the real content,
  // which is a prod-only React #418 hydration mismatch.
  return <AuthPageContent googleClientId={googleClientId} redirect={searchParams?.redirect} />
}
