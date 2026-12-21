import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { PactProvider } from '@/lib/store';
import { FeedbackProvider } from '@/components/ui/FeedbackProvider';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';
import './globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Pact — Financial Discipline & Vision',
  description:
    'Living cashflow discipline, zero-based payday resets, debt wipeout, impulse cooldowns, and tiered vision boards.',
  applicationName: 'Pact',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Pact',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0A0E14',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh selection:bg-emerald-600 selection:text-white">
        <FeedbackProvider>
          <PactProvider>
            <ServiceWorkerRegistrar />
            {children}
          </PactProvider>
        </FeedbackProvider>
      </body>
    </html>
  );
}
