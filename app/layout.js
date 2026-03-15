import './globals.css';
export const metadata = { title: 'EMS — Employee Management', description: 'QR-based employee attendance system' };
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
