'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabaseClient'
import { BackIcon } from '../icons'

// The landing page links here too, so signed-out visitors go back there instead of to sign-in.
export default function BackLink() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)

  useEffect(() => {
    async function checkSession() {
      const { data: { session }, error } = await supabase.auth.getSession()
      setSignedIn(!error && session !== null)
    }
    checkSession()
  }, [])

  return (
    <Link
      href={signedIn ? '/dashboard' : '/'}
      // Holds its space until we know where it goes
      className={`flex items-center gap-2 self-start py-[10px] text-[12px] leading-[14px] ${signedIn === null ? 'invisible' : ''}`}
    >
      <BackIcon className="block" />
      {signedIn ? 'Back to dashboard' : 'Back'}
    </Link>
  )
}
