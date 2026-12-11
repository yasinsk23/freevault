import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("FreeVault UI error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-main error-page">
          <div className="shell state-card state-card--error">
            <div className="state-icon">!</div>
            <div>
              <h1>The vault hit an unexpected error.</h1>
              <p>Refresh the page to try again. No data has been changed.</p>
            </div>
            <button className="button" type="button" onClick={() => window.location.reload()}>
              Reload FreeVault
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
