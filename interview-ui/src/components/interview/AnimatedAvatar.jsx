import React from 'react';

export function AnimatedAvatar({
  isSpeaking = false,
  isListening = false,
  isThinking = false,
  interviewerName = 'AI Interviewer',
  statusText = ''
}) {
  const stateLabel = isThinking
    ? 'Evaluating your response...'
    : isSpeaking
      ? 'Speaking...'
      : isListening
        ? 'Listening to your answer'
        : (statusText || 'Ready');

  const accentColor = isThinking ? '#f59e0b' : isSpeaking ? '#4f46e5' : isListening ? '#10b981' : '#6366f1';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '14px',
        padding: '24px',
        width: '100%',
        height: '100%',
        minHeight: '300px',
        background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        boxSizing: 'border-box'
      }}
    >
      <div style={{ position: 'relative', width: '112px', height: '112px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg viewBox="0 0 120 120" width="108" height="108" aria-label={interviewerName}>
          <defs>
            <linearGradient id="axBotBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>
          {/* Antenna */}
          <line x1="60" y1="12" x2="60" y2="24" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="10" r="5" fill={accentColor}>
            {(isSpeaking || isListening || isThinking) && (
              <animate attributeName="opacity" values="1;0.35;1" dur="1.1s" repeatCount="indefinite" />
            )}
          </circle>
          {/* Head */}
          <rect x="24" y="24" width="72" height="54" rx="18" fill="#ffffff" stroke="#c7d2fe" strokeWidth="3" />
          {/* Visor */}
          <rect x="33" y="34" width="54" height="32" rx="10" fill="#0f172a" />
          {/* Eyes */}
          <circle cx="48" cy="48" r="4.5" fill="#38bdf8">
            <animate attributeName="ry" values="4.5;4.5;0.8;4.5" dur="4s" repeatCount="indefinite" />
          </circle>
          <circle cx="72" cy="48" r="4.5" fill="#38bdf8">
            <animate attributeName="ry" values="4.5;4.5;0.8;4.5" dur="4s" repeatCount="indefinite" />
          </circle>
          {/* Mouth / Voice Bar */}
          {isSpeaking ? (
            <rect x="46" y="57" width="28" height="5" rx="2.5" fill="#818cf8">
              <animate attributeName="height" values="2;7;3;6;2" dur="0.45s" repeatCount="indefinite" />
              <animate attributeName="y" values="58;55;57;56;58" dur="0.45s" repeatCount="indefinite" />
            </rect>
          ) : (
            <path d="M50 58 Q60 63 70 58" stroke={isListening ? '#34d399' : '#818cf8'} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          )}
          {/* Body */}
          <rect x="36" y="82" width="48" height="26" rx="10" fill="url(#axBotBody)" />
          <circle cx="60" cy="95" r="4" fill="#ffffff" opacity="0.85" />
        </svg>
      </div>
    </div>
  );
}

export default AnimatedAvatar;
