'use client';

import React from 'react';

interface AppLayoutProps {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}

export default function AppLayout({ sidebar, children }: AppLayoutProps) {
  return (
    <>
      {sidebar}
      <main className="main">{children}</main>
    </>
  );
}
