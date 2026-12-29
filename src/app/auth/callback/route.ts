// src/app/auth/callback/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { safeNextPath } from '@/lib/safeNextPath'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeNextPath(searchParams.get('next'))

  if (code) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) console.error('Auth callback: code exchange failed', error.message)
  }

  return NextResponse.redirect(`${origin}${next}`)
}