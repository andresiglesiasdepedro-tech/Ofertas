import twilio from 'twilio'

const accountSid = process.env.TWILIO_ACCOUNT_SID
const authToken = process.env.TWILIO_AUTH_TOKEN
const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM

let client: twilio.Twilio | null = null

if (accountSid && authToken) {
  client = twilio(accountSid, authToken)
}

export interface WhatsAppMessageParams {
  to: string
  leadName: string
  propertyType: string
  budgetRange: string
  preferredZones: string
  timeline: string
  qualificationScore: number
}

export interface AppointmentBookingParams {
  to: string
  leadName: string
  agencyName: string
  agentName: string
  agentPhone: string
  availableSlots: string[]
}

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  piso: 'Piso',
  casa: 'Casa/Chalet',
  local: 'Local comercial',
  terreno: 'Terreno',
  otro: 'Otro',
}

const TIMELINE_LABELS: Record<string, string> = {
  inmediato: 'Inmediato (esta semana)',
  '1-3_meses': '1-3 meses',
  '3-6_meses': '3-6 meses',
  '6-12_meses': '6-12 meses',
  explorando: 'Explorando sin urgencia',
}

function formatPhoneForWhatsApp(phone: string): string {
  const cleaned = phone.replace(/\D/g, '')
  if (cleaned.startsWith('34')) {
    return `whatsapp:+${cleaned}`
  }
  if (cleaned.startsWith('+34')) {
    return `whatsapp:${cleaned}`
  }
  return `whatsapp:+34${cleaned}`
}

export async function sendLeadNotification(params: WhatsAppMessageParams): Promise<{ success: boolean; messageSid?: string; error?: string }> {
  if (!client || !whatsappFrom) {
    return { success: false, error: 'WhatsApp no configurado (falta TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN o TWILIO_WHATSAPP_FROM)' }
  }

  const to = formatPhoneForWhatsApp(params.to)
  const propertyLabel = PROPERTY_TYPE_LABELS[params.propertyType] || params.propertyType
  const timelineLabel = TIMELINE_LABELS[params.timeline] || params.timeline

  const body = `🔥 *LEAD CALIENTE - ${params.leadName}*
Score: ${params.qualificationScore}/100

📋 *Detalles:*
• Tipo: ${propertyLabel}
• Presupuesto: ${params.budgetRange}
• Zonas: ${params.preferredZones}
• Timeline: ${timelineLabel}

✅ Lead cualificado como HOT. ¿Agendamos cita?`

  try {
    const message = await client.messages.create({
      from: whatsappFrom,
      to,
      body,
    })
    return { success: true, messageSid: message.sid }
  } catch (error) {
    console.error('Error enviando WhatsApp:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

export async function sendAppointmentBookingMessage(params: AppointmentBookingParams): Promise<{ success: boolean; messageSid?: string; error?: string }> {
  if (!client || !whatsappFrom) {
    return { success: false, error: 'WhatsApp no configurado' }
  }

  const to = formatPhoneForWhatsApp(params.to)
  const slotsText = params.availableSlots.map((slot, i) => `${i + 1}. ${slot}`).join('\n')

  const body = `📅 *CITA DISPONIBLE - ${params.agencyName}*

Hola ${params.leadName}, tenemos huecos para tu visita con ${params.agentName}:

${slotsText}

Responde con el número de tu opción preferida o "OTRO" para proponer otra hora.

📞 Contacto directo: ${params.agentPhone}`

  try {
    const message = await client.messages.create({
      from: whatsappFrom,
      to,
      body,
    })
    return { success: true, messageSid: message.sid }
  } catch (error) {
    console.error('Error enviando cita WhatsApp:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

export async function sendAppointmentConfirmed(
  to: string,
  leadName: string,
  agencyName: string,
  agentName: string,
  dateTime: string,
  address: string
): Promise<{ success: boolean; messageSid?: string; error?: string }> {
  if (!client || !whatsappFrom) {
    return { success: false, error: 'WhatsApp no configurado' }
  }

  const formattedTo = formatPhoneForWhatsApp(to)

  const body = `✅ *CITA CONFIRMADA - ${agencyName}*

Hola ${leadName}, tu cita está confirmada:

📅 ${dateTime}
👤 Agente: ${agentName}
📍 ${address}

Te esperamos. Si necesitas cambiar algo, responde a este mensaje o llama al ${agentName}.`

  try {
    const message = await client.messages.create({
      from: whatsappFrom,
      to: formattedTo,
      body,
    })
    return { success: true, messageSid: message.sid }
  } catch (error) {
    console.error('Error confirmando cita:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

export async function sendAppointmentReminder(
  to: string,
  leadName: string,
  agencyName: string,
  dateTime: string,
  agentName: string
): Promise<{ success: boolean; messageSid?: string; error?: string }> {
  if (!client || !whatsappFrom) {
    return { success: false, error: 'WhatsApp no configurado' }
  }

  const formattedTo = formatPhoneForWhatsApp(to)

  const body = `⏰ *RECORDATORIO - ${agencyName}*

Hola ${leadName}, tu cita es mañana:

📅 ${dateTime}
👤 ${agentName}

¡Te esperamos!`

  try {
    const message = await client.messages.create({
      from: whatsappFrom,
      to: formattedTo,
      body,
    })
    return { success: true, messageSid: message.sid }
  } catch (error) {
    console.error('Error enviando recordatorio:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

export function isWhatsAppConfigured(): boolean {
  return !!(client && whatsappFrom)
}