import type { Metadata } from 'next';
import './styles.css';

export const metadata: Metadata = {
  title: 'Urukais Redes — Panel de creador',
  description: 'Un espacio claro para revisar la actividad de tus redes sociales.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
