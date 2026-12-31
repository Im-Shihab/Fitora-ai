import { Component, type ErrorInfo, type ReactNode } from "react";

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error("Fitora page render failed", error, info.componentStack);
  }
  render() {
    if (this.state.failed) return <main className="fallback-page">
      <div className="page-kicker">Fitora</div>
      <h1>Something went wrong.</h1>
      <p>We couldn’t display this page. Try loading it again.</p>
      <div className="fallback-actions">
        <button className="fallback-primary" onClick={() => window.location.reload()}>Try again</button>
        <a href="/fitora">Go to home</a>
      </div>
    </main>;
    return this.props.children;
  }
}

