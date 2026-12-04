import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    this.setState({ info });
    // Keep this for browser console diagnostics in development.
    console.error("UI crash captured by ErrorBoundary:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-ristaMesh px-4 py-10 font-body">
          <div className="mx-auto max-w-4xl rounded-3xl border border-red-300 bg-rose-50/90 p-6 shadow-soft">
            <p className="text-xs font-semibold uppercase tracking-widest text-red-700">Application Error</p>
            <h1 className="mt-1 font-display text-3xl text-red-900">Something went wrong in the UI</h1>
            <p className="mt-2 text-sm text-red-800/90">
              The app caught a runtime error and prevented a blank white screen.
            </p>

            {this.state.error && (
              <pre className="mt-4 overflow-x-auto rounded-xl border border-red-200 bg-white p-3 text-xs text-red-900">
                {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
              </pre>
            )}

            {this.state.info?.componentStack && (
              <pre className="mt-3 overflow-x-auto rounded-xl border border-red-200 bg-white p-3 text-xs text-red-800">
                {this.state.info.componentStack}
              </pre>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
