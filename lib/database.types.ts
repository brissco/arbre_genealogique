/**
 * Types de la base — miroir de supabase/migrations/*.sql
 *
 * À régénérer après toute migration touchant le schéma public :
 *   npx supabase gen types typescript --local > lib/database.types.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Gender = 'M' | 'F' | 'other'
export type RelationshipType = 'parent' | 'spouse'

export type Database = {
  public: {
    Tables: {
      persons: {
        Row: {
          id: string
          first_name: string
          last_name: string | null
          maiden_name: string | null
          gender: Gender | null
          birth_date: string | null
          death_date: string | null
          is_deceased: boolean
          birth_place: string | null
          photo_url: string | null
          bio: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          first_name: string
          last_name?: string | null
          maiden_name?: string | null
          gender?: Gender | null
          birth_date?: string | null
          death_date?: string | null
          birth_place?: string | null
          photo_url?: string | null
          bio?: string | null
          created_by?: string | null
        }
        Update: {
          first_name?: string
          last_name?: string | null
          maiden_name?: string | null
          gender?: Gender | null
          birth_date?: string | null
          death_date?: string | null
          birth_place?: string | null
          photo_url?: string | null
          bio?: string | null
        }
        Relationships: []
      }
      relationships: {
        Row: {
          id: string
          person_id: string
          related_person_id: string
          type: RelationshipType
          marriage_date: string | null
          created_at: string
        }
        Insert: {
          id?: string
          person_id: string
          related_person_id: string
          type: RelationshipType
          marriage_date?: string | null
        }
        Update: {
          marriage_date?: string | null
        }
        Relationships: []
      }
      permissions: {
        Row: {
          id: string
          user_id: string
          scope_person_id: string
          granted_by: string | null
          is_super_admin: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          scope_person_id: string
          granted_by?: string | null
          is_super_admin?: boolean
        }
        Update: never
        Relationships: []
      }
      user_person_link: {
        Row: {
          user_id: string
          person_id: string
          password_set_by_admin: boolean
        }
        Insert: {
          user_id: string
          person_id: string
          password_set_by_admin?: boolean
        }
        Update: {
          password_set_by_admin?: boolean
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          id: number
          table_name: string
          record_id: string | null
          action: 'INSERT' | 'UPDATE' | 'DELETE'
          actor_id: string | null
          changes: Json | null
          created_at: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
    }
    Views: Record<never, never>
    Functions: {
      is_in_scope: {
        Args: { scope_person_id: string; target_person_id: string }
        Returns: boolean
      }
      can_manage_person: {
        Args: { target_person_id: string }
        Returns: boolean
      }
      current_user_is_super_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      get_my_manageable_person_ids: {
        Args: Record<string, never>
        Returns: { person_id: string }[]
      }
      promote_to_super_admin: {
        Args: { target_user_id: string }
        Returns: undefined
      }
      revoke_super_admin: {
        Args: { target_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      relationship_type: RelationshipType
    }
    CompositeTypes: Record<never, never>
  }
}

export type Person = Database['public']['Tables']['persons']['Row']
export type PersonInsert = Database['public']['Tables']['persons']['Insert']
export type PersonUpdate = Database['public']['Tables']['persons']['Update']
export type Relationship = Database['public']['Tables']['relationships']['Row']
export type RelationshipInsert = Database['public']['Tables']['relationships']['Insert']
export type Permission = Database['public']['Tables']['permissions']['Row']
export type UserPersonLink = Database['public']['Tables']['user_person_link']['Row']
export type AuditLogRow = Database['public']['Tables']['audit_log']['Row']
