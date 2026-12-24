import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center p-8">
          <div className="bg-red-900/20 border border-red-800 rounded-xl p-6 max-w-xl w-full">
            <h2 className="text-lg font-medium text-red-300 mb-2">Something went wrong</h2>
            <pre className="text-sm text-red-200/70 whitespace-pre-wrap break-words">
              {this.state.error?.message || 'Unknown error'}
            </pre>
            <pre className="text-xs text-red-200/40 mt-2 whitespace-pre-wrap break-words max-h-40 overflow-auto">
              {this.state.error?.stack}
            </pre>
            <button
              onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/'; }}
              className="mt-4 px-4 py-2 bg-red-800 hover:bg-red-700 text-white text-sm rounded-lg"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
