import React from 'react';
import { createRoot } from 'react-dom/client';
import './interview-studio.css';
import { AppProvider } from './context/AppContext';
import { AIMockInterviewPage } from './pages/candidate/AIMockInterviewPage';

class InterviewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Failed to render AI Interview Studio.' };
  }
  componentDidCatch(error, info) {
    console.error('ASPIREX AI Interview render error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '24px', borderRadius: '14px', background: '#fff1f2', border: '1px solid #fecdd3', color: '#9f1239' }}>
          <h3 style={{ margin: '0 0 8px' }}>AI Interview Studio could not load</h3>
          <p style={{ margin: 0 }}>{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function mountInterviewApp() {
  const container = document.getElementById('aspirex-interview-root');
  if (!container || container.dataset.mounted === 'true') return;
  container.dataset.mounted = 'true';
  createRoot(container).render(
    <React.StrictMode>
      <InterviewErrorBoundary>
        <AppProvider>
          <AIMockInterviewPage />
        </AppProvider>
      </InterviewErrorBoundary>
    </React.StrictMode>
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountInterviewApp);
} else {
  mountInterviewApp();
}
