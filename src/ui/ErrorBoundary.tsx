import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearSaveFromStorage } from '../store/saveStorage';

interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'Неизвестная ошибка интерфейса';
    return { hasError: true, errorMessage: message };
  }

  public componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('King-Master UI runtime error:', error, info.componentStack);
  }

  private readonly handleReloadOnly = (): void => {
    window.location.reload();
  };

  private readonly handleResetAndReload = (): void => {
    clearSaveFromStorage();
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          className="fixed inset-0 flex items-center justify-center bg-[#16100b] p-4 text-[#e8dcc4]"
          data-testid="error-boundary-panel"
        >
          <div className="w-full max-w-md panel-wood frame-iron frame-iron-rivets p-4 text-center space-y-3">
            <h1 className="font-display text-base font-bold text-[#f0e2c6]">
              Ошибка отображения игры
            </h1>
            <p className="text-xs text-[#cbbba0] leading-relaxed">
              Возникла ошибка интерфейса. Вы можете безопасно перезагрузить страницу без потери сохранения.
            </p>
            {this.state.errorMessage && (
              <div
                className="inset-slot px-2.5 py-2 text-left text-[11px] font-mono text-[#e8a363] break-words max-h-28 overflow-y-auto"
                data-testid="error-boundary-message"
              >
                {this.state.errorMessage}
              </div>
            )}
            <button
              type="button"
              data-testid="error-boundary-reload-btn"
              onClick={this.handleReloadOnly}
              className="btn-iron btn-iron-verdant w-full min-h-[44px] px-4 text-xs font-bold cursor-pointer"
            >
              Перезагрузить страницу (сохранение останется)
            </button>
            <div className="pt-2 border-t border-[#4b2722]">
              <button
                type="button"
                data-testid="error-boundary-reset-btn"
                onClick={this.handleResetAndReload}
                className="btn-iron btn-iron-crimson w-full min-h-[38px] px-4 text-[11px] font-semibold cursor-pointer"
              >
                Сбросить сохранение и начать заново
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
