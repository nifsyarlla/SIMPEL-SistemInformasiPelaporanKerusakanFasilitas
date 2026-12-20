import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Terjadi kendala tak terduga saat memuat data aplikasi.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('quota')) {
          readable =
            'Kuota harian database sedang tercapai. Silakan coba kembali setelah reset kuota.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          readable =
            'Akses data tidak diizinkan untuk peran akun Anda saat ini. Silakan muat ulang atau hubungi Admin/TU.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('App ErrorBoundary:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#CFE0F2] rounded-xl p-8 text-center">
            <div className="mx-auto mb-4 w-11 h-11 rounded-lg bg-red-50 flex items-center justify-center text-red-700">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Gagal Memuat Tampilan
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
