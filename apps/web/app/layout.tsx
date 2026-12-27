import './globals.css';
import type { ReactNode } from 'react';
import { QueryProvider } from '../components/query-provider';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'NagarSathi · Community care, made visible', description: 'A calm, accountable workspace for community issue reporting and resolution.' };
export default function RootLayout({ children }: { children: ReactNode }) { return <html lang="en"><body><QueryProvider>{children}</QueryProvider></body></html>; }
