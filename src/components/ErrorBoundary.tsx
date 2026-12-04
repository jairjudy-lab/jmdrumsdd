import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado ao carregar esta seção.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (friendly.startsWith('{') && friendly.includes('operationType')) {
        try {
          const parsed = JSON.parse(friendly) as { error?: string; operationType?: string; path?: string };
          friendly = `Erro de acesso aos dados (${parsed.operationType || 'operação'} em ${parsed.path || 'coleção'}): ${parsed.error || 'permissão insuficiente'}`;
        } catch {
          // keep original
        }
      }
      return (
        <div className="min-h-screen bg-[#0B0C0E] text-[#F2F3F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#14161A] border border-white/10 rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#C9A45C]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-semibold">Não foi possível concluir a operação</h2>
            </div>
            <p className="text-sm text-[#A3AAB8] leading-relaxed break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '#/';
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C9A45C] text-[#0B0C0E] text-sm font-semibold rounded-lg hover:bg-[#D8B672] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar aplicação
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
