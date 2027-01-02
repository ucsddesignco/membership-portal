'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import { safeNextPath } from '@/lib/safeNextPath'

// Has to run in the browser: the PKCE code verifier lives in this browser's storage
export default function AuthCallbackPage() {
  const router = useRouter()

  useEffect(() => {
    const next = safeNextPath(new URLSearchParams(window.location.search).get('next'))

    async function finishSignIn() {
      // The client exchanges ?code= for a session as it starts up; this waits for that
      const { error } = await supabase.auth.initialize()
      if (error) console.error('Auth callback: sign-in failed', error.message)
      router.replace(next)
    }

    finishSignIn()
  }, [router])

  return (
    <main className="flex min-h-dvh items-center justify-center bg-black text-sm text-white">
      <p role="status">Signing you in…</p>
    </main>
  )
}
