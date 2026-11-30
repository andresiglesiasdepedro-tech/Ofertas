import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { supabase } from '@/lib/supabase'
import { LeadInsert, QualificationDetails } from '@/lib/supabase'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

const QUALIFICATION_PROMPT = `Eres un experto en cualificación de leads inmobiliarios para agencias en Cantabria, España.

Analiza el siguiente lead y asigna una puntuación de 0-25 en cada uno de estos 4 criterios:

1. **Tipo de propiedad (property_type_score)**:
   - 25: Casa/chalet en zona prime (Santander centro, El Sardinero, Somo, Pedreña)
   - 20: Piso en zona prime o casa en zona buena
   - 15: Piso en zona buena o local comercial en zona transitada
   - 10: Terreno edificable en zona con demanda
   - 5: Otro tipo o zona poco demandada

2. **Presupuesto (budget_score)**:
   - 25: >300k€ (alto poder adquisitivo)
   - 20: 200-300k€
   - 15: 150-200k€
   - 10: 100-150k€
   - 5: <100k€ (difícil rentabilidad en mercado actual)

3. **Zonas preferidas (zones_score)**:
   - 25: Zonas prime de Santander (Centro, El Sardinero, Puerto Chico, Castilla-Hermida) + costa premium (Somo, Pedreña, Liencres)
   - 20: Zonas consolidadas de Santander (Cueto, Monte, San Román) + municipios dormitorio premium (Astillero, Camargo, Piélagos)
   - 15: Resto de Santander + municipios con buena conexión (Torrelavega, Los Corrales, Medio Cudeyo)
   - 10: Zonas rurales con demanda vacacional (Valdáliga, Udías, Alfoz de Lloredo)
   - 5: Zonas con poca demanda o muy alejadas

4. **Timeline (timeline_score)**:
   - 25: Inmediato (lista para visitar esta semana)
   - 20: 1-3 meses
   - 15: 3-6 meses
   - 10: 6-12 meses
   - 5: Explorando (sin urgencia real)

Devuelve SOLO un JSON válido con esta estructura exacta:
{
  "property_type_score": number,
  "budget_score": number,
  "zones_score": number,
  "timeline_score": number,
  "overall_reasoning": "string explicando la puntuación total y tier final"
}

El tier final se calcula así:
- HOT (90-100): Lead listo para cita WhatsApp inmediata
- WARM (60-89): Lead para nurturing, seguimiento en 2-4 semanas
- COLD (0-59): Lead para base de datos, newsletter only`

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const {
      name,
      phone,
      email,
      property_type,
      budget_min,
      budget_max,
      preferred_zones,
      timeline,
    } = body

    // Validación básica
    if (!name || !phone || !email || !property_type || !budget_min || !budget_max || !preferred_zones?.length || !timeline) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios' },
        { status: 400 }
      )
    }

    // Crear el lead en Supabase primero
    const leadData: LeadInsert = {
      name,
      phone,
      email,
      property_type,
      budget_min,
      budget_max,
      preferred_zones,
      timeline,
      notes: null,
    }

    const { data: lead, error: insertError } = await supabase
      .from('leads')
      .insert(leadData)
      .select()
      .single()

    if (insertError) {
      console.error('Error inserting lead:', insertError)
      return NextResponse.json(
        { error: 'Error guardando el lead' },
        { status: 500 }
      )
    }

    // Preparar contexto para Claude
    const budgetAvg = (budget_min + budget_max) / 2
    const zonesStr = preferred_zones.join(', ')

    const userPrompt = `Lead a cualificar:
- Nombre: ${name}
- Teléfono: ${phone}
- Email: ${email}
- Tipo de propiedad: ${property_type}
- Presupuesto: ${budget_min.toLocaleString()}€ - ${budget_max.toLocaleString()}€ (media: ${budgetAvg.toLocaleString()}€)
- Zonas preferidas: ${zonesStr}
- Timeline: ${timeline}`

    // Llamar a Anthropic para cualificación
    const completion = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1000,
      temperature: 0.1,
      system: QUALIFICATION_PROMPT,
      messages: [
        { role: 'user', content: userPrompt }
      ],
    })

    const responseText = completion.content[0].type === 'text' ? completion.content[0].text : ''

    let qualification: QualificationDetails
    try {
      qualification = JSON.parse(responseText)
    } catch (parseError) {
      console.error('Error parsing qualification response:', responseText)
      // Fallback scoring si falla el parsing
      qualification = {
        property_type_score: 15,
        budget_score: 15,
        zones_score: 15,
        timeline_score: 15,
        overall_reasoning: 'Error en cualificación IA, scoring por defecto aplicado',
      }
    }

    // Calcular score total y tier
    const totalScore =
      qualification.property_type_score +
      qualification.budget_score +
      qualification.zones_score +
      qualification.timeline_score

    let qualification_tier: 'hot' | 'warm' | 'cold'
    if (totalScore >= 90) qualification_tier = 'hot'
    else if (totalScore >= 60) qualification_tier = 'warm'
    else qualification_tier = 'cold'

    // Actualizar lead con cualificación
    const { error: updateError } = await supabase
      .from('leads')
      .update({
        qualification_score: totalScore,
        qualification_tier,
        qualification_details: qualification,
      })
      .eq('id', lead.id)

    if (updateError) {
      console.error('Error updating lead qualification:', updateError)
    }

    return NextResponse.json({
      success: true,
      lead_id: lead.id,
      qualification_score: totalScore,
      qualification_tier,
      qualification_details: qualification,
    })

  } catch (error) {
    console.error('Qualification API error:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}