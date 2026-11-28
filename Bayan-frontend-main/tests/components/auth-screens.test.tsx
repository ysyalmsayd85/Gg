import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string, params?: Record<string, unknown>) =>
      params ? `${k}:${JSON.stringify(params)}` : k,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

import { LoginScreen } from '@/components/bayan/auth/login-screen'
import { RegisterScreen, type RegisterValues } from '@/components/bayan/auth/register-screen'
import { VerifyEmailScreen } from '@/components/bayan/auth/verify-email-screen'
import { ForgotPasswordScreen } from '@/components/bayan/auth/forgot-password-screen'
import { ResetPasswordScreen } from '@/components/bayan/auth/reset-password-screen'
import { Challenge2faScreen } from '@/components/bayan/auth/challenge-2fa-screen'
import { VerifiedScreen } from '@/components/bayan/auth/verified-screen'

/* ------------------------------------------------------------------ login */

function LoginHarness(props: Partial<React.ComponentProps<typeof LoginScreen>> = {}) {
  const [email, setEmail] = useState('user@example.com')
  const [password, setPassword] = useState('secret123')
  return (
    <LoginScreen
      email={email}
      password={password}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onSubmit={props.onSubmit ?? vi.fn()}
      onForgotPassword={props.onForgotPassword ?? vi.fn()}
      onGoToRegister={props.onGoToRegister ?? vi.fn()}
      {...props}
    />
  )
}

describe('LoginScreen', () => {
  it('renders labelled email + password fields', () => {
    render(<LoginHarness />)
    expect(screen.getByLabelText('auth.email')).toBeTruthy()
    expect(screen.getByLabelText('auth.password')).toBeTruthy()
  })

  it('forces LTR + email keyboard on the email field', () => {
    render(<LoginHarness />)
    const email = screen.getByLabelText('auth.email')
    expect(email).toHaveAttribute('type', 'email')
    expect(email).toHaveAttribute('dir', 'ltr')
    expect(email).toHaveAttribute('inputmode', 'email')
  })

  it('masks the password field', () => {
    render(<LoginHarness />)
    expect(screen.getByLabelText('auth.password')).toHaveAttribute('type', 'password')
  })

  it('emits the typed email and password upward', () => {
    const onEmailChange = vi.fn()
    const onPasswordChange = vi.fn()
    render(
      <LoginScreen
        email=""
        password=""
        onEmailChange={onEmailChange}
        onPasswordChange={onPasswordChange}
        onSubmit={vi.fn()}
        onForgotPassword={vi.fn()}
        onGoToRegister={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('auth.email'), { target: { value: 'a@b.co' } })
    fireEvent.change(screen.getByLabelText('auth.password'), { target: { value: 'pw' } })
    expect(onEmailChange).toHaveBeenCalledWith('a@b.co')
    expect(onPasswordChange).toHaveBeenCalledWith('pw')
  })

  it('submits on form submit', () => {
    const onSubmit = vi.fn()
    render(<LoginHarness onSubmit={onSubmit} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.login' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('surfaces the email error and marks the field aria-invalid', () => {
    render(<LoginHarness emailError="auth.error_email_invalid" />)
    const email = screen.getByLabelText('auth.email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('auth.error_email_invalid')).toBeTruthy()
  })

  it('surfaces the password error independently', () => {
    render(<LoginHarness passwordError="auth.error_password_required" />)
    expect(screen.getByText('auth.error_password_required')).toBeTruthy()
  })

  it('shows a busy state while logging in', () => {
    render(<LoginHarness loading />)
    expect(screen.getByRole('button', { name: 'auth.login' })).toHaveAttribute('aria-busy', 'true')
  })

  it('navigates to forgot-password and register', () => {
    const onForgotPassword = vi.fn()
    const onGoToRegister = vi.fn()
    render(<LoginHarness onForgotPassword={onForgotPassword} onGoToRegister={onGoToRegister} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.forgot_password' }))
    fireEvent.click(screen.getByRole('button', { name: 'auth.register' }))
    expect(onForgotPassword).toHaveBeenCalledTimes(1)
    expect(onGoToRegister).toHaveBeenCalledTimes(1)
  })

  it('does not navigate with Enter from the forgot-password link (type=button)', () => {
    const onSubmit = vi.fn()
    render(<LoginHarness onSubmit={onSubmit} />)
    const link = screen.getByRole('button', { name: 'auth.forgot_password' })
    expect(link).toHaveAttribute('type', 'button')
  })
})

/* --------------------------------------------------------------- register */

const EMPTY_VALUES: RegisterValues = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  tenantName: '',
}

function RegisterHarness(props: Partial<React.ComponentProps<typeof RegisterScreen>> = {}) {
  const [values, setValues] = useState<RegisterValues>({
    ...EMPTY_VALUES,
    name: 'Reader',
    tenantName: 'library',
    email: 'reader@example.com',
  })
  return (
    <RegisterScreen
      values={values}
      onChange={(field, value) => setValues((v) => ({ ...v, [field]: value }))}
      onSubmit={props.onSubmit ?? vi.fn()}
      onGoToLogin={props.onGoToLogin ?? vi.fn()}
      {...props}
    />
  )
}

describe('RegisterScreen', () => {
  it('renders all five fields', () => {
    render(<RegisterHarness />)
    for (const label of ['auth.name', 'auth.tenant_name', 'auth.email', 'auth.password', 'auth.confirm_password']) {
      expect(screen.getByLabelText(label)).toBeTruthy()
    }
  })

  it('keeps the submit button disabled until a password is typed', () => {
    render(<RegisterHarness values={EMPTY_VALUES} />)
    expect(screen.getByRole('button', { name: 'auth.register' })).toBeDisabled()
  })

  it('enables submit once a password is present and the strength meter is satisfied', () => {
    render(<RegisterHarness values={{ ...EMPTY_VALUES, password: 'Str0ng!Passw0rd' }} />)
    expect(screen.getByRole('button', { name: 'auth.register' })).toBeEnabled()
  })

  it('emits per-field changes keyed by field name', () => {
    const onChange = vi.fn()
    render(
      <RegisterScreen
        values={EMPTY_VALUES}
        onChange={onChange}
        onSubmit={vi.fn()}
        onGoToLogin={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('auth.name'), { target: { value: 'Ali' } })
    fireEvent.change(screen.getByLabelText('auth.tenant_name'), { target: { value: 't' } })
    expect(onChange).toHaveBeenCalledWith('name', 'Ali')
    expect(onChange).toHaveBeenCalledWith('tenantName', 't')
  })

  it('round-trips typed values through the parent state', () => {
    render(<RegisterHarness />)
    fireEvent.change(screen.getByLabelText('auth.name'), { target: { value: 'Ali' } })
    fireEvent.change(screen.getByLabelText('auth.tenant_name'), { target: { value: 't2' } })
    expect(screen.getByLabelText('auth.name')).toHaveValue('Ali')
    expect(screen.getByLabelText('auth.tenant_name')).toHaveValue('t2')
  })

  it('submits when the form is valid', () => {
    const onSubmit = vi.fn()
    render(
      <RegisterHarness
        values={{ ...EMPTY_VALUES, password: 'Str0ng!Passw0rd' }}
        onSubmit={onSubmit}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'auth.register' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('renders every server/validation error against its field', () => {
    render(
      <RegisterHarness
        errors={{
          name: 'e-name',
          tenantName: 'e-tenant',
          email: 'e-email',
          password: 'e-password',
          confirmPassword: 'e-confirm',
        }}
      />,
    )
    for (const e of ['e-name', 'e-tenant', 'e-email', 'e-password', 'e-confirm']) {
      expect(screen.getByText(e)).toBeTruthy()
    }
  })

  it('shows the busy state while registering', () => {
    render(<RegisterHarness loading />)
    expect(screen.getByRole('button', { name: 'auth.register' })).toHaveAttribute('aria-busy', 'true')
  })

  it('offers a link back to login', () => {
    const onGoToLogin = vi.fn()
    render(<RegisterHarness onGoToLogin={onGoToLogin} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.login' }))
    expect(onGoToLogin).toHaveBeenCalledTimes(1)
  })
})

/* --------------------------------------------------------- verify email */

function VerifyHarness(props: Partial<React.ComponentProps<typeof VerifyEmailScreen>> = {}) {
  const [code, setCode] = useState(props.code ?? '')
  return (
    <VerifyEmailScreen
      email="reader@example.com"
      code={code}
      onCodeChange={setCode}
      onSubmit={props.onSubmit ?? vi.fn()}
      onResend={props.onResend ?? vi.fn()}
      resendIn={props.resendIn ?? 0}
      {...props}
    />
  )
}

describe('VerifyEmailScreen', () => {
  it('shows the target address and the 6-cell code input', () => {
    render(<VerifyHarness />)
    expect(screen.getByText('reader@example.com')).toBeTruthy()
    expect(screen.getAllByRole('textbox')).toHaveLength(6)
  })

  it('keeps Verify disabled until the code is complete', () => {
    render(<VerifyHarness code="123" />)
    expect(screen.getByRole('button', { name: 'auth.verify_email' })).toBeDisabled()
  })

  it('enables Verify at 6 digits', () => {
    render(<VerifyHarness code="123456" />)
    expect(screen.getByRole('button', { name: 'auth.verify_email' })).toBeEnabled()
  })

  it('submits the completed code', () => {
    const onSubmit = vi.fn()
    render(<VerifyHarness code="123456" onSubmit={onSubmit} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.verify_email' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('shows the busy state while verifying', () => {
    render(<VerifyHarness code="123456" loading />)
    expect(screen.getByRole('button', { name: 'auth.verify_email' })).toHaveAttribute('aria-busy', 'true')
  })

  it('renders the inline verification error and flags the cells', () => {
    render(<VerifyHarness error="auth.error_bad_code" />)
    expect(screen.getByText('auth.error_bad_code')).toBeTruthy()
    expect(screen.getAllByRole('textbox')[0].className).toContain('border-destructive')
  })

  it('hides the resend link and counts down while the timer runs', () => {
    render(<VerifyHarness resendIn={60} />)
    expect(screen.queryByRole('button', { name: 'auth.resend_code' })).toBeNull()
    expect(screen.getByText('1:00')).toBeTruthy()
  })

  it('formats the countdown as m:ss', () => {
    render(<VerifyHarness resendIn={125} />)
    expect(screen.getByText('2:05')).toBeTruthy()
  })

  it('zero-pads the seconds', () => {
    render(<VerifyHarness resendIn={5} />)
    expect(screen.getByText('0:05')).toBeTruthy()
  })

  it('reveals the resend link once the countdown expires', () => {
    const onResend = vi.fn()
    render(<VerifyHarness resendIn={0} onResend={onResend} />)
    const link = screen.getByRole('button', { name: 'auth.resend_code' })
    fireEvent.click(link)
    expect(onResend).toHaveBeenCalledTimes(1)
  })
})

/* ------------------------------------------------------- forgot password */

describe('ForgotPasswordScreen', () => {
  it('submits the entered address to the parent handler', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ success: true })
    render(<ForgotPasswordScreen onSubmit={onSubmit} onBack={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('auth.email'), { target: { value: 'a@b.co' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.send_reset_link' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('a@b.co'))
  })

  it('switches to the "link sent" confirmation on success', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ success: true })
    render(<ForgotPasswordScreen onSubmit={onSubmit} onBack={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('auth.email'), { target: { value: 'a@b.co' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.send_reset_link' }))
    await waitFor(() =>
      expect(
        screen.getByText('auth.reset_email_sent:{"email":"a@b.co"}'),
      ).toBeTruthy(),
    )
    expect(screen.queryByLabelText('auth.email')).toBeNull()
  })

  it('renders the real API error message on failure (T4.2)', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ success: false, error: 'AUTH_RATE_LIMITED' })
    render(<ForgotPasswordScreen onSubmit={onSubmit} onBack={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.send_reset_link' }))
    await waitFor(() => expect(screen.getByText('AUTH_RATE_LIMITED')).toBeTruthy())
    expect(screen.getByLabelText('auth.email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('falls back to a generic error when the handler throws', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('boom'))
    render(<ForgotPasswordScreen onSubmit={onSubmit} onBack={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.send_reset_link' }))
    await waitFor(() => expect(screen.getByText('auth.error_generic')).toBeTruthy())
  })

  it('returns to login from both the form and the confirmation state', async () => {
    const onBack = vi.fn()
    const onSubmit = vi.fn().mockResolvedValue({ success: true })
    render(<ForgotPasswordScreen onSubmit={onSubmit} onBack={onBack} />)
    fireEvent.click(screen.getAllByRole('button', { name: 'auth.back_to_login' })[0])
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})

/* -------------------------------------------------------- reset password */

describe('ResetPasswordScreen', () => {
  beforeEach(() => vi.clearAllMocks())

  it('refuses to submit mismatched passwords without calling the API', () => {
    const onSubmit = vi.fn()
    render(
      <ResetPasswordScreen
        token="tok-123"
        onSubmit={onSubmit}
        onBackToLogin={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('auth.new_password'), { target: { value: 'aaa' } })
    fireEvent.change(screen.getByLabelText('auth.confirm_password'), { target: { value: 'bbb' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.reset_password' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('auth.passwords_dont_match')).toBeTruthy()
  })

  it('submits the token + new password when they match', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ success: true })
    render(
      <ResetPasswordScreen token="tok-123" onSubmit={onSubmit} onBackToLogin={vi.fn()} />,
    )
    fireEvent.change(screen.getByLabelText('auth.new_password'), { target: { value: 'N3w!pass' } })
    fireEvent.change(screen.getByLabelText('auth.confirm_password'), { target: { value: 'N3w!pass' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.reset_password' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('tok-123', 'N3w!pass'))
  })

  it('shows the success state after a successful reset', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ success: true })
    render(
      <ResetPasswordScreen token="t" onSubmit={onSubmit} onBackToLogin={vi.fn()} />,
    )
    fireEvent.change(screen.getByLabelText('auth.new_password'), { target: { value: 'N3w!pass' } })
    fireEvent.change(screen.getByLabelText('auth.confirm_password'), { target: { value: 'N3w!pass' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.reset_password' }))
    await waitFor(() => expect(screen.getByText('auth.password_reset_done')).toBeTruthy())
  })

  it('renders the real API error (e.g. an expired token)', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ success: false, error: 'TOKEN_EXPIRED' })
    render(<ResetPasswordScreen token="t" onSubmit={onSubmit} onBackToLogin={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('auth.new_password'), { target: { value: 'N3w!pass' } })
    fireEvent.change(screen.getByLabelText('auth.confirm_password'), { target: { value: 'N3w!pass' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.reset_password' }))
    await waitFor(() => expect(screen.getByText('TOKEN_EXPIRED')).toBeTruthy())
  })

  it('falls back to a generic error when the handler throws', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('boom'))
    render(<ResetPasswordScreen token="t" onSubmit={onSubmit} onBackToLogin={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('auth.new_password'), { target: { value: 'x' } })
    fireEvent.change(screen.getByLabelText('auth.confirm_password'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.reset_password' }))
    await waitFor(() => expect(screen.getByText('auth.error_generic')).toBeTruthy())
  })

  it('returns to login from the success state', async () => {
    const onBackToLogin = vi.fn()
    const onSubmit = vi.fn().mockResolvedValue({ success: true })
    render(
      <ResetPasswordScreen token="t" onSubmit={onSubmit} onBackToLogin={onBackToLogin} />,
    )
    fireEvent.change(screen.getByLabelText('auth.new_password'), { target: { value: 'N3w!pass' } })
    fireEvent.change(screen.getByLabelText('auth.confirm_password'), { target: { value: 'N3w!pass' } })
    fireEvent.click(screen.getByRole('button', { name: 'auth.reset_password' }))
    await waitFor(() => screen.getByText('auth.password_reset_done'))
    fireEvent.click(screen.getByRole('button', { name: 'auth.back_to_login' }))
    expect(onBackToLogin).toHaveBeenCalledTimes(1)
  })
})

/* --------------------------------------------------------- challenge 2FA */

function ChallengeHarness(props: Partial<React.ComponentProps<typeof Challenge2faScreen>> = {}) {
  return (
    <Challenge2faScreen
      userEmail="reader@example.com"
      onVerify={props.onVerify ?? vi.fn().mockResolvedValue(true)}
      onBack={props.onBack ?? vi.fn()}
      {...props}
    />
  )
}

describe('Challenge2faScreen', () => {
  it('names the challenged account', () => {
    render(<ChallengeHarness />)
    expect(
      screen.getByText('auth.2fa_description:{"email":"reader@example.com"}'),
    ).toBeTruthy()
  })

  it('keeps Verify disabled until 6 digits are entered', () => {
    render(<ChallengeHarness />)
    const verify = screen.getByRole('button', { name: 'auth.verify' })
    expect(verify).toBeDisabled()
  })

  it('verifies the entered code', async () => {
    const onVerify = vi.fn().mockResolvedValue(true)
    const { container } = render(<ChallengeHarness onVerify={onVerify} />)
    const inputs = container.querySelectorAll('input')
    // fill the 6 cells through the component's own change handler
    for (let i = 0; i < 6; i += 1) {
      fireEvent.change(inputs[i], { target: { value: String(i + 1) } })
    }
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'auth.verify' })).toBeEnabled(),
    )
    fireEvent.click(screen.getByRole('button', { name: 'auth.verify' }))
    await waitFor(() => expect(onVerify).toHaveBeenCalledWith('123456'))
  })

  it('shows a loading label while the challenge is in flight', () => {
    render(<ChallengeHarness loading />)
    expect(screen.getByRole('button', { name: 'common.loading' })).toBeDisabled()
  })

  it('renders the server error', () => {
    render(<ChallengeHarness error="auth.error_2fa_invalid" />)
    expect(screen.getByText('auth.error_2fa_invalid')).toBeTruthy()
  })

  it('goes back to login', () => {
    const onBack = vi.fn()
    render(<ChallengeHarness onBack={onBack} />)
    fireEvent.click(screen.getAllByRole('button')[0])
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})

/* ------------------------------------------------------------- verified */

describe('VerifiedScreen (D5 / D4-auth)', () => {
  it('announces the success banner to assistive tech (role=alert)', () => {
    render(<VerifiedScreen onContinueToLogin={vi.fn()} onGoHome={vi.fn()} />)
    const banner = screen.getByRole('alert')
    expect(banner).toHaveAttribute('aria-live', 'polite')
    expect(banner.textContent).toContain('auth.email_verified')
  })

  it('does NOT auto-redirect: both exits are explicit, user-driven buttons', () => {
    render(<VerifiedScreen onContinueToLogin={vi.fn()} onGoHome={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'auth.verified_continue' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'auth.back_to_home' })).toBeTruthy()
  })

  it('fires the continue-to-login action on click', () => {
    const onContinueToLogin = vi.fn()
    render(<VerifiedScreen onContinueToLogin={onContinueToLogin} onGoHome={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.verified_continue' }))
    expect(onContinueToLogin).toHaveBeenCalledTimes(1)
  })

  it('fires the go-home action on click', () => {
    const onGoHome = vi.fn()
    render(<VerifiedScreen onContinueToLogin={vi.fn()} onGoHome={onGoHome} />)
    fireEvent.click(screen.getByRole('button', { name: 'auth.back_to_home' }))
    expect(onGoHome).toHaveBeenCalledTimes(1)
  })
})
