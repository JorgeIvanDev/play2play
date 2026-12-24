import type { Metadata, Viewport } from 'next';
import { Anybody, Atkinson_Hyperlegible_Next } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const display = Anybody({ subsets: ['latin'], axes: ['wdth'], variable: '--font-display', display: 'swap' });
const text = Atkinson_Hyperlegible_Next({ subsets: ['latin'], variable: '--font-text', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'PLAY2PLAY: we play so they can play', template: '%s | PLAY2PLAY' },
  description:
    'Gaming and entertainment companies fund kids’ sports, and show the adults who play with them exactly what it did.',
};

export const viewport: Viewport = { themeColor: '#0d5c3a' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
