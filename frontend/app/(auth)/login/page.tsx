'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EyeIcon, EyeSlashIcon, LockClosedIcon, UserIcon } from '@heroicons/react/24/outline';
import AlertDialog, { AlertDialogType } from '@/components/ui/AlertDialog';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import { consumeAuthFlashMessage } from '@/lib/authFlash';
import { resolvePostLoginRedirect } from '@/lib/authRedirect';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/services/api';
import { alertMessages } from '@/lib/alertMessages';

// Estilos (sem alterações)
const ResponsiveStyles = () => (
  <style>{`
    .main-container { display: flex; min-height: 100vh; width: 100%; margin: 0; background-color: #f3f4f6; color: #111827; font-family: Arial, Helvetica, sans-serif; flex-direction: column; }
    .logo-side { background-color: #003f77; display: flex; align-items: center; justify-content: center; min-height: 200px; padding: 20px; }
    .form-side { background: #f3f4f6; display: flex; align-items: center; justify-content: center; flex: 1; padding: 24px; }
    .logo-image { width: 100%; max-width: 240px; height: auto; }
    .login-box { width: 100%; max-width: 460px; padding: 36px; border-radius: 12px; background: #ffffff; box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12); }
    @media (min-width: 768px) {
      .main-container { flex-direction: row; }
      .logo-side { flex: 0.4; min-height: 100vh; }
      .form-side { flex: 0.6; }
      .logo-image { max-width: 300px; }
    }
    .title { margin: 0; font-size: 24px; line-height: 1.15; font-weight: 800; color: #162033; letter-spacing: -0.02em; text-align: center; }
    .subtitle { margin: 10px 0 0; font-size: 15px; line-height: 1.5; color: #6b7280; text-align: center; }
    .form { display: flex; flex-direction: column; }
    .hero-copy { margin-bottom: 28px; }
    .input-group { display: flex; flex-direction: column; gap: 18px; margin-bottom: 14px; }
    .field-row { display: flex; flex-direction: column; gap: 8px; }
    .label { font-size: 14px; font-weight: 700; color: #172033; }
    .input-shell { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 0 16px; border-radius: 12px; border: 1px solid #d8deea; background-color: #ffffff; box-shadow: 0 3px 10px rgba(15, 23, 42, 0.08); }
    .input-icon { width: 20px; height: 20px; color: #9aa3b2; flex-shrink: 0; }
    .input { width: 100%; border: none; outline: none; font-size: 15px; font-family: inherit; color: #111827; background-color: transparent; }
    .input::placeholder { color: #9ca3af; }
    .password-button { display: inline-flex; align-items: center; justify-content: center; padding: 0; border: none; background: transparent; color: #9aa3b2; cursor: pointer; }
    .password-button:hover { color: #64748b; }
    .meta-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin: 2px 0 18px; }
    .remember { display: inline-flex; align-items: center; gap: 10px; font-size: 14px; color: #6b7280; cursor: pointer; }
    .checkbox { width: 18px; height: 18px; margin: 0; accent-color: #3f6df6; }
    .meta-link, .support-link { color: #3f6df6; text-decoration: none; font-size: 14px; font-weight: 700; }
    .meta-link:hover, .support-link:hover { text-decoration: underline; }
    .button { min-height: 52px; border-radius: 12px; border: none; background: linear-gradient(135deg, #4b73ff 0%, #3f6df6 100%); color: white; font-size: 16px; font-weight: 800; font-family: inherit; cursor: pointer; box-shadow: 0 10px 22px rgba(63, 109, 246, 0.2); }
    .button:disabled { cursor: not-allowed; opacity: 0.85; }
    .error-text { margin: 0 0 16px; color: #d14343; font-size: 13px; font-weight: 600; }
    .support-text { margin: 18px 0 0; text-align: center; color: #6b7280; font-size: 14px; }
    .version-text { font-size: 12px; color: #E59400; text-align: right; margin-top: 12px; }
    @media (max-width: 1023px) {
      .login-box { max-width: 440px; }
    }
    @media (max-width: 767px) {
      .form-side { padding: 20px; }
      .login-box { padding: 28px 22px; border-radius: 10px; }
      .hero-copy { margin-bottom: 24px; }
      .title { font-size: 22px; }
      .subtitle { font-size: 14px; }
      .input-group { gap: 16px; }
      .input-shell { min-height: 50px; padding: 0 14px; border-radius: 12px; }
      .meta-row { flex-direction: column; align-items: flex-start; }
      .button { min-height: 50px; font-size: 15px; }
    }
  `}</style>
);

interface AlertConfig {
  isOpen: boolean;
  type: AlertDialogType;
  title?: string;
  message: string;
  onClose: () => void;
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alert, setAlert] = useState<AlertConfig>({ isOpen: false, type: 'info', message: '', onClose: () => {} });

  const closeAlert = () => setAlert((prev) => ({ ...prev, isOpen: false }));

  useEffect(() => {
    const flash = consumeAuthFlashMessage();
    if (flash) {
      setError(flash);
      setAlert({
        isOpen: true,
        type: 'error',
        title: 'Não foi possível continuar',
        message: flash,
        onClose: closeAlert,
      });
    }

    const warmUp = async () => {
      try {
        await api.get('/health');
      } catch {
        // Warm-up best effort: ignore failures to avoid blocking login.
      }
    };

    warmUp();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const responseData = await login({
        email,
        password,
        company_id: 1,
      });

      if (!responseData?.token || !responseData?.user) {
        setAlert({
          isOpen: true,
          type: 'error',
          title: alertMessages.login.invalidCredentials.title,
          message: 'Resposta de autenticação inválida. Tente novamente.',
          onClose: closeAlert
        });
        setIsLoading(false);
        return;
      }

      if (responseData.needsPasswordChange) {
        router.replace('/change-password');
        return;
      }

      const redirectParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('from')
          : null;

      router.replace(resolvePostLoginRedirect(redirectParam));

    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.response?.data?.errors?.email?.[0] ||
        err?.message ||
        alertMessages.login.invalidCredentials.message;
      setError(errorMessage);
      setAlert({ 
        isOpen: true, 
        type: 'error', 
        title: alertMessages.login.invalidCredentials.title, 
        message: errorMessage, 
        onClose: closeAlert 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <ResponsiveStyles />
      {isLoading && (
        <LoadingOverlay
          message="Entrando no sistema..."
          detail="Suas credenciais foram enviadas. Aguarde a abertura do painel."
        />
      )}
      {alert.isOpen && (
        <AlertDialog
          type={alert.type}
          title={alert.title}
          message={alert.message}
          onClose={alert.onClose}
        />
      )}
      <div className="main-container">
        <div className="logo-side">
          <img src="/images/logo_gppros_branco.svg" alt="GPROS Logo" className="logo-image" />
        </div>
        <div className="form-side">
          <div className="login-box">
            <div className="hero-copy">
              <h1 className="title">Acesse sua conta</h1>
              <p className="subtitle">Insira suas credenciais para continuar</p>
            </div>
            <form className="form" noValidate onSubmit={handleSubmit}>
              <div className="input-group">
                <div className="field-row">
                  <label htmlFor="email" className="label">Login</label>
                  <div className="input-shell">
                    <UserIcon className="input-icon" />
                    <input
                      type="text"
                      id="email"
                      name="email"
                      required
                      autoComplete="username"
                      inputMode="email"
                      className="input"
                      placeholder="seu.login ou email@empresa.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div className="field-row">
                  <label htmlFor="password" className="label">Senha</label>
                  <div className="input-shell">
                    <LockClosedIcon className="input-icon" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      name="password"
                      required
                      className="input"
                      placeholder="Digite sua senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPassword ? <EyeSlashIcon className="input-icon" /> : <EyeIcon className="input-icon" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="meta-row">
                <label className="remember" htmlFor="rememberMe">
                  <input
                    id="rememberMe"
                    type="checkbox"
                    className="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Lembrar de mim</span>
                </label>
                <Link href="/esqueci-senha" className="meta-link">
                  Esqueci minha senha
                </Link>
              </div>
              {error && <p className="error-text">{error}</p>}
              <button
                type="submit"
                className="button"
                disabled={isLoading}
              >
                {isLoading ? 'Entrando...' : 'Entrar'}
              </button>
              <p className="support-text">
                Precisa de ajuda?{' '}
                <Link href="/esqueci-senha" className="support-link">
                  Fale com o suporte
                </Link>
              </p>
              <p className="version-text">v1.0.0</p>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
