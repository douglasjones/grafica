import React from 'react';

type LoadingOverlayProps = {
  message?: string;
  detail?: string;
};

const LoadingOverlay = ({
  message = 'Carregando...',
  detail,
}: LoadingOverlayProps) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background:
          'linear-gradient(180deg, rgba(6, 16, 32, 0.78) 0%, rgba(11, 24, 48, 0.84) 100%)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
        padding: '24px',
      }}
    >
      <div
        style={{
          minWidth: 'min(420px, 100%)',
          maxWidth: '460px',
          borderRadius: '20px',
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.24)',
          padding: '28px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: '18px',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            border: '6px solid rgba(63, 109, 246, 0.18)',
            borderTop: '6px solid #3f6df6',
            borderRadius: '50%',
            width: '52px',
            height: '52px',
            flexShrink: 0,
            animation: 'spin 0.9s linear infinite',
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <strong
            style={{
              color: '#162033',
              fontSize: '17px',
              lineHeight: 1.2,
            }}
          >
            {message}
          </strong>
          {detail ? (
            <span
              style={{
                color: '#5b6474',
                fontSize: '14px',
                lineHeight: 1.5,
              }}
            >
              {detail}
            </span>
          ) : null}
        </div>
      </div>
      <style jsx>{`
        @keyframes spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
};

export default LoadingOverlay;
