import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Lead = {
  id: string
  created_at: string
  name: string
  phone: string
  email: string
  property_type: 'piso' | 'casa' | 'local' | 'terreno' | 'otro'
  budget_min: number
  budget_max: number
  preferred_zones: string[]
  timeline: 'inmediato' | '1-3_meses' | '3-6_meses' | '6-12_meses' | 'explorando'
  qualification_score: number | null
  qualification_tier: 'hot' | 'warm' | 'cold' | null
  qualification_details: QualificationDetails | null
  whatsapp_sent: boolean
  appointment_booked: boolean
  notes: string | null
}

export type QualificationDetails = {
  property_type_score: number
  budget_score: number
  zones_score: number
  timeline_score: number
  overall_reasoning: string
}

export type LeadInsert = Omit<Lead, 'id' | 'created_at' | 'qualification_score' | 'qualification_tier' | 'qualification_details' | 'whatsapp_sent' | 'appointment_booked'>