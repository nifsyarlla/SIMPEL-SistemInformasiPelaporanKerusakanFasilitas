import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { resetPasswordEmail, signInWithEmail, signInWithGoogle } from '../firebase';

interface LoginViewProps {
  onSuccess?: () => void;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function SimpelEmblem() {
  return (
    <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
      <path
        d="M40 7L67 18V39C67 55.2 55.5 67.6 40 73C24.5 67.6 13 55.2 13 39V18L40 7Z"
        fill="#0F274A"
      />
      <path
        d="M40 12.5L61.5 21.3V38.5C61.5 51.8 52.3 62.2 40 67C27.7 62.2 18.5 51.8 18.5 38.5V21.3L40 12.5Z"
        fill="#1E4D8C"
      />
      <path d="M27 52H53V49H50V31L40 25L30 31V49H27V52Z" fill="#E4F0FC" />
      <rect x="35" y="34" width="3.5" height="4" rx="0.6" fill="#0F274A" />
      <rect x="41.5" y="34" width="3.5" height="4" rx="0.6" fill="#0F274A" />
      <rect x="37" y="42" width="6" height="7" rx="0.8" fill="#0F274A" />
      <circle cx="52" cy="50" r="8.5" fill="#7FB8EE" stroke="#FFFFFF" strokeWidth="2" />
      <path
        d="M48.5 50.2L51 52.7L55.8 47.6"
        fill="none"
        stroke="#0F274A"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const busy = loadingEmail || loadingGoogle || sendingReset;

  const handleGoogleLogin = async () => {
    setLoadingGoogle(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithGoogle();
      onSuccess?.();
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Jendela masuk ditutup sebelum selesai. Silakan coba lagi.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMsg('Popup diblokir browser. Izinkan popup lalu coba kembali.');
      } else {
        setErrorMsg('Gagal masuk dengan akun Google. Periksa koneksi internet Anda.');
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Silakan isi email dan kata sandi terlebih dahulu.');
      return;
    }
    setLoadingEmail(true);
    try {
      await signInWithEmail(email.trim(), password);
      onSuccess?.();
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        setErrorMsg('Email atau kata sandi tidak cocok. Silakan gunakan tombol Masuk dengan Google.');
      } else if (msg.includes('invalid-email')) {
        setErrorMsg('Format email tidak valid.');
      } else if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Opsi Email & Kata Sandi belum diaktifkan di pengaturan Firebase. Gunakan Masuk dengan Google untuk langsung masuk.'
        );
      } else {
        setErrorMsg('Gagal masuk. Periksa koneksi internet atau gunakan Masuk dengan Google.');
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Masukkan alamat email terlebih dahulu untuk mengirim tautan reset kata sandi.');
      return;
    }
    setSendingReset(true);
    try {
      await resetPasswordEmail(email.trim());
      setInfoMsg('Tautan reset kata sandi sudah dikirim jika email terdaftar.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg('Fitur Email & Kata Sandi belum diaktifkan di Firebase.');
      } else if (msg.includes('invalid-email')) {
        setErrorMsg('Format email tidak valid.');
      } else {
        setErrorMsg('Gagal mengirim email reset kata sandi. Periksa koneksi Anda.');
      }
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0B1E3D] flex items-center justify-center p-5 sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 15%, rgba(96, 165, 250, 0.16), transparent 45%), radial-gradient(circle at 80% 85%, rgba(56, 130, 214, 0.18), transparent 48%), linear-gradient(to right, rgba(191, 219, 254, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(191, 219, 254, 0.06) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 56px 56px, 56px 56px',
        }}
      />
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
        viewBox="0 0 1200 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="180" cy="140" r="460" fill="none" stroke="#93C5FD" strokeWidth="1" />
        <circle cx="1040" cy="780" r="420" fill="none" stroke="#7FB8EE" strokeWidth="1" />
        <circle cx="600" cy="450" r="560" fill="none" stroke="#93C5FD" strokeWidth="0.6" />
      </svg>

      <div className="relative z-10 w-full max-w-[400px] bg-[#F6FAFF] rounded-3xl px-7 py-9 sm:px-9 sm:py-10 shadow-[0_24px_60px_rgba(3,12,28,0.45)] border border-[#DCEBFA]/70">
        <div className="flex flex-col items-center text-center">
          <div className="w-[88px] h-[88px] rounded-2xl bg-white border border-[#DCEBFA] shadow-[0_8px_20px_rgba(15,39,74,0.08)] flex items-center justify-center">
            <SimpelEmblem />
          </div>
          <h1 className="mt-5 text-[28px] font-bold tracking-tight text-[#0F274A] leading-none">
            SIMPEL
          </h1>
          <p className="mt-2 text-sm font-medium text-[#4B6482]">
            SMK Negeri 8 Padjajaran
          </p>
        </div>

        {/* Form Email & Kata Sandi langsung tampil di atas */}
        <form onSubmit={handleEmailLogin} className="mt-7 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-[#0F274A] mb-1.5"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@smkn8padjajaran.sch.id"
              className="w-full px-3.5 py-2.5 text-sm text-[#0F274A] placeholder:text-[#8BA3C0] bg-white border border-[#C9DCEF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E4D8C]/20 focus:border-[#1E4D8C]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#0F274A]"
              >
                Kata Sandi
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={handleResetPassword}
                className="text-[11px] font-medium text-[#1E4D8C] hover:underline cursor-pointer disabled:opacity-50"
              >
                {sendingReset ? 'Mengirim...' : 'Lupa kata sandi?'}
              </button>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#0F274A] placeholder:text-[#8BA3C0] bg-white border border-[#C9DCEF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E4D8C]/20 focus:border-[#1E4D8C]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6C88A8] hover:text-[#0F274A] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl leading-relaxed">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl leading-relaxed">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0F274A] rounded-xl hover:bg-[#163868] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D8C] focus-visible:ring-offset-2 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loadingEmail ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="flex-1 h-px bg-[#D5E4F4]" aria-hidden="true" />
          <span className="text-xs font-medium text-[#6C88A8]">atau</span>
          <span className="flex-1 h-px bg-[#D5E4F4]" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={busy}
          className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-semibold text-[#0F274A] bg-white border border-[#C9DCEF] rounded-xl hover:bg-[#EAF3FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D8C]/40 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <GoogleIcon />
          <span>{loadingGoogle ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
        </button>
      </div>
    </div>
  );
}
