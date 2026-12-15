import { Component } from 'react';

// Catches errors thrown while rendering so the user sees a message, not a blank page.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('App crashed:', error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 640, margin: '10vh auto', padding: '0 1rem', color: '#fdf3e6' }}>
        <h2>Something went wrong</h2>
        <p>Please copy the message below and send it to your developer, then reload the page.</p>
        <pre style={{ whiteSpace: 'pre-wrap', background: '#141414', color: '#fdf3e6', padding: '1rem', borderRadius: 8 }}>
          {String(this.state.error?.stack || this.state.error)}
        </pre>
      </div>
    );
  }
}
