'use client'

import { useState, FormEvent } from 'react'

interface FormData {
  name: string
  phone: string
  email: string
  property_type: string
  budget_min: string
  budget_max: string
  preferred_zones: string[]
  timeline: string
}

interface QualificationResult {
  success: boolean
  lead_id?: string
  qualification_score?: number
  qualification_tier?: 'hot' | 'warm' | 'cold'
  qualification_details?: {
    property_type_score: number
    budget_score: number
    zones_score: number
    timeline_score: number
    overall_reasoning: string
  }
  error?: string
}

const PROPERTY_TYPES = [
  { value: 'piso', label: 'Piso' },
  { value: 'casa', label: 'Casa/Chalet' },
  { value: 'local', label: 'Local comercial' },
  { value: 'terreno', label: 'Terreno' },
  { value: 'otro', label: 'Otro' },
]

const TIMELINES = [
  { value: 'inmediato', label: 'Inmediato (esta semana)' },
  { value: '1-3_meses', label: '1-3 meses' },
  { value: '3-6_meses', label: '3-6 meses' },
  { value: '6-12_meses', label: '6-12 meses' },
  { value: 'explorando', label: 'Explorando sin urgencia' },
]

const ZONES = [
  // Zonas prime Santander
  'Santander Centro',
  'El Sardinero',
  'Puerto Chico',
  'Castilla-Hermida',
  // Costa premium
  'Somo',
  'Pedreña',
  'Liencres',
  // Zonas consolidadas Santander
  'Cueto',
  'Monte',
  'San Román',
  // Municipios dormitorio premium
  'Astillero',
  'Camargo',
  'Piélagos',
  // Resto con buena conexión
  'Torrelavega',
  'Los Corrales de Buelna',
  'Medio Cudeyo',
  // Zonas rurales vacacionales
  'Valdáliga',
  'Udías',
  'Alfoz de Lloredo',
]

const TIER_LABELS: Record<string, { label: string; color: string; description: string }> = {
  hot: {
    label: 'LEAD CALIENTE 🔥',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    description: '¡Este lead está listo para cita inmediata! Contactaremos por WhatsApp en breve.',
  },
  warm: {
    label: 'LEAD TEMPLADO 🌤️',
    color: 'bg-amber-100 text-amber-800 border-amber-200',
    description: 'Buen potencial. Requiere nurturing y seguimiento en 2-4 semanas.',
  },
  cold: {
    label: 'LEAD FRÍO ❄️',
    color: 'bg-slate-100 text-slate-800 border-slate-200',
    description: 'Para base de datos y newsletter. Poco potencial de conversión inmediata.',
  },
}

export default function LandingPage() {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    phone: '',
    email: '',
    property_type: '',
    budget_min: '',
    budget_max: '',
    preferred_zones: [],
    timeline: '',
  })
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [result, setResult] = useState<QualificationResult | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const validateField = (name: keyof FormData, value: string | string[]): string | null => {
    switch (name) {
      case 'name':
        return value.trim().length < 2 ? 'El nombre debe tener al menos 2 caracteres' : null
      case 'phone':
        return !/^[\d\s+()-]{9,}$/.test(value as string) ? 'Introduce un teléfono válido' : null
      case 'email':
        return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value as string) ? 'Introduce un email válido' : null
      case 'property_type':
        return !value ? 'Selecciona un tipo de propiedad' : null
      case 'budget_min':
        return !value || Number(value) < 0 ? 'Presupuesto mínimo requerido' : null
      case 'budget_max':
        return !value || Number(value) < 0 ? 'Presupuesto máximo requerido' : null
      case 'preferred_zones':
        return (value as string[]).length === 0 ? 'Selecciona al menos una zona' : null
      case 'timeline':
        return !value ? 'Selecciona un plazo' : null
      default:
        return null
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    if (type === 'checkbox') {
      const checkbox = e.target as HTMLInputElement
      const zones = formData.preferred_zones
      const newZones = checkbox.checked
        ? [...zones, value]
        : zones.filter((z) => z !== value)
      setFormData((prev) => ({ ...prev, preferred_zones: newZones }))
      setErrors((prev) => ({ ...prev, preferred_zones: null }))
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }))
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitError(null)

    // Validar todos los campos
    const newErrors: Partial<Record<keyof FormData, string>> = {}
    ;(Object.keys(formData) as Array<keyof FormData>).forEach((key) => {
      const error = validateField(key, formData[key])
      if (error) newErrors[key] = error
    })

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    // Validar presupuesto min < max
    if (Number(formData.budget_min) > Number(formData.budget_max)) {
      setErrors((prev) => ({
        ...prev,
        budget_max: 'El máximo debe ser mayor que el mínimo',
      }))
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch('/api/qualify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          property_type: formData.property_type,
          budget_min: Number(formData.budget_min),
          budget_max: Number(formData.budget_max),
          preferred_zones: formData.preferred_zones,
          timeline: formData.timeline,
        }),
      })

      const data = await response.json()
      setResult(data)

      if (!response.ok) {
        setSubmitError(data.error || 'Error al procesar la solicitud')
      }
    } catch (err) {
      setSubmitError('Error de conexión. Inténtalo de nuevo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      email: '',
      property_type: '',
      budget_min: '',
      budget_max: '',
      preferred_zones: [],
      timeline: '',
    })
    setErrors({})
    setResult(null)
    setSubmitError(null)
  }

  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-50 via-white to-primary-100" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2260%22 height=%2260%22 viewBox=%220 0 60 60%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22none%22 fill-rule=%22evenodd%22%3E%3Cg fill=%22%230ea5e9%22 fill-opacity=%220.03%22%3E%3Cpath d=%22M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-32">
          <div className="text-center max-w-3xl mx-auto animate-fade-in">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-100 text-primary-700 text-sm font-medium mb-6 animate-slide-up">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500" />
              </span>
              Especializado en mercado inmobiliario de Cantabria
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 tracking-tight mb-6 animate-slide-up delay-100">
              Captura y cualifica leads inmobiliarios
              <br />
              <span className="text-primary-600">con IA</span>
            </h1>

            <p className="text-lg sm:text-xl text-slate-600 mb-8 animate-slide-up delay-200 max-w-2xl mx-auto">
              Formulario inteligente que cualifica automáticamente cada lead usando IA.
              Solo los leads calientes (HOT) activan citas por WhatsApp Business. Ahorra tiempo,
              cierra más ventas.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up delay-300">
              <a href="#formulario" className="btn-primary text-lg px-8 py-4">
                Empezar ahora
              </a>
              <button
                onClick={resetForm}
                className="btn-secondary text-lg px-8 py-4"
                disabled={!result}
              >
                Nueva consulta
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Form Section */}
      <section id="formulario" className="py-16 sm:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto">
            <div className="card animate-fade-in">
              <div className="text-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
                  ¿Qué buscas en Cantabria?
                </h2>
                <p className="text-slate-600">
                  Completa el formulario y nuestra IA cualificará tu solicitud al instante
                </p>
              </div>

              {submitError && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm animate-slide-up">
                  {submitError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                {/* Nombre */}
                <div>
                  <label htmlFor="name" className="label-field">
                    Nombre completo <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className={`input-field ${errors.name ? 'border-red-500 focus:ring-red-500' : ''}`}
                    placeholder="Juan Pérez García"
                    disabled={isSubmitting}
                    autoComplete="name"
                  />
                  {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
                </div>

                {/* Teléfono y Email en grid */}
                <div className="grid sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="phone" className="label-field">
                      Teléfono <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className={`input-field ${errors.phone ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="+34 600 123 456"
                      disabled={isSubmitting}
                      autoComplete="tel"
                    />
                    {errors.phone && <p className="mt-1 text-sm text-red-600">{errors.phone}</p>}
                  </div>
                  <div>
                    <label htmlFor="email" className="label-field">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className={`input-field ${errors.email ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="juan@ejemplo.com"
                      disabled={isSubmitting}
                      autoComplete="email"
                    />
                    {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
                  </div>
                </div>

                {/* Tipo de propiedad */}
                <div>
                  <label htmlFor="property_type" className="label-field">
                    Tipo de propiedad <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="property_type"
                    name="property_type"
                    value={formData.property_type}
                    onChange={handleChange}
                    className={`input-field ${errors.property_type ? 'border-red-500 focus:ring-red-500' : ''}`}
                    disabled={isSubmitting}
                  >
                    <option value="">Selecciona una opción</option>
                    {PROPERTY_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                  {errors.property_type && <p className="mt-1 text-sm text-red-600">{errors.property_type}</p>}
                </div>

                {/* Presupuesto */}
                <div className="grid sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="budget_min" className="label-field">
                      Presupuesto mínimo (€) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      id="budget_min"
                      name="budget_min"
                      value={formData.budget_min}
                      onChange={handleChange}
                      className={`input-field ${errors.budget_min ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="150000"
                      min="0"
                      step="5000"
                      disabled={isSubmitting}
                    />
                    {errors.budget_min && <p className="mt-1 text-sm text-red-600">{errors.budget_min}</p>}
                  </div>
                  <div>
                    <label htmlFor="budget_max" className="label-field">
                      Presupuesto máximo (€) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      id="budget_max"
                      name="budget_max"
                      value={formData.budget_max}
                      onChange={handleChange}
                      className={`input-field ${errors.budget_max ? 'border-red-500 focus:ring-red-500' : ''}`}
                      placeholder="300000"
                      min="0"
                      step="5000"
                      disabled={isSubmitting}
                    />
                    {errors.budget_max && <p className="mt-1 text-sm text-red-600">{errors.budget_max}</p>}
                  </div>
                </div>

                {/* Zonas preferidas */}
                <div>
                  <label className="label-field">
                    Zonas preferidas <span className="text-red-500">*</span>
                    <span className="text-slate-500 font-normal ml-2 text-sm">(múltiples)</span>
                  </label>
                  <div className="flex flex-wrap gap-2 mt-1.5">
                    {ZONES.map((zone) => (
                      <label
                        key={zone}
                        className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm cursor-pointer transition-all duration-200 border-2 ${
                          formData.preferred_zones.includes(zone)
                            ? 'bg-primary-100 border-primary-500 text-primary-700'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-primary-300 hover:bg-primary-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          value={zone}
                          checked={formData.preferred_zones.includes(zone)}
                          onChange={handleChange}
                          className="sr-only peer"
                        />
                        <span className="peer-checked:hidden">{zone}</span>
                        <span className="peer-checked:inline-flex items-center gap-1">
                          {zone}
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </span>
                      </label>
                    ))}
                  </div>
                  {errors.preferred_zones && <p className="mt-1 text-sm text-red-600">{errors.preferred_zones}</p>}
                  <p className="mt-2 text-xs text-slate-500">
                    Selecciona todas las zonas que te interesen. Incluye zonas prime (Santander Centro, El Sardinero, Somo, Pedreña),
                    municipios dormitorio (Astillero, Camargo, Piélagos) y más.
                  </p>
                </div>

                {/* Timeline */}
                <div>
                  <label htmlFor="timeline" className="label-field">
                    Plazo para comprar/alquilar <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="timeline"
                    name="timeline"
                    value={formData.timeline}
                    onChange={handleChange}
                    className={`input-field ${errors.timeline ? 'border-red-500 focus:ring-red-500' : ''}`}
                    disabled={isSubmitting}
                  >
                    <option value="">Selecciona una opción</option>
                    {TIMELINES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  {errors.timeline && <p className="mt-1 text-sm text-red-600">{errors.timeline}</p>}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary w-full py-4 text-lg mt-2"
                >
                  {isSubmitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Analizando con IA...
                    </span>
                  ) : (
                    'Cualificar mi solicitud'
                  )}
                </button>

                <p className="text-center text-xs text-slate-500">
                  Al enviar, aceptas nuestra política de privacidad. Tus datos se usan solo para cualificación y contacto inmobiliario.
                </p>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Result Section */}
      {result && (
        <section className="py-16 bg-slate-50 animate-fade-in">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
              <div className={`card ${result.qualification_tier === 'hot' ? 'border-2 border-emerald-400' : ''}`}>
                {/* Tier Badge */}
                <div className="text-center mb-8">
                  <div className={`inline-flex items-center gap-3 px-6 py-3 rounded-full border ${TIER_LABELS[result.qualification_tier || 'cold'].color} animate-slide-up`}>
                    <span className="text-xl font-bold">{TIER_LABELS[result.qualification_tier || 'cold'].label}</span>
                    {result.qualification_score !== undefined && (
                      <span className="bg-white/50 px-3 py-1 rounded-full text-sm font-mono">
                        Score: {result.qualification_score}/100
                      </span>
                    )}
                  </div>
                  <p className="mt-4 text-slate-600">{TIER_LABELS[result.qualification_tier || 'cold'].description}</p>
                </div>

                {/* Score Breakdown */}
                {result.qualification_details && (
                  <div className="grid grid-cols-2 gap-4 mb-8 animate-slide-up delay-100">
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Tipo propiedad</p>
                      <p className="text-2xl font-bold text-slate-900">{result.qualification_details.property_type_score}/25</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Presupuesto</p>
                      <p className="text-2xl font-bold text-slate-900">{result.qualification_details.budget_score}/25</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Zonas</p>
                      <p className="text-2xl font-bold text-slate-900">{result.qualification_details.zones_score}/25</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Timeline</p>
                      <p className="text-2xl font-bold text-slate-900">{result.qualification_details.timeline_score}/25</p>
                    </div>
                  </div>
                )}

                {/* Reasoning */}
                {result.qualification_details?.overall_reasoning && (
                  <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg mb-8 animate-slide-up delay-200">
                    <p className="text-sm font-medium text-primary-800 mb-1">Análisis de la IA:</p>
                    <p className="text-sm text-primary-700">{result.qualification_details.overall_reasoning}</p>
                  </div>
                )}

                {/* Next Steps */}
                <div className="space-y-3 animate-slide-up delay-300">
                  {result.qualification_tier === 'hot' && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
                      <p className="font-medium text-emerald-800 flex items-center gap-2">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        ¡Lead caliente detectado! Recibirás un WhatsApp en breve para agendar cita con una agencia.
                      </p>
                    </div>
                  )}
                  {result.qualification_tier === 'warm' && (
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                      <p className="font-medium text-amber-800 flex items-center gap-2">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                        Tu perfil tiene potencial. Te contactaremos en las próximas 2-4 semanas para seguimiento.
                      </p>
                    </div>
                  )}
                  {result.qualification_tier === 'cold' && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="font-medium text-slate-800 flex items-center gap-2">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                        Guardaremos tu solicitud en nuestra base de datos y te incluiremos en nuestra newsletter inmobiliaria.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  onClick={resetForm}
                  className="btn-secondary w-full mt-6"
                >
                  Nueva consulta
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Features Section */}
      <section className="py-16 sm:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 animate-fade-in">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              ¿Por qué funciona?
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Automatización inteligente diseñada para el mercado inmobiliario de Cantabria
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                ),
                title: 'Cualificación instantánea',
                desc: 'IA analiza 4 criterios en segundos: tipo propiedad, presupuesto, zonas y timeline. Score 0-100 automático.'
              },
              {
                icon: (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                ),
                title: 'WhatsApp Business API',
                desc: 'Solo leads HOT disparan cita por WhatsApp. Integración nativa con Twilio, plantillas aprobadas, tracking de entrega.'
              },
              {
                icon: (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ),
                title: 'Base de datos Supabase',
                desc: 'PostgreSQL gestionado. Leads, scores, tiers, detalles de cualificación, estado WhatsApp y citas. Todo trazable.'
              },
            ].map((feature, i) => (
              <div key={i} className="card text-center animate-slide-up" style={{ animationDelay: `${i * 100}ms` }}>
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary-100 text-primary-600 mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">{feature.title}</h3>
                <p className="text-slate-600">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Zones Reference */}
      <section className="py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto">
            <div className="card">
              <h3 className="text-lg font-semibold text-slate-900 mb-4 text-center">
                Zonas de Cantabria por prioridad (referencia)
              </h3>
              <div className="space-y-4 text-sm">
                <div>
                  <p className="font-medium text-emerald-700 mb-1">🟢 Prime (25 pts):</p>
                  <p className="text-slate-600">Santander Centro, El Sardinero, Puerto Chico, Castilla-Hermida, Somo, Pedreña, Liencres</p>
                </div>
                <div>
                  <p className="font-medium text-primary-700 mb-1">🔵 Consolidada (20 pts):</p>
                  <p className="text-slate-600">Cueto, Monte, San Román, Astillero, Camargo, Piélagos</p>
                </div>
                <div>
                  <p className="font-medium text-amber-700 mb-1">🟡 Buena conexión (15 pts):</p>
                  <p className="text-slate-600">Resto Santander, Torrelavega, Los Corrales, Medio Cudeyo</p>
                </div>
                <div>
                  <p className="font-medium text-orange-700 mb-1">🟠 Vacacional (10 pts):</p>
                  <p className="text-slate-600">Valdáliga, Udías, Alfoz de Lloredo</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-slate-400 text-sm">
            Lead Captator MVP — Cualificación inteligente para inmobiliarias de Cantabria
          </p>
          <p className="text-slate-500 text-xs mt-2">
            Powered by Anthropic Claude • Twilio WhatsApp • Supabase
          </p>
        </div>
      </footer>
    </main>
  )
}