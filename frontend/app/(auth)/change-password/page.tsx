'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EyeIcon, EyeSlashIcon, KeyIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import authService from '@/services/authService';
import AlertDialog, { AlertDialogType } from '@/components/ui/AlertDialog';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import { alertMessages } from '@/lib/alertMessages';
import { DEFAULT_AUTHENTICATED_ROUTE } from '@/lib/authRedirect';

const ChangePasswordStyles = () => (
  <style>{`
    .main-container { display: flex; min-height: 100vh; width: 100%; margin: 0; background-color: #f3f4f6; color: #111827; font-family: Arial, Helvetica, sans-serif; flex-direction: column; }
    .logo-side { background-color: #003f77; display: flex; align-items: center; justify-content: center; min-height: 200px; padding: 20px; }
    .form-side { background: #f3f4f6; display: flex; align-items: center; justify-content: center; flex: 1; padding: 24px; }
    .logo-image { width: 100%; max-width: 240px; height: auto; }
    .change-password-box { width: 100%; max-width: 480px; padding: 36px; border-radius: 12px; background: #ffffff; box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12); }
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
    .input-group { display: flex; flex-direction: column; gap: 18px; }
    .field-row { display: flex; flex-direction: column; gap: 8px; }
    .label { font-size: 14px; font-weight: 700; color: #172033; }
    .input-shell { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 0 16px; border-radius: 12px; border: 1px solid #d8deea; background-color: #ffffff; box-shadow: 0 3px 10px rgba(15, 23, 42, 0.08); }
    .input-icon { width: 20px; height: 20px; color: #9aa3b2; flex-shrink: 0; }
    .input { width: 100%; border: none; outline: none; font-size: 15px; font-family: inherit; color: #111827; background-color: transparent; }
    .input::placeholder { color: #9ca3af; }
    .password-button { display: inline-flex; align-items: center; justify-content: center; padding: 0; border: none; background: transparent; color: #9aa3b2; cursor: pointer; }
    .password-button:hover { color: #64748b; }
    .button { min-height: 52px; border-radius: 12px; border: none; background: linear-gradient(135deg, #4b73ff 0%, #3f6df6 100%); color: white; font-size: 16px; font-weight: 800; font-family: inherit; cursor: pointer; box-shadow: 0 10px 22px rgba(63, 109, 246, 0.2); margin-top: 18px; }
    .button:disabled { cursor: not-allowed; opacity: 0.85; }
    .support-text { margin: 18px 0 0; text-align: center; color: #6b7280; font-size: 14px; }
    @media (max-width: 1023px) {
      .change-password-box { max-width: 440px; }
    }
    @media (max-width: 767px) {
      .form-side { padding: 20px; }
      .change-password-box { padding: 28px 22px; border-radius: 10px; }
      .hero-copy { margin-bottom: 24px; }
      .title { font-size: 22px; }
      .subtitle { font-size: 14px; }
      .input-group { gap: 16px; }
      .input-shell { min-height: 50px; padding: 0 14px; border-radius: 12px; }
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

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [alert, setAlert] = useState<AlertConfig>({ isOpen: false, type: 'info', message: '', onClose: () => {} });

  const closeAlert = () => setAlert((prev) => ({ ...prev, isOpen: false }));

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('gpros_token');
      if (!storedToken) {
        setAlert({
          isOpen: true,
          type: 'error',
          title: alertMessages.changePassword.sessionInvalid.title,
          message: alertMessages.changePassword.sessionInvalid.message,
          onClose: () => {
            closeAlert();
            router.push('/login');
          },
        });
      }
    }
  }, [router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (password !== confirmPassword) {
      setAlert({
        isOpen: true,
        type: 'warning',
        title: alertMessages.changePassword.mismatch.title,
        message: alertMessages.changePassword.mismatch.message,
        onClose: closeAlert,
      });
      return;
    }

    if (password.length < 8) {
      setAlert({
        isOpen: true,
        type: 'warning',
        title: alertMessages.changePassword.minLength.title,
        message: alertMessages.changePassword.minLength.message,
        onClose: closeAlert,
      });
      return;
    }

    setLoading(true);

    try {
      await authService.changePassword(currentPassword, password);

      setAlert({
        isOpen: true,
        type: 'success',
        title: alertMessages.changePassword.success.title,
        message: alertMessages.changePassword.success.message,
        onClose: () => {
          closeAlert();
          router.push(DEFAULT_AUTHENTICATED_ROUTE);
        },
      });
    } catch (err: any) {
      setAlert({
        isOpen: true,
        type: 'error',
        title: alertMessages.changePassword.saveError.title,
        message: err?.response?.data?.message || err?.message || alertMessages.changePassword.saveError.message,
        onClose: closeAlert,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <ChangePasswordStyles />
      {loading && <LoadingOverlay />}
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
          <div className="change-password-box">
            <div className="hero-copy">
              <h1 className="title">Crie sua nova senha</h1>
              <p className="subtitle">Para sua segurança, sua senha temporária precisa ser alterada antes de continuar.</p>
            </div>

            <form className="form" onSubmit={handleSubmit}>
              <div className="input-group">
                <div className="field-row">
                  <label htmlFor="currentPassword" className="label">Senha atual</label>
                  <div className="input-shell">
                    <KeyIcon className="input-icon" />
                    <input
                      type={showCurrentPassword ? 'text' : 'password'}
                      id="currentPassword"
                      required
                      className="input"
                      placeholder="Digite sua senha temporária"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-button"
                      onClick={() => setShowCurrentPassword((current) => !current)}
                      aria-label={showCurrentPassword ? 'Ocultar senha atual' : 'Mostrar senha atual'}
                    >
                      {showCurrentPassword ? <EyeSlashIcon className="input-icon" /> : <EyeIcon className="input-icon" />}
                    </button>
                  </div>
                </div>

                <div className="field-row">
                  <label htmlFor="password" className="label">Nova senha</label>
                  <div className="input-shell">
                    <LockClosedIcon className="input-icon" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      required
                      className="input"
                      placeholder="Digite sua nova senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                    >
                      {showPassword ? <EyeSlashIcon className="input-icon" /> : <EyeIcon className="input-icon" />}
                    </button>
                  </div>
                </div>

                <div className="field-row">
                  <label htmlFor="confirmPassword" className="label">Confirmar nova senha</label>
                  <div className="input-shell">
                    <LockClosedIcon className="input-icon" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      id="confirmPassword"
                      required
                      className="input"
                      placeholder="Confirme sua nova senha"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-button"
                      onClick={() => setShowConfirmPassword((current) => !current)}
                      aria-label={showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                    >
                      {showConfirmPassword ? <EyeSlashIcon className="input-icon" /> : <EyeIcon className="input-icon" />}
                    </button>
                  </div>
                </div>
              </div>

              <button type="submit" className="button" disabled={loading}>
                {loading ? 'Salvando...' : 'Salvar nova senha'}
              </button>
            </form>

            <p className="support-text">Após salvar, você poderá acessar o sistema.</p>
          </div>
        </div>
      </div>
    </>
  );
}
