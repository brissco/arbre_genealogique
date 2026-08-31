import type { NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy-session'

// Next 16 : `proxy.ts` remplace `middleware.ts` (même rôle, même matcher).
export default async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Toutes les routes sauf les assets statiques et les images :
     * la session doit être rafraîchie sur chaque navigation.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
