import { Footer } from '@/components/Footer'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-full flex flex-col">
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  )
}
