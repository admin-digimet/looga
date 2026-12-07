export default function AuthLayout({ children }: { children: React.ReactNode }) {
  // IV02: /register is the only route in this group; it owns its full-page shell.
  return <>{children}</>
}
