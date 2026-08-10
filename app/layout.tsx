import './globals.css'
import UserBar from '@/components/UserBar'

export const metadata = { title: 'داشبورد تحلیل توییتر' }

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <UserBar />
        {children}
      </body>
    </html>
  )
}
