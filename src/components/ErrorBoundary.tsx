import { Component, type ReactNode } from 'react';
import { redactKeys } from '../lib/keyStorage';

/** Top-level error boundary. Error text is redacted so an API key can never appear in a report. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    const msg = redactKeys(String(this.state.error?.message ?? this.state.error));
    return (
      <div className="mx-auto mt-24 max-w-lg rounded-2xl border border-red-200 bg-white p-6 shadow dark:border-red-900 dark:bg-zinc-900">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">The app hit an unexpected error. Your API key was not included in this message.</p>
        <pre className="mt-4 overflow-auto rounded bg-zinc-100 p-3 text-xs dark:bg-zinc-800">{msg}</pre>
        <button className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
