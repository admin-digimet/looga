import { supabase } from '@/lib/supabase/client'
import type { AuthResponse } from '@/types/user'

export const authApi = {
  login: async (email: string, password: string): Promise<AuthResponse> => {

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      throw error
    }


    // Vérifier que ce compte est bien un scanner créé par un organisateur
    const { data: staff, error: staffError } = await supabase
      .from('staff_accounts')
      .select('id, name, is_active, organizer_id')
      .eq('user_id', data.user.id)
      .single()

    if (staffError || !staff) {
      await supabase.auth.signOut()
      throw new Error('Compte scanner introuvable. Contacte ton organisateur.')
    }

    if (!staff.is_active) {
      await supabase.auth.signOut()
      throw new Error('Ce compte scanner est désactivé.')
    }


    return {
      token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      user: {
        id: staff.id,
        name: staff.name,
        email: data.user.email ?? email,
        role: 'staff',
      },
    }
  },

  logout: async (): Promise<void> => {
    await supabase.rpc('revoke_scan_binding')
    await supabase.auth.signOut()
  },
}
