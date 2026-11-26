import React, { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import petalOpsLogoUrl from '../img/logo.png'
import {
  Bike,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  Clock3,
  FileText,
  Flower2,
  History,
  Eye,
  EyeOff,
  LayoutList,
  LockKeyhole,
  LogOut,
  MapPin,
  MessageSquare,
  Menu,
  Navigation,
  Package,
  Phone,
  Radio,
  RefreshCw,
  Settings,
  ShieldCheck,
  GripVertical,
  Hand,
  Search,
  User,
  ArrowLeft,
} from 'lucide-react'
import './styles.css'

const LOCAL_API_URL = import.meta.env.VITE_API_LOCAL_BASE_URL || 'http://127.0.0.1:8000/api/v1'
const PRODUCTION_API_URL = import.meta.env.VITE_API_PRODUCTION_BASE_URL || 'https://domicilios-708265049038.us-central1.run.app/api/v1'
const API_TARGET = import.meta.env.VITE_API_TARGET === 'local' ? 'local' : 'production'
const API_URL = import.meta.env.VITE_API_BASE_URL || (API_TARGET === 'local' ? LOCAL_API_URL : PRODUCTION_API_URL)
const APP_LOGO_URL = petalOpsLogoUrl
const SESSION_KEY = 'domiapp.session'
const TENANT_KEY = 'tenant'
const EMPRESA_ID_KEY = 'empresa_id'
const SUCURSAL_ID_KEY = 'sucursal_id'
const TOKEN_KEY = 'token'
const LOGIN_TIMEOUT_MS = 20000
const PEDIDOS_PAGE_SIZE = 100
const PEDIDOS_MAX_PAGES = 10
const SESSION_EXPIRED_MESSAGE = 'Tu sesion expiro. Inicia sesion nuevamente para continuar.'

type DeliveryStepKey = 'asignado' | 'en_ruta' | 'entregado'
type HistorialPeriodo = 'hoy' | 'semana' | 'mes' | 'anio' | 'todos'
type NovedadEstado = 'abierta' | 'resuelta' | 'cancelada' | 'todas'
type HistorialStatusFilter = 'todos' | 'entregado' | 'con_novedad' | 'cancelado' | 'reasignado'
type ResolveNovedadAction = 'entregar' | 'reintentar' | 'devolver'
type OrdersKpiFilter = 'disponibles' | 'asignados' | 'en_ruta' | 'entregados' | null
type VisualOrderStatus = 'disponible' | 'por_recoger' | 'en_camino' | 'entregado'

interface TenantInfo {
  empresa_id?: number | null
  nombre?: string | null
  nombre_comercial?: string | null
  nombre_empresa?: string | null
  razon_social?: string | null
  slug?: string | null
  logo_url?: string | null
}

const NOVEDAD_OPTIONS = [
  { label: 'Cliente no disponible', value: 'cliente_no_disponible' },
  { label: 'Dirección incorrecta', value: 'direccion_incorrecta' },
  { label: 'Rehusado por el cliente', value: 'rechazado_por_cliente' },
  { label: 'Arreglo dañado', value: 'arreglo_danado' },
  { label: 'Otra novedad', value: 'otra_novedad' }
]

interface Domiciliario {
  id_empleado: number
  empresa_id: number
  sucursal_id: number | null
  nombre_empleado: string
  usuario: string | null
  email: string | null
  cargo: string
  tipo?: string | null
  tipo_domiciliario?: string | null
  es_externo?: boolean | null
  foto_url?: string | null
  tenant?: TenantInfo | null
}

interface AuthSession {
  access_token: string
  token_type: string
  domiciliario: Domiciliario
}

class AuthExpiredError extends Error {
  constructor(message = SESSION_EXPIRED_MESSAGE) {
    super(message)
    this.name = 'AuthExpiredError'
  }
}

type ProfilePhotoResponse = {
  foto_url?: string | null
  fotoUrl?: string | null
  url?: string | null
  cloudfront_url?: string | null
  cloudFrontUrl?: string | null
  empleado?: Partial<Domiciliario> | null
  domiciliario?: Partial<Domiciliario> | null
  data?: ProfilePhotoResponse | null
  perfil?: ProfilePhotoResponse | null
}

interface PedidoDisponible {
  numero_pedido: number | null
  cliente?: string | null
  destinatario: string
  telefono_destinatario: string
  arreglo: string
  imagen_arreglo?: string | null
  imagenes_arreglo?: string[]
  direccion: string
  barrio: string
  zona: string
  hora_entrega: string
  fecha_entrega: string
  fecha_entrega_programada?: string | null
  fecha_programada?: string | null
  estado_entrega?: string | null
  asignado_en?: string | null
  hora_asignado?: string | null
  fechaasignacion?: string | null
  fecha_asignacion?: string | null
  hora_asignacion?: string | null
  en_ruta_en?: string | null
  hora_en_ruta?: string | null
  fecha_inicio_entrega?: string | null
  entregado_en?: string | null
  hora_entregado?: string | null
  fecha_entrega_real?: string | null
  fechaentrega?: string | null
  hora_entrega_real?: string | null
  tipo_novedad?: string | null
  motivo_no_entregado?: string | null
  motivonoentregado?: string | null
  descripcion_novedad?: string | null
  descripcion?: string | null
  observaciones?: string | null
  evidencia_foto_url?: string | null
  evidenciafotourl?: string | null
}

type PedidoEstadoUpdate = Partial<PedidoDisponible> & {
  estado?: string | null
  nombre_cliente?: string | null
  telefono?: string | null
  telefono_cliente?: string | null
  direccion_entrega?: string | null
}

type PedidoHistorial = {
  numero_pedido: number | null
  cliente: string | null
  destinatario: string | null
  telefono_destinatario: string | null
  arreglo: string | null
  imagen_arreglo: string | null
  imagenes_arreglo: string[]
  direccion: string | null
  barrio: string | null
  fecha_asignacion: string | null
  fecha_entrega: string | null
  fecha_entrega_programada?: string | null
  fecha_programada?: string | null
  fecha_entrega_real?: string | null
  fechaentrega?: string | null
  entregado_en?: string | null
  hora_entrega?: string | null
  hora_asignado: string | null
  hora_entregado: string | null
  estado_final: 'entregado' | 'con_novedad' | 'cancelado' | 'reasignado' | string
  novedad: string | null
  novedades: {
    accion: string | null
    estado_anterior: string | null
    estado_nuevo: string | null
    detalle: string | null
    registrada_en: string | null
  }[]
  evidencia_entrega_url: string | null
  evidencia_firma_url: string | null
  firma_nombre?: string | null
  firma_documento?: string | null
  observaciones: string | null
}

type Novedad = {
  id_novedad: number
  numero_pedido: number | null
  cliente: string | null
  destinatario: string | null
  telefono_destinatario: string | null
  arreglo: string | null
  imagen_arreglo: string | null
  imagenes_arreglo: string[]
  direccion: string | null
  barrio: string | null
  zona: string | null
  tipo_novedad: string | null
  descripcion: string | null
  motivo: string | null
  evidencia_foto_url: string | null
  estado_novedad: 'abierta' | 'resuelta' | 'cancelada'
  estado_pedido: string | null
  reportada_en: string | null
  resuelta_en: string | null
  puede_reintentar: boolean
  puede_contactar_cliente: boolean
}

const HISTORIAL_FILTROS: { label: string; value: HistorialPeriodo }[] = [
  { label: 'Hoy', value: 'hoy' },
  { label: 'Esta semana', value: 'semana' },
  { label: 'Este mes', value: 'mes' },
  { label: 'Todos', value: 'todos' }
]

const HISTORIAL_ESTADO_LABEL: Record<string, string> = {
  entregado: 'Entregado',
  con_novedad: 'Con novedad',
  cancelado: 'Cancelado',
  reasignado: 'Reasignado'
}

const NOVEDAD_ESTADO_FILTROS: { label: string; value: NovedadEstado }[] = [
  { label: 'Abiertas', value: 'abierta' },
  { label: 'Resueltas', value: 'resuelta' },
  { label: 'Canceladas', value: 'cancelada' },
  { label: 'Todas', value: 'todas' }
]

const NOVEDAD_PERIODO_FILTROS: { label: string; value: HistorialPeriodo }[] = [
  { label: 'Hoy', value: 'hoy' },
  { label: 'Esta semana', value: 'semana' },
  { label: 'Este mes', value: 'mes' }
]

const RESOLVE_NOVEDAD_ACTIONS: {
  value: ResolveNovedadAction
  label: string
  description: string
  solucion: string
  nuevo_estado_pedido: 'entregado' | 'asignado' | 'pendiente'
}[] = [
  {
    value: 'entregar',
    label: 'Entregar pedido',
    description: 'Cierra la novedad y marca el pedido como entregado.',
    solucion: 'Pedido entregado después de resolver la novedad',
    nuevo_estado_pedido: 'entregado'
  },
  {
    value: 'reintentar',
    label: 'Reintentar entrega',
    description: 'El pedido vuelve a Mis entregas para continuar la entrega.',
    solucion: 'Cliente contactado, se reintentará la entrega',
    nuevo_estado_pedido: 'asignado'
  },
  {
    value: 'devolver',
    label: 'Devolver a disponibles',
    description: 'El pedido vuelve a la bolsa de pedidos disponibles.',
    solucion: 'No fue posible entregar, se devuelve a disponibles',
    nuevo_estado_pedido: 'pendiente'
  }
]

function phoneHref(value?: string | null) {
  const phone = String(value ?? '').trim().replace(/[\s().-]/g, '')
  return /^\+?\d{7,15}$/.test(phone) ? `tel:${phone}` : undefined
}

function CallClient({ phone, className, showNumber = false, iconOnly = false }: {
  phone?: string | null
  className?: string
  showNumber?: boolean
  iconOnly?: boolean
}) {
  const href = phoneHref(phone)
  if (!href) {
    return <span className={className} aria-label="Sin teléfono disponible" title="Sin teléfono disponible"><Phone size={15} />{iconOnly ? null : 'Sin teléfono disponible'}</span>
  }
  return (
    <a
      className={className}
      href={href}
      aria-label={`Llamar al cliente: ${phone}`}
      title={`Llamar al cliente: ${phone}`}
      onClick={(event) => event.stopPropagation()}
    >
      <Phone size={15} />
      {iconOnly ? null : showNumber ? phone : 'Llamar al cliente'}
    </a>
  )
}

function useDebouncedSearch(value: string) {
  const [query, setQuery] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(value), 300)
    return () => window.clearTimeout(timer)
  }, [value])
  return query
}

async function loginDomiciliario(usuario: string, password: string) {
  const abortController = new AbortController()
  const timeoutId = window.setTimeout(() => abortController.abort(), LOGIN_TIMEOUT_MS)

  const response = await fetch(`${API_URL}/auth/domiciliarios/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    signal: abortController.signal,
    body: JSON.stringify({
      usuario,
      password
    })
  }).finally(() => window.clearTimeout(timeoutId))

  if (!response.ok) {
    throw new Error('Usuario o contraseña inválidos')
  }

  const session = await response.json() as AuthSession
  return normalizeAuthSession(session)
}

function normalizeAuthSession(session: AuthSession): AuthSession {
  return {
    ...session,
    domiciliario: {
      ...session.domiciliario,
      es_externo: session.domiciliario.es_externo === true
    }
  }
}

async function subirFotoPerfil(token: string, file: File) {
  const formData = new FormData()
  formData.append('foto', file)

  const response = await fetch(`${API_URL}/auth/domiciliarios/me/foto`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  })

  const data = await response.json().catch(() => null)

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error(data?.detail || 'No fue posible actualizar la foto de perfil')
  }

  return data as ProfilePhotoResponse
}

function extractProfilePhotoUrl(data: ProfilePhotoResponse | null) {
  if (!data) return null

  return data.foto_url ||
    data.fotoUrl ||
    data.url ||
    data.cloudfront_url ||
    data.cloudFrontUrl ||
    data.empleado?.foto_url ||
    data.domiciliario?.foto_url ||
    extractProfilePhotoUrl(data.data || null) ||
    extractProfilePhotoUrl(data.perfil || null)
}

function normalizePedidosResponse(data: unknown) {
  if (Array.isArray(data)) return data as PedidoDisponible[]
  if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)) {
    return (data as { items: PedidoDisponible[] }).items
  }
  if (data && typeof data === 'object' && Array.isArray((data as { pedidos?: unknown }).pedidos)) {
    return (data as { pedidos: PedidoDisponible[] }).pedidos
  }

  return []
}

function normalizeHistorialResponse(data: unknown) {
  if (Array.isArray(data)) return data as PedidoHistorial[]
  if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)) {
    return (data as { items: PedidoHistorial[] }).items
  }
  if (data && typeof data === 'object' && Array.isArray((data as { historial?: unknown }).historial)) {
    return (data as { historial: PedidoHistorial[] }).historial
  }
  if (data && typeof data === 'object' && Array.isArray((data as { pedidos?: unknown }).pedidos)) {
    return (data as { pedidos: PedidoHistorial[] }).pedidos
  }

  return []
}

function normalizeNovedadesResponse(data: unknown) {
  if (Array.isArray(data)) return data as Novedad[]
  if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)) {
    return (data as { items: Novedad[] }).items
  }
  if (data && typeof data === 'object' && Array.isArray((data as { novedades?: unknown }).novedades)) {
    return (data as { novedades: Novedad[] }).novedades
  }
  if (data && typeof data === 'object' && Array.isArray((data as { data?: unknown }).data)) {
    return (data as { data: Novedad[] }).data
  }

  return []
}

function pedidosQueryParams(
  fechaEntrega: string,
  empresaId?: number,
  sucursalId?: number | null,
  limit = PEDIDOS_PAGE_SIZE,
  offset = 0
) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset)
  })

  if (empresaId) {
    params.set('empresa_id', String(empresaId))
  }

  if (sucursalId) {
    params.set('sucursal_id', String(sucursalId))
  }

  if (fechaEntrega !== todayInputValue()) {
    params.set('fecha', fechaEntrega)
  }

  return params
}

async function getPedidosDisponibles(fechaEntrega: string, empresaId: number, sucursalId?: number | null) {
  const pedidos: PedidoDisponible[] = []

  for (let page = 0; page < PEDIDOS_MAX_PAGES; page += 1) {
    const params = pedidosQueryParams(fechaEntrega, empresaId, sucursalId, PEDIDOS_PAGE_SIZE, page * PEDIDOS_PAGE_SIZE)
    const response = await fetch(`${API_URL}/pedidos/disponibles?${params}`)

    if (!response.ok) {
      throw new Error('No se pudieron cargar los pedidos disponibles')
    }

    const data = await response.json()
    const pagePedidos = normalizePedidosResponse(data)
    pedidos.push(...pagePedidos)

    if (pagePedidos.length < PEDIDOS_PAGE_SIZE) break
  }

  return pedidos
}

async function getPedidosAsignados(token: string, fechaEntrega: string, empresaId: number, sucursalId?: number | null) {
  const params = pedidosQueryParams(fechaEntrega, empresaId, sucursalId)

  const response = await fetch(`${API_URL}/pedidos/asignados?${params}`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error('No se pudieron cargar tus pedidos')
  }

  const data = await response.json()
  return normalizePedidosResponse(data)
}

async function getPedidosHistorial(
  token: string,
  periodo: HistorialPeriodo,
  q: string,
  limit = 50,
  offset = 0,
  signal?: AbortSignal
) {
  const params = new URLSearchParams({
    periodo,
    limit: String(limit),
    offset: String(offset)
  })
  const searchValue = q.trim()

  if (searchValue) {
    params.set('q', searchValue)
  }

  const response = await fetch(`${API_URL}/pedidos/historial?${params}`, {
    cache: 'no-store',
    signal,
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error('No se pudo cargar el historial')
  }

  const data = await response.json()
  return normalizeHistorialResponse(data)
}

async function getNovedades(
  token: string,
  estado: NovedadEstado,
  periodo: HistorialPeriodo,
  q: string,
  limit = 50,
  offset = 0,
  signal?: AbortSignal
) {
  const params = new URLSearchParams({
    estado,
    periodo,
    limit: String(limit),
    offset: String(offset)
  })
  const searchValue = q.trim()

  if (searchValue) {
    params.set('q', searchValue)
  }

  const response = await fetch(`${API_URL}/pedidos/novedades?${params}`, {
    signal,
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error('No se pudieron cargar las novedades')
  }

  const data = await response.json()
  return normalizeNovedadesResponse(data)
}

async function resolverNovedad(
  token: string,
  numeroPedido: number,
  idNovedad: number,
  sucursalId: number | null | undefined,
  payload: {
    solucion: string
    observaciones?: string
    nuevo_estado_pedido?: 'entregado' | 'asignado' | 'en_ruta' | 'pendiente'
    evidencia_foto_url?: string
    firma_nombre?: string
    firma_documento?: string
    firma_imagen_url?: string
  }
) {
  const response = await fetch(`${API_URL}/pedidos/${numeroPedido}/novedades/${idNovedad}/resolver${sucursalQueryParam(sucursalId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  })

  const data = await response.json().catch(() => null)

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error(data?.detail || 'No se pudo resolver la novedad')
  }

  return data
}

function sucursalQueryParam(sucursalId?: number | null) {
  return sucursalId ? `?sucursal_id=${encodeURIComponent(String(sucursalId))}` : ''
}

async function asignarmePedido(token: string, numeroPedido: number, sucursalId?: number | null) {
  const response = await fetch(`${API_URL}/pedidos/${numeroPedido}/asignarme${sucursalQueryParam(sucursalId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  })

  const data = await response.json().catch(() => null)

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error(data?.detail || 'No fue posible asignar el pedido')
  }

  return data
}

async function devolverPedido(token: string, numeroPedido: number, sucursalId?: number | null) {
  const response = await fetch(`${API_URL}/pedidos/${numeroPedido}/devolver${sucursalQueryParam(sucursalId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  })

  const data = await response.json().catch(() => null)

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error(data?.detail || 'No fue posible devolver el pedido')
  }

  return data
}

async function iniciarEntrega(token: string, numeroPedido: number, sucursalId?: number | null) {
  const response = await fetch(`${API_URL}/pedidos/${numeroPedido}/iniciar-entrega${sucursalQueryParam(sucursalId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  })

  const data = await response.json().catch(() => null)

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error(data?.detail || 'No fue posible iniciar la entrega')
  }

  return data
}

type DeliveryEvidence = {
  foto: File | null
  firma: Blob | null
  nombre: string
  documento: string
  observaciones: string
}

async function marcarPedidoEntregado(token: string, numeroPedido: number, evidence: DeliveryEvidence, sucursalId?: number | null) {
  const form = new FormData()
  if (evidence.foto) form.append('foto', evidence.foto, evidence.foto.name || 'foto.jpg')
  if (evidence.firma) form.append('firma', evidence.firma, 'firma.png')
  form.append('firma_nombre', evidence.nombre)
  form.append('firma_documento', evidence.documento)
  form.append('observaciones', evidence.observaciones)

  const response = await fetch(`${API_URL}/pedidos/${numeroPedido}/entregar${sucursalQueryParam(sucursalId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: form
  })

  const data = await response.json().catch(() => null)

  ensureAuthenticatedResponse(response)

  if (response.status !== 200) {
    throw new Error(typeof data?.detail === 'string' ? data.detail : 'No se pudo confirmar la entrega')
  }

  return data
}

async function reportarNovedadPedido(
  token: string,
  numeroPedido: number,
  payload: {
    tipo_novedad: string
    descripcion: string
    foto?: File | null
  }
) {
  const formData = new FormData()
  formData.append('tipo_novedad', payload.tipo_novedad)
  formData.append('descripcion', payload.descripcion || '')

  if (payload.foto) {
    formData.append('foto', payload.foto)
  }

  const response = await fetch(`${API_URL}/pedidos/${numeroPedido}/novedad`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  })

  const data = await response.json().catch(() => null)

  ensureAuthenticatedResponse(response)

  if (!response.ok) {
    throw new Error(data?.detail || 'No fue posible guardar la novedad')
  }

  return data
}

function todayInputValue() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

function dateOnly(value?: string | null) {
  return String(value ?? '').slice(0, 10)
}

function formatDateLabel(value: string) {
  if (!value) return ''

  const [year, month, day] = value.split('-')
  return day && month && year ? `${day}/${month}/${year}` : value
}

function formatDateControl(value: string) {
  if (!value) return ''

  const [year, month, day] = value.split('-')
  return day && month && year ? `${day}-${month}-${year}` : value
}

function dateFromInputValue(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return null

  return new Date(year, month - 1, day)
}

function formatNaturalDate(value: string, includeWeekday = true) {
  const date = dateFromInputValue(value)
  if (!date) return value

  return date.toLocaleDateString('es-CO', {
    weekday: includeWeekday ? 'long' : undefined,
    day: 'numeric',
    month: 'long'
  })
}

function formatCompactDate(value: string) {
  if (!value) return ''
  if (value === todayInputValue()) return `Hoy, ${formatNaturalDate(value, false)}`

  return formatNaturalDate(value, false)
}

function formatTimeLabel(value?: string | null) {
  if (!value) return null

  const normalized = String(value).trim()
  const timeMatch = normalized.match(/(\d{1,2}):(\d{2})/)
  if (timeMatch) return `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`

  const parsedDate = new Date(normalized)
  if (Number.isNaN(parsedDate.getTime())) return null

  return parsedDate.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
}

function formatDateTimeLabel(value?: string | null) {
  if (!value) return null

  const normalized = String(value).trim()
  if (!normalized || !/\d{4}-\d{2}-\d{2}/.test(normalized)) return null

  const dateLabel = formatDateLabel(dateOnly(normalized))
  const timeLabel = formatTimeLabel(normalized)
  if (!dateLabel || !timeLabel) return null

  return `${dateLabel}\n${timeLabel}`
}

function currentTimeLabel() {
  return new Date().toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
}

function isPlaceholderEventTime(value?: string | null) {
  const formattedTime = formatTimeLabel(value)
  return !formattedTime || formattedTime === '00:00'
}

function eventTimeLabel(...values: Array<string | null | undefined>) {
  for (const value of values) {
    const formattedTime = formatTimeLabel(value)
    if (formattedTime && formattedTime !== '00:00') return formattedTime
  }

  return null
}

function eventDateTimeLabel(...values: Array<string | null | undefined>) {
  for (const value of values) {
    const formattedDateTime = formatDateTimeLabel(value)
    if (formattedDateTime && !formattedDateTime.endsWith('\n00:00')) return formattedDateTime
  }

  return eventTimeLabel(...values)
}

function deliveryOrderValue(pedido: PedidoDisponible) {
  const normalizedTime = String(pedido.hora_entrega ?? '').trim()
  const [hours = '99', minutes = '99'] = normalizedTime.split(':')
  const parsedHours = Number.parseInt(hours, 10)
  const parsedMinutes = Number.parseInt(minutes, 10)

  return (Number.isFinite(parsedHours) ? parsedHours : 99) * 60 + (Number.isFinite(parsedMinutes) ? parsedMinutes : 99)
}

function pedidoRouteKey(pedido: PedidoDisponible) {
  return String(pedido.numero_pedido ?? `${pedido.destinatario}-${pedido.direccion}-${pedido.fecha_entrega}`)
}

function normalizedRoleValue(value?: string | null) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function isDomiciliarioExterno(domiciliario: Domiciliario) {
  if (domiciliario.es_externo != null) {
    return domiciliario.es_externo === true
  }

  const cargo = normalizedRoleValue(domiciliario.cargo)
  const tipo = normalizedRoleValue(domiciliario.tipo || domiciliario.tipo_domiciliario)

  return cargo.includes('externo') ||
    tipo.includes('externo')
}

function normalizedDeliveryStatus(value?: string | null) {
  const normalized = String(value ?? '').toLowerCase()

  if (normalized.includes('no_entregado') || normalized.includes('no entreg')) return 'no_entregado'
  if (normalized.includes('cancel')) return 'cancelado'
  if (normalized.includes('entreg')) return 'entregado'
  if (normalized.includes('ruta') || normalized.includes('camino')) return 'en_ruta'
  if (normalized.includes('asign')) return 'asignado'

  return 'pendiente'
}

function normalizedHistorialStatus(value?: string | null): HistorialStatusFilter {
  const normalized = String(value ?? '').toLowerCase().trim().replace(/[\s-]+/g, '_')

  if (normalized.includes('reasign')) return 'reasignado'
  if (normalized.includes('cancel')) return 'cancelado'
  if (normalized.includes('novedad') || normalized.includes('no_entregado')) return 'con_novedad'
  if (normalized.includes('entreg')) return 'entregado'

  return 'entregado'
}

function historialScheduledDate(pedido: PedidoHistorial) {
  return dateOnly(pedido.fecha_entrega_programada || pedido.fecha_programada || pedido.fecha_entrega || '')
}

function historialDeliveredDate(pedido: PedidoHistorial) {
  return dateOnly(pedido.fecha_entrega_real || pedido.entregado_en || pedido.fechaentrega || pedido.fecha_entrega || '')
}

function isHistorialOffSchedule(pedido: PedidoHistorial) {
  const scheduledDate = historialScheduledDate(pedido)
  const deliveredDate = historialDeliveredDate(pedido)

  return Boolean(scheduledDate && deliveredDate && scheduledDate !== deliveredDate)
}

function detailStatusLabel(value?: string | null) {
  const status = normalizedDeliveryStatus(value)

  if (status === 'asignado') return 'Asignado'
  if (status === 'en_ruta') return 'En camino'
  if (status === 'entregado') return 'Entregado'
  if (status === 'no_entregado') return 'No entregado'
  if (status === 'cancelado') return 'Cancelado'

  return 'Pendiente'
}

function visualOrderStatus(value?: string | null): VisualOrderStatus {
  const status = normalizedDeliveryStatus(value)

  if (status === 'entregado') return 'entregado'
  if (status === 'en_ruta') return 'en_camino'
  if (status === 'asignado') return 'por_recoger'

  return 'disponible'
}

function visualStatusLabel(value?: string | null) {
  const status = visualOrderStatus(value)

  if (status === 'por_recoger') return 'Asignado'
  if (status === 'en_camino') return 'En camino'
  if (status === 'entregado') return 'Entregado'

  return 'Disponible'
}

function pluralizePedidos(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`
}

function deliveryStepIndex(value?: string | null) {
  const status = normalizedDeliveryStatus(value)

  if (status === 'entregado') return 2
  if (status === 'en_ruta') return 1

  return 0
}

function deliveryStepState(stepIndex: number, currentIndex: number, status?: string | null) {
  if (normalizedDeliveryStatus(status) === 'entregado' && stepIndex <= currentIndex) return 'done'
  if (stepIndex < currentIndex) return 'done'
  if (stepIndex === currentIndex) return 'active'

  return 'pending'
}

function wazeUrl(address?: string | null) {
  return `https://waze.com/ul?q=${encodeURIComponent(address || '')}&navigate=yes`
}

function novedadTypeLabel(value?: string | null) {
  return NOVEDAD_OPTIONS.find((option) => option.value === value)?.label || value || 'Novedad reportada'
}

function pedidoNovedadInfo(pedido: PedidoDisponible) {
  const tipoNovedad = pedido.tipo_novedad || null
  const motivo = pedido.motivo_no_entregado || pedido.motivonoentregado || novedadTypeLabel(tipoNovedad)
  const descripcion = pedido.descripcion_novedad || pedido.descripcion || pedido.observaciones || null
  const evidenciaFotoUrl = pedido.evidencia_foto_url || pedido.evidenciafotourl || null

  return {
    tipoNovedad,
    motivo,
    descripcion,
    evidenciaFotoUrl
  }
}

function mergePedidoEstado(pedido: PedidoDisponible, update: PedidoEstadoUpdate | null | undefined) {
  // Status endpoints can return empty detail fields instead of the full order.
  const data = Object.fromEntries(
    Object.entries(update || {}).filter(([, value]) =>
      value != null &&
      !(typeof value === 'string' && value.trim() === '') &&
      !(Array.isArray(value) && value.length === 0)
    )
  ) as PedidoEstadoUpdate
  return {
    ...pedido,
    cliente: data.cliente ?? pedido.cliente,
    destinatario: data.destinatario ?? data.cliente ?? data.nombre_cliente ?? pedido.destinatario,
    telefono_destinatario: data.telefono_destinatario ?? data.telefono ?? data.telefono_cliente ?? pedido.telefono_destinatario,
    arreglo: data.arreglo ?? pedido.arreglo,
    imagen_arreglo: data.imagen_arreglo ?? pedido.imagen_arreglo,
    imagenes_arreglo: data.imagenes_arreglo ?? pedido.imagenes_arreglo,
    direccion: data.direccion ?? data.direccion_entrega ?? pedido.direccion,
    barrio: data.barrio ?? pedido.barrio,
    zona: data.zona ?? pedido.zona,
    hora_entrega: data.hora_entrega ?? pedido.hora_entrega,
    fecha_entrega: data.fecha_entrega ?? data.fecha_entrega_programada ?? data.fecha_programada ?? pedido.fecha_entrega,
    fecha_entrega_programada: data.fecha_entrega_programada ?? pedido.fecha_entrega_programada,
    fecha_programada: data.fecha_programada ?? pedido.fecha_programada,
    estado_entrega: data.estado || data.estado_entrega || pedido.estado_entrega,
    asignado_en: data.asignado_en ?? data.fechaasignacion ?? data.fecha_asignacion ?? pedido.asignado_en,
    hora_asignado: data.hora_asignado ?? data.hora_asignacion ?? pedido.hora_asignado,
    fechaasignacion: data.fechaasignacion ?? pedido.fechaasignacion,
    fecha_asignacion: data.fecha_asignacion ?? pedido.fecha_asignacion,
    hora_asignacion: data.hora_asignacion ?? pedido.hora_asignacion,
    en_ruta_en: data.en_ruta_en ?? data.fecha_inicio_entrega ?? pedido.en_ruta_en,
    hora_en_ruta: data.hora_en_ruta ?? pedido.hora_en_ruta,
    fecha_inicio_entrega: data.fecha_inicio_entrega ?? pedido.fecha_inicio_entrega,
    entregado_en: data.entregado_en ?? data.fecha_entrega_real ?? data.fechaentrega ?? pedido.entregado_en,
    hora_entregado: data.hora_entregado ?? data.hora_entrega_real ?? pedido.hora_entregado,
    fecha_entrega_real: data.fecha_entrega_real ?? data.fechaentrega ?? pedido.fecha_entrega_real,
    fechaentrega: data.fechaentrega ?? pedido.fechaentrega,
    hora_entrega_real: data.hora_entrega_real ?? pedido.hora_entrega_real,
    tipo_novedad: data.tipo_novedad ?? pedido.tipo_novedad,
    motivo_no_entregado: data.motivo_no_entregado ?? data.motivonoentregado ?? pedido.motivo_no_entregado,
    motivonoentregado: data.motivonoentregado ?? pedido.motivonoentregado,
    descripcion_novedad: data.descripcion_novedad ?? data.descripcion ?? data.observaciones ?? pedido.descripcion_novedad,
    descripcion: data.descripcion ?? pedido.descripcion,
    observaciones: data.observaciones ?? pedido.observaciones,
    evidencia_foto_url: data.evidencia_foto_url ?? data.evidenciafotourl ?? pedido.evidencia_foto_url,
    evidenciafotourl: data.evidenciafotourl ?? pedido.evidenciafotourl
  }
}

function deliveryStepTime(pedido: PedidoDisponible, stepKey: DeliveryStepKey) {
  if (stepKey === 'asignado') {
    return eventDateTimeLabel(
      pedido.asignado_en,
      pedido.fechaasignacion,
      pedido.fecha_asignacion,
      pedido.hora_asignado,
      pedido.hora_asignacion
    )
  }

  if (stepKey === 'en_ruta') {
    return eventDateTimeLabel(
      pedido.en_ruta_en,
      pedido.fecha_inicio_entrega,
      pedido.hora_en_ruta
    )
  }

  return eventDateTimeLabel(
    pedido.entregado_en,
    pedido.fecha_entrega_real,
    pedido.fechaentrega,
    pedido.hora_entregado,
    pedido.hora_entrega_real
  )
}

function loadSession() {
  const raw = localStorage.getItem(SESSION_KEY)
  if (!raw) return null

  try {
    const session = JSON.parse(raw) as Partial<AuthSession>
    if (!session.access_token || !session.domiciliario?.empresa_id || !session.domiciliario?.nombre_empleado) {
      clearSavedSession()
      return null
    }

    return normalizeAuthSession(session as AuthSession)
  } catch {
    clearSavedSession()
    return null
  }
}

function clearSavedSession() {
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(TENANT_KEY)
  localStorage.removeItem(EMPRESA_ID_KEY)
  localStorage.removeItem(SUCURSAL_ID_KEY)
  localStorage.removeItem(TOKEN_KEY)
}

function ensureAuthenticatedResponse(response: Response) {
  if (response.status === 401 || response.status === 403) {
    throw new AuthExpiredError()
  }
}

function isAuthExpiredError(error: unknown) {
  return error instanceof AuthExpiredError
}

function saveSession(session: AuthSession) {
  const normalizedSession = normalizeAuthSession(session)

  localStorage.setItem(SESSION_KEY, JSON.stringify(normalizedSession))
  localStorage.setItem(TOKEN_KEY, normalizedSession.access_token)
  localStorage.setItem(EMPRESA_ID_KEY, String(normalizedSession.domiciliario.empresa_id))

  if (normalizedSession.domiciliario.sucursal_id != null) {
    localStorage.setItem(SUCURSAL_ID_KEY, String(normalizedSession.domiciliario.sucursal_id))
  } else {
    localStorage.removeItem(SUCURSAL_ID_KEY)
  }

  if (normalizedSession.domiciliario.tenant) {
    localStorage.setItem(TENANT_KEY, JSON.stringify(normalizedSession.domiciliario.tenant))
  } else {
    localStorage.removeItem(TENANT_KEY)
  }
}

function LoginScreen({
  onLogin,
  initialMessage
}: {
  onLogin: (session: AuthSession) => void
  initialMessage?: string | null
}) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(initialMessage || null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      const session = await loginDomiciliario(usuario.trim(), password)
      saveSession(session)
      onLogin(session)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('El servidor tardo demasiado en responder. Intenta nuevamente.')
        return
      }

      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="page-shell">
      <section className="phone-frame" aria-label="Inicio de sesión DomiApp">
        <div className="phone-notch" aria-hidden="true" />
        <div className="login-background" aria-hidden="true" />

        <div className="login-content">
          <header className="brand">
            <div className="brand-mark">
              <img src={APP_LOGO_URL} alt="PetalOps" />
            </div>
            <h1>PetalOps</h1>
            <p className="product-label">DomiApp</p>
          </header>

          <section className="welcome">
            <h2>Bienvenido</h2>
            <p>Accede para gestionar tus entregas</p>
          </section>

          <form className="login-form" onSubmit={handleSubmit}>
            <label className="field">
              <User size={19} aria-hidden="true" />
              <span className="sr-only">Usuario</span>
              <input
                type="text"
                placeholder="Usuario"
                autoComplete="username"
                value={usuario}
                onChange={(event) => setUsuario(event.target.value)}
                required
              />
            </label>

            <label className="field password-field">
              <LockKeyhole size={18} aria-hidden="true" />
              <span className="sr-only">Contraseña</span>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Contraseña"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Ocultar contrasena' : 'Mostrar contrasena'}
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </label>

            {error ? <p className="form-error">{error}</p> : null}

            <button type="submit" className="primary-action" disabled={isSubmitting}>
              {isSubmitting ? 'Iniciando...' : 'Iniciar sesión'}
            </button>
          </form>

          <p className="version">Versión 1.0.0</p>
        </div>
      </section>
    </main>
  )
}

function deliveryEvidenceItems(pedido: PedidoHistorial) {
  return [
    { tipo: 'foto', label: 'Foto de entrega', url: pedido.evidencia_entrega_url },
    { tipo: 'firma', label: 'Firma', url: pedido.evidencia_firma_url }
  ].filter((item): item is { tipo: string; label: string; url: string } =>
    typeof item.url === 'string' && item.url.trim().length > 0
  )
}

function DeliveryEvidenceModal({ numeroPedido, token, onClose }: {
  numeroPedido: number
  token: string
  onClose: () => void
}) {
  const [pedido, setPedido] = useState<PedidoHistorial | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [imageErrors, setImageErrors] = useState<string[]>([])
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => previousFocus?.focus()
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setPedido(null)
    setError(null)
    setImageErrors([])
    getPedidosHistorial(token, 'todos', String(numeroPedido), 200, 0)
      .then((items) => {
        if (cancelled) return
        const updated = items.find((item) => String(item.numero_pedido) === String(numeroPedido))
        if (!updated) throw new Error('No se encontró el pedido en el historial. Intenta actualizar nuevamente.')
        setPedido(updated)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudieron cargar las evidencias')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [numeroPedido, token, attempt])

  const items = pedido ? deliveryEvidenceItems(pedido) : []
  return (
    <div className="proof-overlay" role="dialog" aria-modal="true" aria-label={`Evidencias del pedido ${numeroPedido}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
        if (event.key === 'Tab') {
          const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button, a[href]'))
          const first = controls[0]
          const last = controls[controls.length - 1]
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
        }
      }}>
      <section className="proof-view">
        <header className="proof-topbar">
          <button ref={closeRef} type="button" aria-label="Cerrar evidencias" onClick={onClose}><ArrowLeft size={21} /></button>
          <strong>Evidencias · {numeroPedido}</strong>
          <span />
        </header>
        {loading ? <p role="status">Cargando evidencias...</p> : error ? (
          <div role="alert">
            <p className="status-message error-message">{error}</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button>
          </div>
        ) : pedido ? (
          <>
            <dl>
              <dt>Recibe</dt><dd>{pedido.firma_nombre || 'No registrado'}</dd>
              <dt>Documento</dt><dd>{pedido.firma_documento || 'No registrado'}</dd>
              <dt>Observaciones</dt><dd>{pedido.observaciones || 'Sin observaciones'}</dd>
            </dl>
            <p role="status">{items.length ? `${items.length} ${items.length === 1 ? 'evidencia' : 'evidencias'}` : 'No hay evidencias'}</p>
            {items.map((item) => (
              <section className="proof-section" key={`${attempt}-${item.tipo}`}>
                <h2>{item.label}</h2>
                {imageErrors.includes(item.tipo) ? (
                  <p role="alert" className="status-message error-message">No se pudo cargar la imagen: {item.label.toLowerCase()}.</p>
                ) : <img className="evidence-image" src={item.url.trim()} alt={item.label}
                  onError={() => setImageErrors((current) => [...current, item.tipo])} />}
                <a href={item.url.trim()} target="_blank" rel="noreferrer">Abrir {item.label.toLowerCase()}</a>
              </section>
            ))}
            {imageErrors.length ? <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar carga</button> : null}
          </>
        ) : null}
      </section>
    </div>
  )
}

function AvailableOrdersScreen({
  session,
  onLogout,
  onSessionExpired,
  onSessionUpdate
}: {
  session: AuthSession
  onLogout: () => void
  onSessionExpired: () => void
  onSessionUpdate: (session: AuthSession) => void
}) {
  const [pedidos, setPedidos] = useState<PedidoDisponible[]>([])
  const [misPedidos, setMisPedidos] = useState<PedidoDisponible[]>([])
  const [historialPedidos, setHistorialPedidos] = useState<PedidoHistorial[]>([])
  const [kpiHistorialPedidos, setKpiHistorialPedidos] = useState<PedidoHistorial[]>([])
  const [novedades, setNovedades] = useState<Novedad[]>([])
  const [mainTab, setMainTab] = useState<'ordenes' | 'mapa' | 'historial' | 'perfil'>('ordenes')
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const isExternalDomiciliario = isDomiciliarioExterno(session.domiciliario)
  const [activeTab, setActiveTab] = useState<'disponibles' | 'mis-pedidos'>(() =>
    isExternalDomiciliario ? 'mis-pedidos' : 'disponibles'
  )
  const [ordersKpiFilter, setOrdersKpiFilter] = useState<OrdersKpiFilter>(null)
  const [novedadesEstado, setNovedadesEstado] = useState<NovedadEstado>('abierta')
  const [novedadesPeriodo, setNovedadesPeriodo] = useState<HistorialPeriodo>('hoy')
  const [novedadesSearchTerm, setNovedadesSearchTerm] = useState('')
  const [novedadesRefreshKey, setNovedadesRefreshKey] = useState(0)
  const [historialPeriodo, setHistorialPeriodo] = useState<HistorialPeriodo>('mes')
  const [historialStatusFilter, setHistorialStatusFilter] = useState<HistorialStatusFilter>('todos')
  const [historialSearchTerm, setHistorialSearchTerm] = useState('')
  const [historialDateFilter, setHistorialDateFilter] = useState('')
  const [historialRefreshKey, setHistorialRefreshKey] = useState(0)
  const [evidencePedidoNumber, setEvidencePedidoNumber] = useState<number | null>(null)
  const [selectedDate, setSelectedDate] = useState(todayInputValue)
  const [showAllDates, setShowAllDates] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const debouncedSearchTerm = useDebouncedSearch(searchTerm)
  const debouncedHistorialSearchTerm = useDebouncedSearch(historialSearchTerm)
  const debouncedNovedadesSearchTerm = useDebouncedSearch(novedadesSearchTerm)
  const [error, setError] = useState<string | null>(null)
  const [assignError, setAssignError] = useState<string | null>(null)
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null)
  const [assigningPedido, setAssigningPedido] = useState<number | null>(null)
  const [returningPedido, setReturningPedido] = useState<number | null>(null)
  const [startingPedido, setStartingPedido] = useState<number | null>(null)
  const [deliveringPedido, setDeliveringPedido] = useState<number | null>(null)
  const [selectedPedido, setSelectedPedido] = useState<PedidoDisponible | null>(null)
  const [routePedido, setRoutePedido] = useState<PedidoDisponible | null>(null)
  const [proofPedido, setProofPedido] = useState<PedidoDisponible | null>(null)
  const [proofPhotoUrl, setProofPhotoUrl] = useState<string | null>(null)
  const [proofPhotoFile, setProofPhotoFile] = useState<File | null>(null)
  const [proofRecipientName, setProofRecipientName] = useState('')
  const [proofRecipientDocument, setProofRecipientDocument] = useState('')
  const [proofObservations, setProofObservations] = useState('')
  const [isPreparingProof, setIsPreparingProof] = useState(false)
  const proofSubmissionRef = useRef(false)
  const [hasProofSignature, setHasProofSignature] = useState(false)
  const [novedadPedido, setNovedadPedido] = useState<PedidoDisponible | null>(null)
  const [novedadType, setNovedadType] = useState(NOVEDAD_OPTIONS[0].value)
  const [novedadDescription, setNovedadDescription] = useState('')
  const [novedadPhotoUrl, setNovedadPhotoUrl] = useState<string | null>(null)
  const [novedadPhotoFile, setNovedadPhotoFile] = useState<File | null>(null)
  const [savingNovedadPedido, setSavingNovedadPedido] = useState<number | null>(null)
  const [resolvingNovedad, setResolvingNovedad] = useState<Novedad | null>(null)
  const [resolveAction, setResolveAction] = useState<ResolveNovedadAction>('entregar')
  const [resolveObservations, setResolveObservations] = useState('')
  const [resolveEvidenceUrl, setResolveEvidenceUrl] = useState<string | null>(null)
  const [resolveSignatureName, setResolveSignatureName] = useState('')
  const [resolveSignatureDocument, setResolveSignatureDocument] = useState('')
  const [savingResolveNovedadId, setSavingResolveNovedadId] = useState<number | null>(null)
  const [profilePhotoPreviewUrl, setProfilePhotoPreviewUrl] = useState<string | null>(null)
  const [isUploadingProfilePhoto, setIsUploadingProfilePhoto] = useState(false)
  const [localPedidosEnCurso, setLocalPedidosEnCurso] = useState<PedidoDisponible[]>([])
  const [showAssignRouteAction, setShowAssignRouteAction] = useState(false)
  const [routeOrder, setRouteOrder] = useState<string[]>([])
  const [dragState, setDragState] = useState<{ key: string; startY: number; currentY: number } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingHistorial, setIsLoadingHistorial] = useState(false)
  const [isLoadingNovedades, setIsLoadingNovedades] = useState(false)
  const [historialError, setHistorialError] = useState<string | null>(null)
  const [novedadesError, setNovedadesError] = useState<string | null>(null)
  const dateInputRef = useRef<HTMLInputElement | null>(null)
  const proofPhotoInputRef = useRef<HTMLInputElement | null>(null)
  const proofSignatureCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const isDrawingProofSignatureRef = useRef(false)
  const novedadPhotoInputRef = useRef<HTMLInputElement | null>(null)
  const resolveEvidenceInputRef = useRef<HTMLInputElement | null>(null)
  const profilePhotoInputRef = useRef<HTMLInputElement | null>(null)
  const activeEmpresaId = session.domiciliario.empresa_id
  const activeSucursalId = session.domiciliario.sucursal_id

  const handleSessionExpired = (err: unknown) => {
    if (!isAuthExpiredError(err)) return false

    onSessionExpired()
    return true
  }

  const loadOrders = async (excludedPedidoNumbers: number[] = [], extraDisponibles: PedidoDisponible[] = []) => {
    setIsLoading(true)
    setError(null)

    try {
      const [disponibles, asignados, historialKpi] = await Promise.all([
        isExternalDomiciliario
          ? Promise.resolve([] as PedidoDisponible[])
          : getPedidosDisponibles(selectedDate, activeEmpresaId, activeSucursalId),
        getPedidosAsignados(session.access_token, selectedDate, activeEmpresaId, activeSucursalId),
        getPedidosHistorial(session.access_token, 'mes', '', 200, 0).catch((err) => {
          if (isAuthExpiredError(err)) throw err
          return []
        })
      ])
      const filteredAsignados = asignados.filter((pedido) =>
        !excludedPedidoNumbers.includes(Number(pedido.numero_pedido))
      )
      const missingExtraDisponibles = extraDisponibles.filter((extraPedido) =>
        !disponibles.some((pedido) => pedido.numero_pedido === extraPedido.numero_pedido)
      )

      setPedidos(isExternalDomiciliario ? [] : [...disponibles, ...missingExtraDisponibles])
      setKpiHistorialPedidos(historialKpi)
      setMisPedidos((currentPedidos) => {
        const localActivePedidos = [...currentPedidos, ...localPedidosEnCurso].filter((pedido) => {
          const status = normalizedDeliveryStatus(pedido.estado_entrega)
          return (status === 'en_ruta' || status === 'asignado') &&
            !excludedPedidoNumbers.includes(Number(pedido.numero_pedido))
        })
        const missingActivePedidos = localActivePedidos.filter((localPedido) =>
          !filteredAsignados.some((pedido) => pedido.numero_pedido === localPedido.numero_pedido)
        )

        return [...filteredAsignados, ...missingActivePedidos]
      })
    } catch (err) {
      if (handleSessionExpired(err)) return

      setError(err instanceof Error ? err.message : 'No fue posible cargar los pedidos')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (isExternalDomiciliario && activeTab !== 'mis-pedidos') {
      setActiveTab('mis-pedidos')
      setOrdersKpiFilter(null)
    }
  }, [activeTab, isExternalDomiciliario])

  useEffect(() => {
    loadOrders()
  }, [session.access_token, selectedDate, activeEmpresaId, activeSucursalId, isExternalDomiciliario])

  useEffect(() => {
    if (!assignSuccess) return

    const timeoutId = window.setTimeout(() => {
      setAssignSuccess(null)
    }, 3000)

    return () => window.clearTimeout(timeoutId)
  }, [assignSuccess])

  useEffect(() => {
    if (mainTab !== 'historial') return

    const abortLoad = { current: false }
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)

    const loadHistorial = async () => {
      setIsLoadingHistorial(true)
      setHistorialError(null)

      try {
        const nextHistorial = await getPedidosHistorial(
          session.access_token,
          historialPeriodo,
          debouncedHistorialSearchTerm,
          50,
          0,
          controller.signal
        )

        if (!abortLoad.current) {
          setHistorialPedidos(nextHistorial)
        }
      } catch (err) {
        if (abortLoad.current) return
        if (handleSessionExpired(err)) return

        if (!abortLoad.current) {
          setHistorialError(controller.signal.aborted ? 'La consulta tardo demasiado. Intenta nuevamente.' : err instanceof Error ? err.message : 'No se pudo cargar el historial')
        }
      } finally {
        window.clearTimeout(timeout)
        if (!abortLoad.current) {
          setIsLoadingHistorial(false)
        }
      }
    }

    loadHistorial()

    return () => {
      abortLoad.current = true
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [mainTab, session.access_token, historialPeriodo, debouncedHistorialSearchTerm, historialRefreshKey])

  useEffect(() => {
    if (mainTab !== 'mapa') return

    const abortLoad = { current: false }
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)

    const loadNovedades = async () => {
      setIsLoadingNovedades(true)
      setNovedadesError(null)

      try {
        const nextNovedades = await getNovedades(
          session.access_token,
          novedadesEstado,
          novedadesPeriodo,
          debouncedNovedadesSearchTerm,
          50,
          0,
          controller.signal
        )

        if (!abortLoad.current) {
          setNovedades(nextNovedades)
        }
      } catch (err) {
        if (abortLoad.current) return
        if (handleSessionExpired(err)) return

        if (!abortLoad.current) {
          setNovedadesError(controller.signal.aborted ? 'La consulta tardo demasiado. Intenta nuevamente.' : err instanceof Error ? err.message : 'No se pudieron cargar las novedades')
        }
      } finally {
        window.clearTimeout(timeout)
        if (!abortLoad.current) {
          setIsLoadingNovedades(false)
        }
      }
    }

    loadNovedades()

    return () => {
      abortLoad.current = true
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [mainTab, session.access_token, novedadesEstado, novedadesPeriodo, debouncedNovedadesSearchTerm, novedadesRefreshKey])

  useEffect(() => {
    const canvas = proofSignatureCanvasRef.current
    if (!proofPedido || !canvas) return

    const resizeSignatureCanvas = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const pixelRatio = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.floor(width * pixelRatio))
      canvas.height = Math.max(1, Math.floor(height * pixelRatio))

      const context = canvas.getContext('2d')
      if (!context) return

      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.clearRect(0, 0, width, height)
      context.lineWidth = 3
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.strokeStyle = '#26212a'
    }

    resizeSignatureCanvas()
    setHasProofSignature(false)
    window.addEventListener('resize', resizeSignatureCanvas)

    return () => {
      window.removeEventListener('resize', resizeSignatureCanvas)
    }
  }, [proofPedido])

  const handleAsignarme = async (numeroPedido: number | null) => {
    if (isExternalDomiciliario) {
      setAssignError('Los pedidos para domiciliarios externos deben ser asignados por el administrador')
      setActiveTab('mis-pedidos')
      setOrdersKpiFilter(null)
      return
    }

    if (!numeroPedido) {
      setAssignError('Este pedido no tiene número válido para asignación')
      return
    }

    setAssigningPedido(numeroPedido)
    setAssignError(null)
    setAssignSuccess(null)
    setShowAssignRouteAction(false)

    try {
      const result = await asignarmePedido(session.access_token, numeroPedido, activeSucursalId)
      const pedidoAsignado = pedidos.find((pedido) => pedido.numero_pedido === numeroPedido)

      if (pedidoAsignado) {
        const nextPedido = {
          ...mergePedidoEstado(pedidoAsignado, result),
          numero_pedido: numeroPedido,
          estado_entrega: result?.estado || result?.estado_entrega || 'asignado'
        }

        setPedidos((currentPedidos) => currentPedidos.filter((pedido) => pedido.numero_pedido !== numeroPedido))
        setMisPedidos((currentPedidos) => [
          ...currentPedidos.filter((pedido) => pedido.numero_pedido !== numeroPedido),
          nextPedido
        ])
        setLocalPedidosEnCurso((currentPedidos) => [
          ...currentPedidos.filter((pedido) => pedido.numero_pedido !== numeroPedido),
          nextPedido
        ])
      }

      setAssignSuccess(result?.mensaje || 'Pedido agregado a Mis entregas')
      setShowAssignRouteAction(true)
      await loadOrders()
    } catch (err) {
      if (handleSessionExpired(err)) return

      setAssignError(err instanceof Error ? err.message : 'No fue posible asignar el pedido')
    } finally {
      setAssigningPedido(null)
    }
  }

  const handleDevolver = async (numeroPedido: number | null) => {
    if (!numeroPedido) {
      setAssignError('Este pedido no tiene número válido para devolución')
      return
    }

    setReturningPedido(numeroPedido)
    setAssignError(null)
    setAssignSuccess(null)

    try {
      const result = await devolverPedido(session.access_token, numeroPedido, activeSucursalId)
      const pedidoDevuelto = misPedidos.find((pedido) => pedido.numero_pedido === numeroPedido)
      const nextPedidoDisponible = pedidoDevuelto
        ? {
          ...pedidoDevuelto,
          estado_entrega: result?.estado || result?.estado_entrega || 'pendiente',
          asignado_en: null,
          hora_asignado: null,
          fechaasignacion: null,
          fecha_asignacion: null,
          hora_asignacion: null,
          en_ruta_en: null,
          hora_en_ruta: null,
          fecha_inicio_entrega: null
        }
        : null

      setAssignSuccess(result?.mensaje || 'Pedido devuelto correctamente')
      setMisPedidos((currentPedidos) =>
        currentPedidos.filter((pedido) => pedido.numero_pedido !== numeroPedido)
      )
      setPedidos((currentPedidos) => {
        if (!nextPedidoDisponible || currentPedidos.some((pedido) => pedido.numero_pedido === numeroPedido)) {
          return currentPedidos
        }

        return [...currentPedidos, nextPedidoDisponible]
      })
      setLocalPedidosEnCurso((currentPedidos) =>
        currentPedidos.filter((pedido) => pedido.numero_pedido !== numeroPedido)
      )
      setSelectedPedido((current) => current?.numero_pedido === numeroPedido ? null : current)
      setRoutePedido((current) => current?.numero_pedido === numeroPedido ? null : current)
      await loadOrders([numeroPedido], nextPedidoDisponible ? [nextPedidoDisponible] : [])
    } catch (err) {
      if (handleSessionExpired(err)) return

      setAssignError(err instanceof Error ? err.message : 'No fue posible devolver el pedido')
    } finally {
      setReturningPedido(null)
    }
  }

  const handleIniciarEntrega = async (numeroPedido: number | null) => {
    if (!numeroPedido) {
      setAssignError('Este pedido no tiene número válido para iniciar entrega')
      return
    }

    setStartingPedido(numeroPedido)
    setAssignError(null)
    setAssignSuccess(null)

    try {
      const result = await iniciarEntrega(session.access_token, numeroPedido, activeSucursalId)
      const nextEstado = result?.estado || result?.estado_entrega || 'en_ruta'
      const pedidoBase = selectedPedido?.numero_pedido === numeroPedido
        ? selectedPedido
        : misPedidos.find((pedido) => pedido.numero_pedido === numeroPedido) ||
          localPedidosEnCurso.find((pedido) => pedido.numero_pedido === numeroPedido) ||
          pedidos.find((pedido) => pedido.numero_pedido === numeroPedido) ||
          {
            numero_pedido: numeroPedido,
            cliente: null,
            destinatario: '',
            telefono_destinatario: '',
            arreglo: '',
            direccion: '',
            barrio: '',
            zona: '',
            hora_entrega: '',
            fecha_entrega: selectedDate
          }
      const nextRoutePedido = {
        ...mergePedidoEstado(pedidoBase, result),
        numero_pedido: numeroPedido,
        estado_entrega: nextEstado
      }
      setAssignSuccess(result?.mensaje || 'Entrega iniciada correctamente')
      setMisPedidos((currentPedidos) =>
        currentPedidos.map((pedido) =>
          pedido.numero_pedido === numeroPedido ? nextRoutePedido : pedido
        )
      )
      setLocalPedidosEnCurso((currentPedidos) => [
        ...currentPedidos.filter((pedido) => pedido.numero_pedido !== numeroPedido),
        nextRoutePedido
      ])
      setRoutePedido(nextRoutePedido)
      setSelectedPedido(null)
    } catch (err) {
      if (handleSessionExpired(err)) return

      setAssignError(err instanceof Error ? err.message : 'No fue posible iniciar la entrega')
    } finally {
      setStartingPedido(null)
    }
  }

  useEffect(() => {
    return () => {
      if (proofPhotoUrl) URL.revokeObjectURL(proofPhotoUrl)
    }
  }, [proofPhotoUrl])

  const handleMarcarEntregado = async (numeroPedido: number | null, evidence: DeliveryEvidence) => {
    if (!numeroPedido) {
      setAssignError('Este pedido no tiene número válido para marcar entrega')
      return false
    }

    setDeliveringPedido(numeroPedido)
    setAssignError(null)
    setAssignSuccess(null)

    try {
      const result = await marcarPedidoEntregado(session.access_token, numeroPedido, evidence, activeSucursalId)
      const nextEstado = result?.estado || 'entregado'
      const deliveredResult = {
        ...result,
        estado: nextEstado,
        entregado_en: result?.entregado_en ?? result?.fecha_entrega_real ?? result?.fechaentrega ?? new Date().toISOString(),
        hora_entregado: eventTimeLabel(result?.hora_entregado, result?.hora_entrega_real, result?.entregado_en, result?.fecha_entrega_real, result?.fechaentrega) ?? currentTimeLabel()
      }

      setAssignSuccess(result?.mensaje || 'Pedido marcado como entregado')
      setMisPedidos((currentPedidos) =>
        currentPedidos.map((pedido) =>
          pedido.numero_pedido === numeroPedido ? mergePedidoEstado(pedido, deliveredResult) : pedido
        )
      )
      setSelectedPedido((current) =>
        current?.numero_pedido === numeroPedido ? mergePedidoEstado(current, deliveredResult) : current
      )
      setRoutePedido((current) =>
        current?.numero_pedido === numeroPedido ? mergePedidoEstado(current, deliveredResult) : current
      )
      setLocalPedidosEnCurso((currentPedidos) =>
        currentPedidos.filter((pedido) => pedido.numero_pedido !== numeroPedido)
      )
      return true
    } catch (err) {
      if (handleSessionExpired(err)) return false

      setAssignError(err instanceof Error ? err.message : 'No fue posible marcar el pedido como entregado')
      return false
    } finally {
      setDeliveringPedido(null)
    }
  }

  const openDeliveryProof = (pedido: PedidoDisponible) => {
    if (normalizedDeliveryStatus(pedido.estado_entrega) !== 'en_ruta') {
      setAssignError('Debes iniciar la entrega antes de confirmarla')
      return
    }
    setAssignError(null)
    setProofPedido(pedido)
    setProofPhotoUrl(null)
    setProofPhotoFile(null)
    setProofRecipientName('')
    setProofRecipientDocument('')
    setProofObservations('')
    setHasProofSignature(false)
  }

  const handleProofPhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAssignError('La evidencia debe ser JPG, PNG o WEBP')
      event.target.value = ''
      return
    }
    setAssignError(null)
    setProofPhotoFile(file)
    setProofPhotoUrl(URL.createObjectURL(file))
  }

  const getProofSignaturePoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = proofSignatureCanvasRef.current
    if (!canvas) return null

    const canvasBox = canvas.getBoundingClientRect()
    return {
      x: event.clientX - canvasBox.left,
      y: event.clientY - canvasBox.top
    }
  }

  const handleProofSignatureStart = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = proofSignatureCanvasRef.current
    const point = getProofSignaturePoint(event)
    if (!canvas || !point) return

    event.preventDefault()
    canvas.setPointerCapture(event.pointerId)
    isDrawingProofSignatureRef.current = true

    const context = canvas.getContext('2d')
    if (!context) return

    context.beginPath()
    context.moveTo(point.x, point.y)
    setHasProofSignature(true)
  }

  const handleProofSignatureMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingProofSignatureRef.current) return

    const point = getProofSignaturePoint(event)
    const context = proofSignatureCanvasRef.current?.getContext('2d')
    if (!point || !context) return

    event.preventDefault()
    context.lineTo(point.x, point.y)
    context.stroke()
  }

  const handleProofSignatureEnd = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = proofSignatureCanvasRef.current
    isDrawingProofSignatureRef.current = false

    if (canvas?.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId)
    }
  }

  const handleClearProofSignature = () => {
    const canvas = proofSignatureCanvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const { width, height } = canvas.getBoundingClientRect()
    context.clearRect(0, 0, width, height)
    isDrawingProofSignatureRef.current = false
    setHasProofSignature(false)
  }

  const handleConfirmDeliveryProof = async () => {
    if (!proofPedido || proofSubmissionRef.current) return
    if (normalizedDeliveryStatus(proofPedido.estado_entrega) !== 'en_ruta') {
      setAssignError('El pedido debe estar en ruta para confirmar la entrega')
      return
    }

    proofSubmissionRef.current = true
    setIsPreparingProof(true)
    setAssignError(null)
    try {
      let firma: Blob | null = null
      if (hasProofSignature) {
        const canvas = proofSignatureCanvasRef.current
        if (!canvas) throw new Error('No se pudo obtener la firma. Intenta nuevamente')
        firma = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((blob) => {
            if (blob) resolve(blob)
            else reject(new Error('No se pudo obtener la firma. Intenta nuevamente'))
          }, 'image/png')
        })
      }
      const wasDelivered = await handleMarcarEntregado(proofPedido.numero_pedido, {
        foto: proofPhotoFile,
        firma,
        nombre: proofRecipientName.trim(),
        documento: proofRecipientDocument.trim(),
        observaciones: proofObservations.trim()
      })
      if (wasDelivered) {
        setProofPedido(null)
        setProofPhotoFile(null)
        setProofPhotoUrl(null)
        setHistorialRefreshKey((currentKey) => currentKey + 1)
      }
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'No se pudo preparar la evidencia')
    } finally {
      proofSubmissionRef.current = false
      setIsPreparingProof(false)
    }
  }

  const openNovedadReport = (pedido: PedidoDisponible) => {
    setNovedadPedido(pedido)
    setNovedadType(NOVEDAD_OPTIONS[0].value)
    setNovedadDescription('')
    setNovedadPhotoUrl(null)
    setNovedadPhotoFile(null)
    setAssignError(null)
  }

  const handleNovedadPhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAssignError('La evidencia debe ser JPG, PNG o WEBP')
      event.target.value = ''
      return
    }

    setAssignError(null)
    setNovedadPhotoFile(file)
    setNovedadPhotoUrl(URL.createObjectURL(file))
  }

  const handleSaveNovedad = async () => {
    if (!novedadPedido) return
    if (!novedadPedido.numero_pedido) {
      setAssignError('Este pedido no tiene número válido para guardar novedad')
      return
    }

    setSavingNovedadPedido(novedadPedido.numero_pedido)
    setAssignError(null)
    setAssignSuccess(null)

    try {
      const result = await reportarNovedadPedido(session.access_token, novedadPedido.numero_pedido, {
        tipo_novedad: novedadType,
        descripcion: novedadDescription.trim(),
        foto: novedadPhotoFile
      })
      const evidenciaFotoUrl = result?.evidencia_foto_url || result?.evidenciafotourl || null
      const nextPedido = mergePedidoEstado(novedadPedido, {
        ...result,
        estado: result?.estado || result?.estado_entrega || 'no_entregado',
        tipo_novedad: result?.tipo_novedad || novedadType,
        motivo_no_entregado: result?.motivo_no_entregado || result?.motivonoentregado || novedadTypeLabel(novedadType),
        descripcion_novedad: result?.descripcion_novedad || result?.descripcion || result?.observaciones || novedadDescription.trim(),
        evidencia_foto_url: evidenciaFotoUrl
      })

      setMisPedidos((currentPedidos) =>
        currentPedidos.map((pedido) =>
          pedido.numero_pedido === novedadPedido.numero_pedido ? nextPedido : pedido
        )
      )
      setRoutePedido((current) =>
        current?.numero_pedido === novedadPedido.numero_pedido ? nextPedido : current
      )
      setLocalPedidosEnCurso((currentPedidos) =>
        currentPedidos.filter((pedido) => pedido.numero_pedido !== novedadPedido.numero_pedido)
      )
      setAssignSuccess(result?.mensaje || 'Novedad guardada correctamente')
      setNovedadPedido(null)
      setNovedadPhotoFile(null)
      setNovedadPhotoUrl(null)
    } catch (err) {
      if (handleSessionExpired(err)) return

      setAssignError(err instanceof Error ? err.message : 'No fue posible guardar la novedad')
    } finally {
      setSavingNovedadPedido(null)
    }
  }

  const handleProfilePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const previewUrl = URL.createObjectURL(file)
    setProfilePhotoPreviewUrl(previewUrl)
    setIsUploadingProfilePhoto(true)
    setAssignError(null)
    setAssignSuccess(null)

    try {
      const result = await subirFotoPerfil(session.access_token, file)
      const fotoUrl = extractProfilePhotoUrl(result)
      if (!fotoUrl) {
        setAssignError('La foto subió, pero el backend no devolvió foto_url para guardarla en el perfil')
        return
      }

      const nextSession = {
        ...session,
        domiciliario: {
          ...session.domiciliario,
          ...(result?.empleado || {}),
          ...(result?.domiciliario || {}),
          foto_url: fotoUrl
        }
      }

      saveSession(nextSession)
      onSessionUpdate(nextSession)
      setProfilePhotoPreviewUrl(null)
      setAssignSuccess(result?.mensaje || 'Foto de perfil actualizada')
    } catch (err) {
      if (handleSessionExpired(err)) return

      setAssignError(err instanceof Error ? err.message : 'No fue posible actualizar la foto de perfil')
    } finally {
      setIsUploadingProfilePhoto(false)
      event.target.value = ''
    }
  }

  const safePedidos = Array.isArray(pedidos) ? pedidos : []
  const safeMisPedidos = Array.isArray(misPedidos) ? misPedidos : []
  const disponiblesPorFecha = useMemo(() => showAllDates
    ? safePedidos
    : safePedidos.filter((pedido) => dateOnly(pedido.fecha_entrega) === selectedDate), [pedidos, showAllDates, selectedDate])
  const misPedidosPorFecha = useMemo(() => showAllDates
    ? safeMisPedidos
    : safeMisPedidos.filter((pedido) => dateOnly(pedido.fecha_entrega) === selectedDate), [misPedidos, showAllDates, selectedDate])

  useEffect(() => {
    const visibleKeys = (showAllDates
      ? [...safeMisPedidos]
      : safeMisPedidos.filter((pedido) => dateOnly(pedido.fecha_entrega) === selectedDate)
    )
      .sort((firstPedido, secondPedido) => {
        const timeDifference = deliveryOrderValue(firstPedido) - deliveryOrderValue(secondPedido)
        if (timeDifference !== 0) return timeDifference

        return Number(firstPedido.numero_pedido ?? 0) - Number(secondPedido.numero_pedido ?? 0)
      })
      .map(pedidoRouteKey)

    setRouteOrder((currentOrder) => {
      const nextOrder = [
        ...currentOrder.filter((pedidoKey) => visibleKeys.includes(pedidoKey)),
        ...visibleKeys.filter((pedidoKey) => !currentOrder.includes(pedidoKey))
      ]

      return nextOrder.join('|') === currentOrder.join('|') ? currentOrder : nextOrder
    })
  }, [misPedidos, selectedDate, showAllDates])

  const assignedPedidos = misPedidosPorFecha.filter((pedido) => {
    const status = normalizedDeliveryStatus(pedido.estado_entrega)
    return status === 'pendiente' || status === 'asignado'
  })
  const enCaminoPedidos = misPedidosPorFecha.filter((pedido) => {
    return normalizedDeliveryStatus(pedido.estado_entrega) === 'en_ruta'
  })
  const entregadosPedidos = misPedidosPorFecha.filter((pedido) => {
    return normalizedDeliveryStatus(pedido.estado_entrega) === 'entregado'
  })
  const entregadosHistorialPedidos = kpiHistorialPedidos.filter((pedido) => {
    const matchesDate = showAllDates || dateOnly(pedido.fecha_entrega) === selectedDate

    return matchesDate && normalizedDeliveryStatus(pedido.estado_final) === 'entregado'
  })
  const entregadosKpiCount = entregadosHistorialPedidos.length
  const pedidosVisiblesPorFecha = activeTab === 'disponibles'
    ? disponiblesPorFecha
    : misPedidosPorFecha.filter((pedido) => normalizedDeliveryStatus(pedido.estado_entrega) !== 'entregado')
  const noEntregadosPedidos = misPedidosPorFecha.filter((pedido) => {
    return normalizedDeliveryStatus(pedido.estado_entrega) === 'no_entregado'
  })
  const profileInitials = session.domiciliario.nombre_empleado
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((namePart) => namePart[0]?.toUpperCase())
    .join('') || 'D'
  const tenantLogoUrl = session.domiciliario.tenant?.logo_url || null
  const tenantName = session.domiciliario.tenant?.nombre_comercial ||
    session.domiciliario.tenant?.nombre ||
    session.domiciliario.tenant?.nombre_empresa ||
    session.domiciliario.tenant?.razon_social ||
    'Empresa'
  const availableDates = Array.from(
    new Set([...safePedidos, ...safeMisPedidos].map((pedido) => dateOnly(pedido.fecha_entrega)).filter(Boolean))
  ).sort()
  const firstAvailableDate = availableDates[0]
  const orderedPedidos = useMemo(() => {
    const pedidosVisiblesPorFecha = activeTab === 'disponibles'
      ? disponiblesPorFecha
      : misPedidosPorFecha.filter((pedido) => normalizedDeliveryStatus(pedido.estado_entrega) !== 'entregado')
    const term = debouncedSearchTerm.trim().toLowerCase()
    const routePositions = new Map(routeOrder.map((key, index) => [key, index]))
    const pedidosFiltradosPorKpi = pedidosVisiblesPorFecha.filter((pedido) => {
      if (!ordersKpiFilter) return true
      if (ordersKpiFilter === 'disponibles') return activeTab === 'disponibles'

      const status = normalizedDeliveryStatus(pedido.estado_entrega)
      if (ordersKpiFilter === 'asignados') return status === 'pendiente' || status === 'asignado'
      if (ordersKpiFilter === 'en_ruta') return status === 'en_ruta'
      if (ordersKpiFilter === 'entregados') return status === 'entregado'

      return true
    })
    const filteredPedidos = pedidosFiltradosPorKpi.filter((pedido) => {
      if (!term) return true

      return [
        pedido.numero_pedido,
        pedido.cliente,
        pedido.destinatario,
        pedido.telefono_destinatario,
        pedido.arreglo,
        pedido.direccion,
        pedido.zona,
        pedido.barrio,
        pedido.hora_entrega,
        pedido.fecha_entrega
      ]
        .map((value) => String(value ?? '').toLowerCase())
        .some((value) => value.includes(term))
    })
    return activeTab === 'mis-pedidos'
      ? [...filteredPedidos].sort((firstPedido, secondPedido) => {
        const firstIndex = (routePositions.get(pedidoRouteKey(firstPedido)) ?? -1)
        const secondIndex = (routePositions.get(pedidoRouteKey(secondPedido)) ?? -1)

        if (firstIndex !== -1 || secondIndex !== -1) {
          return (firstIndex === -1 ? Number.MAX_SAFE_INTEGER : firstIndex) - (secondIndex === -1 ? Number.MAX_SAFE_INTEGER : secondIndex)
        }

        const timeDifference = deliveryOrderValue(firstPedido) - deliveryOrderValue(secondPedido)
        if (timeDifference !== 0) return timeDifference

        return Number(firstPedido.numero_pedido ?? 0) - Number(secondPedido.numero_pedido ?? 0)
      })
      : filteredPedidos
  }, [disponiblesPorFecha, misPedidosPorFecha, activeTab, ordersKpiFilter, debouncedSearchTerm, routeOrder])
  const selectedDateLabel = showAllDates ? 'Todas las fechas' : formatNaturalDate(selectedDate)
  const availableCountLabel = pluralizePedidos(disponiblesPorFecha.length, 'pedido disponible', 'pedidos disponibles')
  const routePickupLabel = `${assignedPedidos.length} Asignados`
  const routeOnWayLabel = `${enCaminoPedidos.length} En camino`
  const routeDeliveredLabel = `${entregadosKpiCount} ${entregadosKpiCount === 1 ? 'Entregado' : 'Entregados'}`
  const nextRouteAction = enCaminoPedidos[0] || assignedPedidos[0] || null
  const ordersEmptyState = (() => {
    if (searchTerm.trim()) {
      return {
        title: 'No encontramos ese pedido',
        message: 'Revisa el numero, nombre, telefono, zona o direccion.',
        actionLabel: 'Limpiar busqueda',
        action: () => setSearchTerm('')
      }
    }

    if (activeTab === 'disponibles') {
      return {
        title: 'No hay pedidos disponibles por ahora',
        message: 'Los pedidos nuevos apareceran aqui cuando esten listos para asignarse.',
        actionLabel: 'Actualizar pedidos',
        action: () => loadOrders()
      }
    }

    if (ordersKpiFilter === 'en_ruta') {
      return {
        title: 'No tienes pedidos en camino',
        message: 'Cuando inicies una entrega, aparecera aqui para seguirla rapido.',
        actionLabel: 'Ver Mis entregas',
        action: () => setOrdersKpiFilter(null)
      }
    }

    if (ordersKpiFilter === 'entregados') {
      return {
        title: entregadosKpiCount === 1
          ? '1 entrega confirmada'
          : `${entregadosKpiCount} entregas confirmadas`,
        message: 'Las entregas completadas salen de tu ruta y quedan guardadas en el historial.',
        actionLabel: 'Ver historial',
        action: () => {
          setMainTab('historial')
          setOrdersKpiFilter(null)
        }
      }
    }

    return {
      title: showAllDates ? 'No tienes pedidos asignados' : 'No tienes ruta para este dia',
      message: isExternalDomiciliario
        ? 'El administrador te asignara los pedidos que debes entregar.'
        : 'Toma un pedido disponible para empezar tu ruta de entrega.',
      actionLabel: isExternalDomiciliario ? 'Actualizar pedidos' : 'Ver disponibles',
      action: () => {
        setActiveTab(isExternalDomiciliario ? 'mis-pedidos' : 'disponibles')
        setOrdersKpiFilter(null)
        if (isExternalDomiciliario) {
          loadOrders()
        }
      }
    }
  })()
  const routePlanPedidos = [...misPedidosPorFecha].sort((firstPedido, secondPedido) => {
    const firstIndex = routeOrder.indexOf(pedidoRouteKey(firstPedido))
    const secondIndex = routeOrder.indexOf(pedidoRouteKey(secondPedido))

    if (firstIndex !== -1 || secondIndex !== -1) {
      return (firstIndex === -1 ? Number.MAX_SAFE_INTEGER : firstIndex) - (secondIndex === -1 ? Number.MAX_SAFE_INTEGER : secondIndex)
    }

    const timeDifference = deliveryOrderValue(firstPedido) - deliveryOrderValue(secondPedido)
    if (timeDifference !== 0) return timeDifference

    return Number(firstPedido.numero_pedido ?? 0) - Number(secondPedido.numero_pedido ?? 0)
  })
  const currentRouteIndex = routePedido
    ? routePlanPedidos.findIndex((pedido) => pedidoRouteKey(pedido) === pedidoRouteKey(routePedido))
    : -1
  const nextRoutePedido = currentRouteIndex >= 0
    ? routePlanPedidos.slice(currentRouteIndex + 1).find((pedido) =>
      !['entregado', 'no_entregado', 'cancelado'].includes(normalizedDeliveryStatus(pedido.estado_entrega))
    )
    : null
  const baseHistorialPedidos = historialDateFilter
    ? historialPedidos.filter((pedido) =>
      historialScheduledDate(pedido) === historialDateFilter ||
      historialDeliveredDate(pedido) === historialDateFilter ||
      dateOnly(pedido.fecha_asignacion) === historialDateFilter
    )
    : historialPedidos
  const historialEntregadosCount = baseHistorialPedidos.filter((pedido) => normalizedHistorialStatus(pedido.estado_final) === 'entregado').length
  const historialConNovedadCount = baseHistorialPedidos.filter((pedido) => normalizedHistorialStatus(pedido.estado_final) === 'con_novedad').length
  const historialCanceladosCount = baseHistorialPedidos.filter((pedido) => normalizedHistorialStatus(pedido.estado_final) === 'cancelado').length
  const historialReasignadosCount = baseHistorialPedidos.filter((pedido) => normalizedHistorialStatus(pedido.estado_final) === 'reasignado').length
  const filteredHistorialPedidos = historialStatusFilter === 'todos'
    ? baseHistorialPedidos
    : baseHistorialPedidos.filter((pedido) => normalizedHistorialStatus(pedido.estado_final) === historialStatusFilter)

  const toggleOrdersKpiFilter = (nextFilter: Exclude<OrdersKpiFilter, null>) => {
    if (isExternalDomiciliario && nextFilter === 'disponibles') {
      setActiveTab('mis-pedidos')
      setOrdersKpiFilter(null)
      return
    }

    if (activeTab === 'mis-pedidos' && nextFilter === 'entregados') {
      setMainTab('historial')
      setHistorialStatusFilter('entregado')
      setHistorialDateFilter(showAllDates ? '' : selectedDate)
      setOrdersKpiFilter(null)
      return
    }

    setOrdersKpiFilter((currentFilter) => currentFilter === nextFilter ? null : nextFilter)
    setActiveTab(nextFilter === 'disponibles' ? 'disponibles' : 'mis-pedidos')
  }

  const movePedidoToIndex = (draggedKey: string, targetIndex: number) => {
    setRouteOrder((currentOrder) => {
      const withoutDragged = currentOrder.filter((pedidoKey) => pedidoKey !== draggedKey)
      const boundedIndex = Math.max(0, Math.min(targetIndex, withoutDragged.length))

      if (withoutDragged[boundedIndex] === draggedKey) return currentOrder

      return [
        ...withoutDragged.slice(0, boundedIndex),
        draggedKey,
        ...withoutDragged.slice(boundedIndex)
      ]
    })
  }

  const handleRouteDragStart = (event: React.PointerEvent<HTMLButtonElement>, pedidoKey: string) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragState({ key: pedidoKey, startY: event.clientY, currentY: event.clientY })
  }

  const handleRouteDragMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragState) return

    event.preventDefault()
    setDragState((currentState) => currentState ? { ...currentState, currentY: event.clientY } : currentState)
  }

  const handleRouteDragEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragState) {
      const routeCards = Array.from(document.querySelectorAll<HTMLElement>('[data-pedido-route-key]'))
        .filter((card) => card.dataset.pedidoRouteKey !== dragState.key)
      const targetIndex = routeCards.findIndex((card) => {
        const cardBox = card.getBoundingClientRect()
        return event.clientY < cardBox.top + cardBox.height / 2
      })

      movePedidoToIndex(dragState.key, targetIndex === -1 ? routeCards.length : targetIndex)
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    setDragState(null)
  }

  const openResolveNovedad = (novedad: Novedad) => {
    setResolvingNovedad(novedad)
    setResolveAction('entregar')
    setResolveObservations('')
    setResolveEvidenceUrl(null)
    setResolveSignatureName('')
    setResolveSignatureDocument('')
    setAssignError(null)
  }

  const handleResolveEvidenceChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setResolveEvidenceUrl(URL.createObjectURL(file))
  }

  const handleResolveNovedad = async () => {
    if (!resolvingNovedad?.numero_pedido) {
      setAssignError('La novedad no tiene pedido asociado')
      return
    }

    const selectedAction = RESOLVE_NOVEDAD_ACTIONS.find((action) => action.value === resolveAction) || RESOLVE_NOVEDAD_ACTIONS[0]

    setSavingResolveNovedadId(resolvingNovedad.id_novedad)
    setAssignError(null)

    try {
      await resolverNovedad(
        session.access_token,
        resolvingNovedad.numero_pedido,
        resolvingNovedad.id_novedad,
        activeSucursalId,
        {
          solucion: selectedAction.solucion,
          observaciones: resolveObservations.trim() || undefined,
          nuevo_estado_pedido: selectedAction.nuevo_estado_pedido,
          evidencia_foto_url: resolveAction === 'entregar' ? resolveEvidenceUrl || undefined : undefined,
          firma_nombre: resolveAction === 'entregar' ? resolveSignatureName.trim() || undefined : undefined,
          firma_documento: resolveAction === 'entregar' ? resolveSignatureDocument.trim() || undefined : undefined
        }
      )

      setResolvingNovedad(null)
      setNovedadesRefreshKey((currentKey) => currentKey + 1)
      if (selectedAction.nuevo_estado_pedido === 'asignado') {
        setMainTab('ordenes')
        setActiveTab('mis-pedidos')
        await loadOrders()
      }
      if (selectedAction.nuevo_estado_pedido === 'entregado') {
        setHistorialRefreshKey((currentKey) => currentKey + 1)
      }
    } catch (err) {
      if (handleSessionExpired(err)) return

      setAssignError(err instanceof Error ? err.message : 'No se pudo resolver la novedad')
    } finally {
      setSavingResolveNovedadId(null)
    }
  }

  const openMainTab = (tab: 'ordenes' | 'mapa' | 'historial' | 'perfil') => {
    if (isExternalDomiciliario && tab === 'ordenes') {
      setActiveTab('mis-pedidos')
      setOrdersKpiFilter(null)
    }

    setMainTab(tab)
    setIsMenuOpen(false)
  }

  const handleMenuLogout = () => {
    setIsMenuOpen(false)
    onLogout()
  }

  return (
    <main className="app-shell">
      <section className="orders-view">
        {mainTab === 'ordenes' ? (
          <>
            <header className="mobile-topbar">
              <button type="button" aria-label="Abrir menu" onClick={() => setIsMenuOpen(true)}>
                <Menu size={22} />
              </button>
              <div className="topbar-brand">
                <img className="app-logo" src={APP_LOGO_URL} alt="PetalOps" />
                <span>PetalOps DomiApp</span>
              </div>
              <button type="button" className="logout-button" onClick={onLogout} aria-label="Cerrar sesión">
                <LogOut size={18} />
                <span>Salir</span>
              </button>
            </header>

            {isMenuOpen ? (
              <div className="hamburger-overlay" role="presentation" onClick={() => setIsMenuOpen(false)}>
                <aside
                  className="hamburger-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Menu principal"
                  onClick={(event) => event.stopPropagation()}
                >
                  <header className="hamburger-header">
                    <button type="button" aria-label="Cerrar menu" onClick={() => setIsMenuOpen(false)}>
                      <ArrowLeft size={20} />
                    </button>
                    <div>
                      <strong>{session.domiciliario.nombre_empleado}</strong>
                      <span>{tenantName}</span>
                    </div>
                  </header>

                  <section className="hamburger-summary" aria-label="Resumen de jornada">
                    <article>
                      <strong>{misPedidosPorFecha.length}</strong>
                      <span>Asignados</span>
                    </article>
                    <article>
                      <strong>{entregadosKpiCount}</strong>
                      <span>Entregados</span>
                    </article>
                    <article>
                      <strong>{noEntregadosPedidos.length}</strong>
                      <span>Novedades</span>
                    </article>
                  </section>

                  <nav className="hamburger-menu" aria-label="Opciones del menu">
                    <button type="button" onClick={() => openMainTab('ordenes')}>
                      <span><Package size={18} /> Pedidos</span>
                      <ChevronRight size={17} />
                    </button>
                    <button type="button" onClick={() => openMainTab('mapa')}>
                      <span><FileText size={18} /> Novedades</span>
                      <ChevronRight size={17} />
                    </button>
                    <button type="button" onClick={() => openMainTab('historial')}>
                      <span><History size={18} /> Historial</span>
                      <ChevronRight size={17} />
                    </button>
                    <button type="button" onClick={() => openMainTab('perfil')}>
                      <span><Settings size={18} /> Perfil y ajustes</span>
                      <ChevronRight size={17} />
                    </button>
                    <button type="button" className="hamburger-logout" onClick={handleMenuLogout}>
                      <span><LogOut size={18} /> Cerrar sesion</span>
                      <ChevronRight size={17} />
                    </button>
                  </nav>
                </aside>
              </div>
            ) : null}

        <section className="orders-hero">
          <div>
            <h1>Hola, {session.domiciliario.nombre_empleado.split(' ')[0]}</h1>
            <p>{selectedDateLabel}</p>
          </div>
          {tenantLogoUrl ? (
            <img className="hero-tenant-logo" src={tenantLogoUrl} alt={tenantName} />
          ) : null}
        </section>

        <nav className="orders-tabs" aria-label="Tipo de pedidos">
          {!isExternalDomiciliario ? (
            <button
              type="button"
              className={activeTab === 'disponibles' ? 'active' : undefined}
              onClick={() => {
                setActiveTab('disponibles')
                setOrdersKpiFilter(null)
              }}
            >
              Disponibles
            </button>
          ) : null}
          <button
            type="button"
            className={activeTab === 'mis-pedidos' ? 'active' : undefined}
            onClick={() => {
              setActiveTab('mis-pedidos')
              setOrdersKpiFilter(null)
            }}
          >
            Mis entregas
          </button>
        </nav>

        {activeTab === 'disponibles' ? (
          <section className="available-summary" aria-label="Resumen de pedidos disponibles">
            <strong>{availableCountLabel}</strong>
            <button
              type="button"
              className="orders-refresh-action"
              disabled={isLoading}
              onClick={() => loadOrders()}
            >
              <RefreshCw size={15} />
              Actualizar
            </button>
          </section>
        ) : (
          <section className="route-focus" aria-label="Siguiente accion">
            {nextRouteAction ? (
            <>
              <span><Navigation size={17} /></span>
              <div>
                <small>Proxima entrega</small>
                <strong>Pedido #{nextRouteAction.numero_pedido}</strong>
                <p>{nextRouteAction.barrio || nextRouteAction.direccion || 'Destino pendiente'} - {nextRouteAction.hora_entrega || 'Sin hora'}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (normalizedDeliveryStatus(nextRouteAction.estado_entrega) === 'en_ruta') {
                    setRoutePedido(nextRouteAction)
                    return
                  }

                  setSelectedPedido(nextRouteAction)
                }}
              >
                Ver pedido
              </button>
            </>
            ) : (
            <>
              <span><CheckCircle2 size={17} /></span>
              <div>
                <strong>Ruta al dia</strong>
                <p>No tienes entregas pendientes en esta fecha.</p>
              </div>
            </>
            )}
          </section>
        )}

        <section className="orders-toolbar">
          <label className="search-box">
            <Search size={18} />
            <span className="sr-only">Buscar pedido</span>
            <input
              type="search"
              placeholder="Buscar por pedido, cliente, barrio o direccion"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>
          <div className="toolbar-row">
          <div className="date-pill">
            <CalendarDays size={17} />
            <button
              type="button"
              className="date-display"
              onClick={() => {
                if (typeof dateInputRef.current?.showPicker === 'function') {
                  dateInputRef.current.showPicker()
                } else {
                  dateInputRef.current?.click()
                }
            }}
          >
              {showAllDates ? 'Todas las fechas' : formatCompactDate(selectedDate)}
            </button>
            <input
              ref={dateInputRef}
              type="date"
              aria-label="Fecha de entrega"
              value={selectedDate}
              onChange={(event) => {
                setSelectedDate(event.target.value)
                setShowAllDates(false)
              }}
            />
          </div>
          <button
            type="button"
            className={showAllDates ? 'all-dates-action active' : 'all-dates-action'}
            onClick={() => setShowAllDates((currentValue) => !currentValue)}
          >
            {showAllDates ? 'Elegir fecha' : 'Todas las fechas'}
          </button>
          </div>
        </section>

        {activeTab === 'mis-pedidos' ? (
          <section className="metric-grid route-metrics" aria-label="Filtros rapidos de ruta">
          <button
            type="button"
            className={ordersKpiFilter === 'asignados' ? 'active' : undefined}
            onClick={() => toggleOrdersKpiFilter('asignados')}
            aria-pressed={ordersKpiFilter === 'asignados'}
          >
            <span className="metric-icon purple">
              <LayoutList size={17} />
            </span>
            <strong>{routePickupLabel}</strong>
          </button>
          <button
            type="button"
            className={ordersKpiFilter === 'en_ruta' ? 'active' : undefined}
            onClick={() => toggleOrdersKpiFilter('en_ruta')}
            aria-pressed={ordersKpiFilter === 'en_ruta'}
          >
            <span className="metric-icon blue">
              <Bike size={17} />
            </span>
            <strong>{routeOnWayLabel}</strong>
          </button>
          <button
            type="button"
            className={ordersKpiFilter === 'entregados' ? 'active' : undefined}
            onClick={() => toggleOrdersKpiFilter('entregados')}
            aria-pressed={ordersKpiFilter === 'entregados'}
          >
            <span className="metric-icon green">
              <CheckCircle2 size={17} />
            </span>
            <strong>{routeDeliveredLabel}</strong>
          </button>
          </section>
        ) : null}

        {isLoading ? <p className="status-message">Cargando pedidos...</p> : null}
        {assignSuccess ? (
          <div className="status-card success-action-card">
            <p>{assignSuccess}</p>
            {showAssignRouteAction ? (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('mis-pedidos')
                  setOrdersKpiFilter(null)
                  setShowAssignRouteAction(false)
                }}
              >
                Ir a Mis entregas
              </button>
            ) : null}
          </div>
        ) : null}
        {assignError ? <p className="status-message error-message">{assignError}</p> : null}
        {error ? (
          <div className="status-card">
            <p>{error}</p>
            <button type="button" onClick={loadOrders}>
              Reintentar
            </button>
          </div>
        ) : null}

        {!isLoading && !error ? (
          <div className="orders-list">
            {orderedPedidos.length ? (
              orderedPedidos.map((pedido, pedidoIndex) => {
                const deliveryStatus = normalizedDeliveryStatus(pedido.estado_entrega)
                const isAssigned = deliveryStatus === 'pendiente' || deliveryStatus === 'asignado'
                const isOnWay = deliveryStatus === 'en_ruta'
                const statusLabel = activeTab === 'disponibles' ? 'Disponible' : visualStatusLabel(pedido.estado_entrega)

                return (
                <article
                  key={pedido.numero_pedido ?? `${pedido.destinatario}-${pedido.direccion}`}
                  data-pedido-route-key={activeTab === 'mis-pedidos' ? pedidoRouteKey(pedido) : undefined}
                  style={dragState?.key === pedidoRouteKey(pedido)
                    ? { transform: `translateY(${dragState.currentY - dragState.startY}px) scale(1.02)` }
                    : undefined}
                  className={[
                    activeTab === 'mis-pedidos' ? 'order-card clickable-card route-sortable-card' : 'order-card clickable-card',
                    deliveryStatus === 'entregado' ? 'delivered-order-card' : '',
                    deliveryStatus === 'no_entregado' ? 'not-delivered-order-card' : '',
                    dragState?.key === pedidoRouteKey(pedido) ? 'dragging' : ''
                  ].filter(Boolean).join(' ')}
                  onClick={() => {
                    if (activeTab === 'disponibles') {
                      setSelectedPedido(pedido)
                      return
                    }

                    if (deliveryStatus === 'en_ruta' || deliveryStatus === 'entregado' || deliveryStatus === 'no_entregado') {
                      setRoutePedido(pedido)
                      setSelectedPedido(null)
                      return
                    }

                    setSelectedPedido(pedido)
                  }}
                >
                  <div className="order-image-wrap">
                    {activeTab === 'mis-pedidos' ? (
                      <strong
                        className={[
                          'delivery-sequence',
                          deliveryStatus === 'entregado' ? 'delivered-sequence' : '',
                          deliveryStatus === 'no_entregado' ? 'not-delivered-sequence' : ''
                        ].filter(Boolean).join(' ')}
                        aria-label={`Entrega ${pedidoIndex + 1}`}
                      >
                        {pedidoIndex + 1}
                      </strong>
                    ) : null}
                    <img
                      src={pedido.imagen_arreglo || pedido.imagenes_arreglo?.[0] || APP_LOGO_URL}
                      alt={pedido.arreglo || `Pedido ${pedido.numero_pedido}`}
                    />
                  </div>
                  <div className="order-content">
                    {activeTab === 'mis-pedidos' && deliveryStatus === 'entregado' ? (
                      <span className="delivered-watermark">Entregado</span>
                    ) : null}
                    {activeTab === 'mis-pedidos' && deliveryStatus === 'no_entregado' ? (
                      <span className="not-delivered-watermark">No entregado</span>
                    ) : null}
                    <div className="order-topline">
                      <strong>#{pedido.numero_pedido}</strong>
                      {activeTab === 'mis-pedidos' ? (
                        <button
                          type="button"
                          className="route-drag-handle"
                          aria-label={`Mover pedido ${pedido.numero_pedido}`}
                          onClick={(event) => event.stopPropagation()}
                          onPointerDown={(event) => handleRouteDragStart(event, pedidoRouteKey(pedido))}
                          onPointerMove={handleRouteDragMove}
                          onPointerUp={handleRouteDragEnd}
                          onPointerCancel={handleRouteDragEnd}
                        >
                          <GripVertical size={17} />
                        </button>
                      ) : null}
                      <span className="delivery-window">
                        <Clock3 size={14} />
                        {pedido.hora_entrega || 'Sin hora'}
                      </span>
                    </div>
                    <h2>{pedido.destinatario}</h2>
                    <p className="order-arrangement">{pedido.arreglo || 'Arreglo sin especificar'}</p>
                    <p className="order-tenant">{tenantName}</p>
                    <p>
                      <MapPin size={14} />
                      {pedido.direccion}
                    </p>
                    <p>
                      <Package size={14} />
                      Zona: {pedido.zona || 'N/A'} | Barrio: {pedido.barrio || 'Sin barrio'}
                    </p>
                    <div className={activeTab === 'mis-pedidos' ? 'order-actions assigned-order-actions-row' : 'order-actions'}>
                      <CallClient phone={pedido.telefono_destinatario} className="phone-chip" showNumber />
                      {activeTab === 'disponibles' ? (
                        <button
                          type="button"
                          disabled={assigningPedido === pedido.numero_pedido}
                          onClick={(event) => {
                            event.stopPropagation()
                            handleAsignarme(pedido.numero_pedido)
                          }}
                        >
                          <Hand size={16} />
                          {assigningPedido === pedido.numero_pedido ? 'Asignando...' : 'Asignarme'}
                        </button>
                      ) : (
                        <div className="assigned-actions">
                          <strong className="order-status">{statusLabel}</strong>
                          {isAssigned ? (
                            <>
                              <button
                                type="button"
                                className="return-action"
                                disabled={returningPedido === pedido.numero_pedido}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleDevolver(pedido.numero_pedido)
                                }}
                              >
                                <ArrowLeft size={15} />
                                {returningPedido === pedido.numero_pedido ? 'Devolviendo...' : 'Devolver'}
                              </button>
                              <button
                                type="button"
                                disabled={startingPedido === pedido.numero_pedido}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleIniciarEntrega(pedido.numero_pedido)
                                }}
                              >
                                {startingPedido === pedido.numero_pedido ? 'Iniciando...' : 'Iniciar entrega'}
                              </button>
                            </>
                          ) : null}
                          {isOnWay ? (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                openDeliveryProof(pedido)
                              }}
                            >
                              Confirmar entrega
                            </button>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
                )
              })
            ) : (
              <div className="status-card empty-orders-card">
                <strong>{ordersEmptyState.title}</strong>
                <p>{ordersEmptyState.message}</p>
                <button type="button" onClick={ordersEmptyState.action}>
                  {ordersEmptyState.actionLabel}
                </button>
                {firstAvailableDate ? (
                  <button
                    type="button"
                    className="secondary-empty-action"
                    onClick={() => {
                      setSelectedDate(firstAvailableDate)
                      setShowAllDates(false)
                    }}
                  >
                    Ver pedidos del {formatDateLabel(firstAvailableDate)}
                  </button>
                ) : null}
              </div>
            )}
          </div>
        ) : null}
          </>
        ) : null}

        {mainTab === 'mapa' ? (
          <section className="novedades-view" aria-label="Novedades">
            <header className="profile-topbar">
              <button type="button" aria-label="Menu" onClick={() => setIsMenuOpen(true)}>
                <Menu size={22} />
              </button>
              <strong>Novedades</strong>
              <span aria-hidden="true" />
            </header>

            <section className="history-hero">
              <div>
                <h1>Novedades</h1>
                <p>Gestiona casos reportados en entregas</p>
              </div>
              {tenantLogoUrl ? (
                <img className="hero-tenant-logo" src={tenantLogoUrl} alt={tenantName} />
              ) : null}
            </section>

            <section className="history-search">
              <label className="search-box">
                <Search size={18} />
                <span className="sr-only">Buscar novedad</span>
                <input
                  type="search"
                  placeholder="Buscar pedido, cliente o zona"
                  value={novedadesSearchTerm}
                  onChange={(event) => setNovedadesSearchTerm(event.target.value)}
                />
              </label>
              <button
                type="button"
                className="history-filter-button"
                onClick={() => setNovedadesRefreshKey((currentKey) => currentKey + 1)}
              >
                <Search size={15} />
                Buscar
              </button>
            </section>

            <section className="history-filters" aria-label="Estado de novedades">
              {NOVEDAD_ESTADO_FILTROS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={novedadesEstado === filter.value ? 'active' : undefined}
                  onClick={() => setNovedadesEstado(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </section>

            <section className="history-filters novedades-periods" aria-label="Periodo de novedades">
              {NOVEDAD_PERIODO_FILTROS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={novedadesPeriodo === filter.value ? 'active' : undefined}
                  onClick={() => setNovedadesPeriodo(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </section>

            <section className="history-metrics" aria-label="Resumen de novedades">
              <article className="con-novedad">
                <span><FileText size={17} /></span>
                <div>
                  <small>Abiertas</small>
                  <strong>{novedades.filter((novedad) => novedad.estado_novedad === 'abierta').length}</strong>
                </div>
              </article>
              <article className="entregado">
                <span><CheckCircle2 size={17} /></span>
                <div>
                  <small>Resueltas</small>
                  <strong>{novedades.filter((novedad) => novedad.estado_novedad === 'resuelta').length}</strong>
                </div>
              </article>
              <article className="cancelado">
                <span><EyeOff size={17} /></span>
                <div>
                  <small>Canceladas</small>
                  <strong>{novedades.filter((novedad) => novedad.estado_novedad === 'cancelada').length}</strong>
                </div>
              </article>
              <article className="reasignado">
                <span><Package size={17} /></span>
                <div>
                  <small>Total</small>
                  <strong>{novedades.length}</strong>
                </div>
              </article>
            </section>

            {isLoadingNovedades ? <p className="status-message">Cargando novedades...</p> : null}
            {assignError && mainTab === 'mapa' ? <p className="status-message error-message">{assignError}</p> : null}
            {novedadesError ? (
              <div className="status-card">
                <p>{novedadesError}</p>
                <button type="button" onClick={() => setNovedadesRefreshKey((currentKey) => currentKey + 1)}>
                  Reintentar
                </button>
              </div>
            ) : null}

            {!isLoadingNovedades && !novedadesError ? (
              <div className="novedades-list">
                {novedades.length ? (
                  novedades.map((novedad) => {
                    const estadoLabel = NOVEDAD_ESTADO_FILTROS.find((filter) => filter.value === novedad.estado_novedad)?.label || novedad.estado_novedad
                    const issueText = novedad.motivo || novedad.tipo_novedad || 'Novedad reportada'
                    const descriptionText = novedad.descripcion || 'Sin descripcion'
                    const reportedLabel = eventDateTimeLabel(novedad.reportada_en) || 'Sin fecha'
                    const resolvedLabel = eventDateTimeLabel(novedad.resuelta_en) || null

                    return (
                      <article key={novedad.id_novedad} className="novedad-card">
                        <img
                          src={novedad.imagen_arreglo || novedad.imagenes_arreglo?.[0] || APP_LOGO_URL}
                          alt={novedad.arreglo || `Pedido ${novedad.numero_pedido}`}
                        />
                        <div className="novedad-card-content">
                          <div className="novedad-card-topline">
                            <strong>#{novedad.numero_pedido ?? 'N/A'}</strong>
                            <span className={`novedad-status ${novedad.estado_novedad}`}>{estadoLabel}</span>
                          </div>
                          <h2>{novedad.destinatario || novedad.cliente || 'Cliente sin nombre'}</h2>
                          <p className="order-arrangement">{novedad.arreglo || 'Arreglo sin especificar'}</p>
                          <p>
                            <MapPin size={13} />
                            {novedad.direccion || 'Sin direccion'}
                          </p>
                          <p>
                            <FileText size={13} />
                            {issueText}: {descriptionText}
                          </p>
                          <div className="novedad-meta">
                            <span>Reportada: {reportedLabel}</span>
                            {resolvedLabel ? <span>Resuelta: {resolvedLabel}</span> : null}
                          </div>
                          <div className="novedad-actions">
                            {novedad.puede_contactar_cliente && phoneHref(novedad.telefono_destinatario) ? (
                              <>
                                <CallClient phone={novedad.telefono_destinatario} />
                                <a href={`https://wa.me/${String(novedad.telefono_destinatario || '').replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
                                  <MessageSquare size={14} />
                                  WhatsApp
                                </a>
                              </>
                            ) : null}
                            {novedad.evidencia_foto_url ? (
                              <a href={novedad.evidencia_foto_url} target="_blank" rel="noreferrer">
                                <Eye size={14} />
                                Evidencia
                              </a>
                            ) : null}
                            {novedad.estado_novedad === 'abierta' ? (
                              <button type="button" onClick={() => openResolveNovedad(novedad)}>
                                <CheckCircle2 size={14} />
                                Resolver
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    )
                  })
                ) : (
                  <div className="status-card">
                    <p>No hay novedades para estos filtros.</p>
                  </div>
                )}
              </div>
            ) : null}
          </section>
        ) : null}

        {mainTab === 'historial' ? (
          <section className="history-view" aria-label="Historial de entregas">
            <header className="profile-topbar">
              <button type="button" aria-label="Menu" onClick={() => setIsMenuOpen(true)}>
                <Menu size={22} />
              </button>
              <strong>Historial</strong>
              <span aria-hidden="true" />
            </header>

            <section className="history-hero">
              <div>
                <h1>Hola, {session.domiciliario.nombre_empleado.split(' ')[0]}</h1>
                <p>Revisa tu historial de entregas</p>
              </div>
              {tenantLogoUrl ? (
                <img className="hero-tenant-logo" src={tenantLogoUrl} alt={tenantName} />
              ) : null}
            </section>

            <section className="history-tabs" aria-label="Tipo de pedidos">
              {!isExternalDomiciliario ? (
                <button type="button" onClick={() => setMainTab('ordenes')}>
                  <Package size={14} />
                  Disponibles
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setMainTab('ordenes')
                  setActiveTab('mis-pedidos')
                }}
              >
                <Clipboard size={14} />
                Mis entregas
              </button>
              <button type="button" className="active">
                <History size={14} />
                Historial
              </button>
            </section>

            <section className="history-search">
              <label className="search-box">
                <Search size={18} />
                <span className="sr-only">Buscar en historial</span>
                <input
                  type="search"
                  placeholder="Buscar pedido, cliente o direccion"
                  value={historialSearchTerm}
                  onChange={(event) => setHistorialSearchTerm(event.target.value)}
                />
              </label>
              <label className="history-date-filter">
                <CalendarDays size={15} />
                <span className="sr-only">Filtrar historial por fecha</span>
                <input
                  type="date"
                  value={historialDateFilter}
                  onChange={(event) => setHistorialDateFilter(event.target.value)}
                />
              </label>
            </section>

            <section className="history-filters" aria-label="Filtros del historial">
              {HISTORIAL_FILTROS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={historialPeriodo === filter.value ? 'active' : undefined}
                  onClick={() => {
                    setHistorialPeriodo(filter.value)
                    setHistorialDateFilter('')
                  }}
                >
                  {filter.label}
                </button>
              ))}
              {historialDateFilter ? (
                <button type="button" onClick={() => setHistorialDateFilter('')}>
                  Limpiar fecha
                </button>
              ) : null}
            </section>

            <section className="history-metrics" aria-label="Filtrar historial por estado">
              <button
                type="button"
                className={`history-metric-card entregado ${historialStatusFilter === 'entregado' ? 'active' : ''}`}
                onClick={() => setHistorialStatusFilter(historialStatusFilter === 'entregado' ? 'todos' : 'entregado')}
              >
                <span><CheckCircle2 size={17} /></span>
                <div>
                  <small>Entregados</small>
                  <strong>{historialEntregadosCount}</strong>
                </div>
              </button>
              <button
                type="button"
                className={`history-metric-card con-novedad ${historialStatusFilter === 'con_novedad' ? 'active' : ''}`}
                onClick={() => setHistorialStatusFilter(historialStatusFilter === 'con_novedad' ? 'todos' : 'con_novedad')}
              >
                <span><FileText size={17} /></span>
                <div>
                  <small>Novedades</small>
                  <strong>{historialConNovedadCount}</strong>
                </div>
              </button>
              <button
                type="button"
                className={`history-metric-card cancelado ${historialStatusFilter === 'cancelado' ? 'active' : ''}`}
                onClick={() => setHistorialStatusFilter(historialStatusFilter === 'cancelado' ? 'todos' : 'cancelado')}
              >
                <span><EyeOff size={17} /></span>
                <div>
                  <small>Cancelados</small>
                  <strong>{historialCanceladosCount}</strong>
                </div>
              </button>
              <button
                type="button"
                className={`history-metric-card reasignado ${historialStatusFilter === 'reasignado' ? 'active' : ''}`}
                onClick={() => setHistorialStatusFilter(historialStatusFilter === 'reasignado' ? 'todos' : 'reasignado')}
              >
                <span><Radio size={17} /></span>
                <div>
                  <small>Reasignados</small>
                  <strong>{historialReasignadosCount}</strong>
                </div>
              </button>
            </section>

            {isLoadingHistorial ? <p className="status-message">Cargando historial...</p> : null}
            {historialError ? (
              <div className="status-card">
                <p>{historialError}</p>
                <button type="button" onClick={() => setHistorialRefreshKey((currentKey) => currentKey + 1)}>
                  Reintentar
                </button>
              </div>
            ) : null}

            {!isLoadingHistorial && !historialError ? (
              <div className="history-list">
                {filteredHistorialPedidos.length ? (
                  filteredHistorialPedidos.map((pedido) => {
                    const estadoFinal = normalizedHistorialStatus(pedido.estado_final)
                    const estadoLabel = HISTORIAL_ESTADO_LABEL[estadoFinal] || estadoFinal
                    const detailText = pedido.novedad || pedido.observaciones
                    const scheduledDate = historialScheduledDate(pedido)
                    const deliveredDate = historialDeliveredDate(pedido)
                    const deliveredOffSchedule = isHistorialOffSchedule(pedido)

                    return (
                      <article key={pedido.numero_pedido ?? `${pedido.destinatario}-${pedido.fecha_entrega}`} className="history-card">
                        <img
                          src={pedido.imagen_arreglo || pedido.imagenes_arreglo?.[0] || APP_LOGO_URL}
                          alt={pedido.arreglo || `Pedido ${pedido.numero_pedido}`}
                        />
                        <div className="history-card-content">
                          <strong className="history-order-number">#{pedido.numero_pedido ?? 'N/A'}</strong>
                          <h2>{pedido.destinatario || pedido.cliente || 'Cliente sin nombre'}</h2>
                          <p className="order-arrangement">{pedido.arreglo || 'Arreglo sin especificar'}</p>
                          <div className="history-location">
                            <span><MapPin size={12} /> {pedido.direccion || 'Sin direccion'}</span>
                            <span><Package size={12} /> {pedido.barrio || 'Sin barrio'}</span>
                          </div>
                          {detailText && ['con_novedad', 'cancelado', 'reasignado'].includes(estadoFinal) ? (
                            <p className="history-detail">
                              <FileText size={14} />
                              {detailText}
                            </p>
                          ) : null}
                        </div>
                        <span className={`history-status ${estadoFinal}`}>{estadoLabel}</span>
                        <div className="history-timeline">
                          <div>
                            <span>Programado</span>
                            <strong>{formatDateControl(scheduledDate) || 'N/A'}</strong>
                            <small>{pedido.hora_entrega || 'Sin hora'}</small>
                          </div>
                          <div className={deliveredOffSchedule ? 'off-schedule-delivery' : undefined}>
                            <span>{estadoFinal === 'cancelado' ? 'Cancelado' : 'Entregado'}</span>
                            <strong>{formatDateControl(deliveredDate) || 'N/A'}</strong>
                            <small>{pedido.hora_entregado || 'N/A'}</small>
                          </div>
                        </div>
                        <CallClient phone={pedido.telefono_destinatario} className="history-phone" showNumber />
                        {pedido.numero_pedido != null ? (
                          <div className="history-actions">
                            <button type="button" onClick={() => setEvidencePedidoNumber(pedido.numero_pedido)}>
                              <Eye size={13} />
                              Ver evidencias
                            </button>
                          </div>
                        ) : null}
                      </article>
                    )
                  })
                ) : (
                  <div className="status-card">
                    <p>No hay pedidos en el historial para este filtro.</p>
                  </div>
                )}
              </div>
            ) : null}
          </section>
        ) : null}

        {mainTab === 'perfil' ? (
          <section className="profile-view" aria-label="Perfil del domiciliario">
            <header className="profile-topbar">
              <button type="button" aria-label="Menu" onClick={() => setIsMenuOpen(true)}>
                <Menu size={22} />
              </button>
              <strong>Mi perfil</strong>
              <span aria-hidden="true" />
            </header>

            <section className="profile-card">
              <div className="profile-avatar" aria-label="Foto de perfil">
                {profilePhotoPreviewUrl || session.domiciliario.foto_url ? (
                  <img src={profilePhotoPreviewUrl || session.domiciliario.foto_url || ''} alt={session.domiciliario.nombre_empleado} />
                ) : (
                  profileInitials
                )}
              </div>
              <input
                ref={profilePhotoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleProfilePhotoChange}
              />
              <div className="profile-identity">
                <strong>{session.domiciliario.nombre_empleado}</strong>
                <span>{session.domiciliario.cargo || 'Domiciliario'}</span>
                {isUploadingProfilePhoto ? <small>Subiendo foto...</small> : null}
                {!session.domiciliario.foto_url || isUploadingProfilePhoto ? (
                  <button
                    type="button"
                    className="profile-photo-action"
                    onClick={() => profilePhotoInputRef.current?.click()}
                    disabled={isUploadingProfilePhoto}
                  >
                    <Camera size={14} />
                    {isUploadingProfilePhoto ? 'Subiendo foto...' : 'Agregar foto'}
                  </button>
                ) : null}
              </div>
            </section>

            <section className="profile-info" aria-label="Informacion del domiciliario">
              <article>
                <span><User size={16} /> Usuario</span>
                <strong>{session.domiciliario.usuario || 'Sin usuario'}</strong>
              </article>
              <article>
                <span><MessageSquare size={16} /> Email</span>
                <strong>{session.domiciliario.email || 'Sin email'}</strong>
              </article>
              <article>
                <span><ShieldCheck size={16} /> Cargo</span>
                <strong>{session.domiciliario.cargo || 'Domiciliario'}</strong>
              </article>
              <article>
                <span><Package size={16} /> Empresa</span>
                <strong>{tenantName}</strong>
              </article>
              <article>
                <span><MapPin size={16} /> Sucursal</span>
                <strong>{activeSucursalId || 'N/A'}</strong>
              </article>
              <article>
                <span><FileText size={16} /> ID empleado</span>
                <strong>{session.domiciliario.id_empleado}</strong>
              </article>
            </section>

            <section className="profile-actions" aria-label="Acciones de perfil">
              <button type="button" onClick={onLogout}>
                <LogOut size={17} />
                Cerrar sesion
              </button>
            </section>
          </section>
        ) : null}

        {mainTab !== 'ordenes' && isMenuOpen ? (
          <div className="hamburger-overlay" role="presentation" onClick={() => setIsMenuOpen(false)}>
            <aside
              className="hamburger-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu principal"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="hamburger-header">
                <button type="button" aria-label="Cerrar menu" onClick={() => setIsMenuOpen(false)}>
                  <ArrowLeft size={20} />
                </button>
                <div>
                  <strong>{session.domiciliario.nombre_empleado}</strong>
                  <span>{tenantName}</span>
                </div>
              </header>

              <section className="hamburger-summary" aria-label="Resumen de jornada">
                <article>
                  <strong>{misPedidosPorFecha.length}</strong>
                  <span>Asignados</span>
                </article>
                <article>
                  <strong>{entregadosKpiCount}</strong>
                  <span>Entregados</span>
                </article>
                <article>
                  <strong>{noEntregadosPedidos.length}</strong>
                  <span>Novedades</span>
                </article>
              </section>

              <nav className="hamburger-menu" aria-label="Opciones del menu">
                <button type="button" onClick={() => openMainTab('ordenes')}>
                  <span><Package size={18} /> Pedidos</span>
                  <ChevronRight size={17} />
                </button>
                <button type="button" onClick={() => openMainTab('mapa')}>
                  <span><FileText size={18} /> Novedades</span>
                  <ChevronRight size={17} />
                </button>
                <button type="button" onClick={() => openMainTab('historial')}>
                  <span><History size={18} /> Historial</span>
                  <ChevronRight size={17} />
                </button>
                <button type="button" onClick={() => openMainTab('perfil')}>
                  <span><Settings size={18} /> Perfil y ajustes</span>
                  <ChevronRight size={17} />
                </button>
                <button type="button" className="hamburger-logout" onClick={handleMenuLogout}>
                  <span><LogOut size={18} /> Cerrar sesion</span>
                  <ChevronRight size={17} />
                </button>
              </nav>
            </aside>
          </div>
        ) : null}

        {selectedPedido ? (
          <div className="detail-overlay" role="dialog" aria-modal="true" aria-label="Detalle del pedido">
            <section className="detail-panel">
              <header className="detail-topbar">
                <button type="button" aria-label="Cerrar detalle" onClick={() => setSelectedPedido(null)}>
                  <ArrowLeft size={21} />
                </button>
                <strong>Detalle de orden</strong>
                <span aria-hidden="true" />
              </header>

              <div className="detail-body">
                <div className="detail-badges">
                  <span>#{selectedPedido.numero_pedido}</span>
                  <strong>{detailStatusLabel(selectedPedido.estado_entrega)}</strong>
                </div>

                <figure className="detail-product">
                  <img
                    src={selectedPedido.imagen_arreglo || selectedPedido.imagenes_arreglo?.[0] || APP_LOGO_URL}
                    alt={selectedPedido.arreglo || `Pedido ${selectedPedido.numero_pedido}`}
                  />
                </figure>

                <section className="detail-product-title">
                  <h2>{selectedPedido.arreglo || 'Arreglo sin especificar'}</h2>
                </section>

                <section className="delivery-info">
                  <h3>Información de entrega</h3>
                  <article>
                    <MapPin size={20} />
                    <div>
                      <span>Dirección</span>
                      <strong>{selectedPedido.direccion || 'Sin dirección'}</strong>
                      <small>
                        Zona {selectedPedido.zona || 'N/A'} · Barrio {selectedPedido.barrio || 'N/A'}
                      </small>
                    </div>
                  </article>
                  <article>
                    <Clock3 size={20} />
                    <div>
                      <span>Hora de entrega</span>
                      <strong>{selectedPedido.hora_entrega || 'Sin hora'}</strong>
                      <small>{formatDateControl(dateOnly(selectedPedido.fecha_entrega))}</small>
                    </div>
                  </article>
                  <article>
                    <User size={20} />
                    <div>
                      <span>Cliente</span>
                      <strong>{selectedPedido.destinatario || 'Sin destinatario'}</strong>
                      <CallClient phone={selectedPedido.telefono_destinatario} className="client-call" showNumber />
                    </div>
                  </article>
                  <article>
                    <MessageSquare size={20} />
                    <div>
                      <span>Nota del cliente</span>
                      <strong>Sin mensaje</strong>
                    </div>
                  </article>
                </section>
              </div>

              {activeTab === 'mis-pedidos' && ['pendiente', 'asignado'].includes(normalizedDeliveryStatus(selectedPedido.estado_entrega)) ? (
                <button
                  type="button"
                  className="start-delivery"
                  disabled={startingPedido === selectedPedido.numero_pedido}
                  onClick={() => handleIniciarEntrega(selectedPedido.numero_pedido)}
                >
                  {startingPedido === selectedPedido.numero_pedido ? 'Iniciando...' : 'Iniciar entrega'}
                </button>
              ) : null}
            </section>
          </div>
        ) : null}

        {routePedido ? (
          <div className="route-overlay" role="dialog" aria-modal="true" aria-label="Entrega en curso">
            <section className="route-view">
              <header className="route-topbar">
                <button type="button" aria-label="Volver" onClick={() => setRoutePedido(null)}>
                  <ArrowLeft size={21} />
                </button>
                <div>
                  <strong>PetalOps</strong>
                  <span>Entrega en curso</span>
                </div>
                <button type="button" aria-label="Opciones" onClick={() => setIsMenuOpen(true)}>
                  <Menu size={20} />
                </button>
              </header>

              <section className="route-order">
                <img
                  src={routePedido.imagen_arreglo || routePedido.imagenes_arreglo?.[0] || APP_LOGO_URL}
                  alt={routePedido.arreglo || `Pedido ${routePedido.numero_pedido}`}
                />
                <div>
                  <strong>PO-{routePedido.numero_pedido}</strong>
                  <span>{routePedido.arreglo || 'Arreglo sin especificar'}</span>
                  <small>{routePedido.destinatario || 'Cliente sin nombre'}</small>
                </div>
                <CallClient phone={routePedido.telefono_destinatario} iconOnly />
              </section>

              <section className="route-stats">
                <article>
                  <Clock3 size={18} />
                  <div>
                    <span>Hora de entrega</span>
                    <strong>{routePedido.hora_entrega || 'Sin hora'}</strong>
                    <small>{formatDateControl(dateOnly(routePedido.fecha_entrega))}</small>
                  </div>
                </article>
                <article>
                  <MapPin size={18} />
                  <div>
                    <span>Parada</span>
                    <strong>{currentRouteIndex >= 0 ? currentRouteIndex + 1 : 1}</strong>
                    <small>{routePedido.barrio || 'Sin barrio'}</small>
                  </div>
                </article>
              </section>

              <section className="current-destination" aria-label="Destino actual">
                <div className="destination-heading">
                  <span>
                    <MapPin size={18} />
                  </span>
                  <div>
                    <small>Destino actual</small>
                    <strong>{routePedido.direccion || 'Sin dirección'}</strong>
                    <p>
                      {routePedido.barrio || 'Sin barrio'}
                      {routePedido.zona ? ` · Zona ${routePedido.zona}` : ''}
                    </p>
                  </div>
                </div>

                <div className="destination-facts">
                  <article>
                    <User size={15} />
                    <span>{routePedido.destinatario || 'Cliente sin nombre'}</span>
                  </article>
                  <article>
                    <Package size={15} />
                    <span>{routePedido.arreglo || 'Arreglo sin especificar'}</span>
                  </article>
                  <article>
                    <Clock3 size={15} />
                    <span>Entrega programada: {routePedido.hora_entrega || 'Sin hora'}</span>
                  </article>
                </div>

                <div className="destination-actions">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(routePedido.direccion || '')}
                  >
                    <Clipboard size={15} />
                    Copiar dirección
                  </button>
                  <CallClient phone={routePedido.telefono_destinatario} />
                  <a href={wazeUrl(routePedido.direccion)} target="_blank" rel="noreferrer">
                    <Navigation size={15} />
                    Abrir en Waze
                  </a>
                </div>
              </section>

              <section className="route-tracking">
                <h2>Seguimiento del pedido</h2>
                {[
                  ['asignado', 'Asignado', 'El pedido esta listo para salir a ruta'],
                  ['en_ruta', 'En camino', 'Te diriges al destino'],
                  ['entregado', 'Entregado', 'Entrega confirmada']
                ].map(([stepKey, label, description], stepIndex) => {
                  const currentIndex = deliveryStepIndex(routePedido.estado_entrega)
                  const stepState = deliveryStepState(stepIndex, currentIndex, routePedido.estado_entrega)
                  const stepTime = deliveryStepTime(routePedido, stepKey as DeliveryStepKey)

                  return (
                    <article key={label} className={`tracking-step ${stepState}`}>
                      <span>{stepState === 'done' ? <CheckCircle2 size={16} /> : stepIndex + 1}</span>
                      <div>
                        <strong>{label}</strong>
                        <small>{description}</small>
                      </div>
                      <em>{stepTime || 'Pendiente'}</em>
                    </article>
                  )
                })}
              </section>

              {normalizedDeliveryStatus(routePedido.estado_entrega) === 'no_entregado' ? (
                <section className="reported-issue-card" aria-label="Novedad reportada">
                  <div className="reported-issue-heading">
                    <span>
                      <FileText size={18} />
                    </span>
                    <div>
                      <small>Novedad reportada</small>
                      <strong>{pedidoNovedadInfo(routePedido).motivo}</strong>
                    </div>
                  </div>
                  {pedidoNovedadInfo(routePedido).descripcion ? (
                    <p>{pedidoNovedadInfo(routePedido).descripcion}</p>
                  ) : null}
                  {pedidoNovedadInfo(routePedido).evidenciaFotoUrl ? (
                    <img src={pedidoNovedadInfo(routePedido).evidenciaFotoUrl || ''} alt="Evidencia de la novedad" />
                  ) : null}
                </section>
              ) : null}

              {!['entregado', 'no_entregado'].includes(normalizedDeliveryStatus(routePedido.estado_entrega)) ? (
                <button
                  type="button"
                  className="report-issue-action"
                  onClick={() => openNovedadReport(routePedido)}
                >
                  <FileText size={17} />
                  Reportar novedad
                </button>
              ) : null}

              <button
                type="button"
                className="complete-delivery-action"
                disabled={
                  deliveringPedido === routePedido.numero_pedido ||
                  ['entregado', 'no_entregado'].includes(normalizedDeliveryStatus(routePedido.estado_entrega))
                }
                onClick={() => openDeliveryProof(routePedido)}
              >
                {normalizedDeliveryStatus(routePedido.estado_entrega) === 'no_entregado'
                  ? 'Novedad reportada'
                  : deliveryStepIndex(routePedido.estado_entrega) >= 2
                  ? 'Pedido entregado'
                  : deliveringPedido === routePedido.numero_pedido
                    ? 'Guardando...'
                    : 'Confirmar entrega'}
              </button>

              <section className="next-destination">
                <span>Siguiente destino</span>
                {nextRoutePedido ? (
                  <>
                    <strong>{nextRoutePedido.direccion || 'Sin dirección'}</strong>
                    <p>
                      #{nextRoutePedido.numero_pedido} · {nextRoutePedido.destinatario || 'Sin cliente'}
                    </p>
                    <p>
                      Zona {nextRoutePedido.zona || 'N/A'} · Barrio {nextRoutePedido.barrio || 'N/A'}
                    </p>
                  </>
                ) : (
                  <>
                    <strong>No hay más pedidos en la ruta</strong>
                    <p>Cuando marques este pedido como entregado, tu ruta quedará al día.</p>
                  </>
                )}
              </section>

            </section>
          </div>
        ) : null}

        {evidencePedidoNumber !== null ? (
          <DeliveryEvidenceModal key={evidencePedidoNumber} numeroPedido={evidencePedidoNumber}
            token={session.access_token} onClose={() => setEvidencePedidoNumber(null)} />
        ) : null}

        {proofPedido ? (
          <div className="proof-overlay" role="dialog" aria-modal="true" aria-label="Prueba de entrega">
            <section className="proof-view">
              <header className="proof-topbar">
                <button type="button" aria-label="Volver" disabled={isPreparingProof} onClick={() => setProofPedido(null)}>
                  <ArrowLeft size={21} />
                </button>
                <strong>Prueba de entrega</strong>
                <span aria-hidden="true" />
              </header>

              <section className="proof-order">
                <img
                  src={proofPedido.imagen_arreglo || proofPedido.imagenes_arreglo?.[0] || APP_LOGO_URL}
                  alt={proofPedido.arreglo || `Pedido ${proofPedido.numero_pedido}`}
                />
                <div>
                  <strong>PO-{proofPedido.numero_pedido}</strong>
                  <span>{proofPedido.arreglo || 'Arreglo sin especificar'}</span>
                </div>
                <em>{detailStatusLabel(proofPedido.estado_entrega)}</em>
              </section>

              <section className="proof-section">
                <h2>Foto de entrega</h2>
                {proofPhotoUrl ? <img
                  className="proof-photo"
                  src={proofPhotoUrl}
                  alt="Foto de entrega"
                /> : <p>Aún no has seleccionado una foto de entrega.</p>}
                <input
                  ref={proofPhotoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isPreparingProof}
                  capture="environment"
                  className="sr-only"
                  onChange={handleProofPhotoChange}
                />
                <button
                  type="button"
                  className="proof-link-action"
                  aria-label="Tomar foto de entrega con la camara"
                  disabled={isPreparingProof}
                  onClick={() => proofPhotoInputRef.current?.click()}
                >
                  <Camera size={16} />
                  Tomar foto
                </button>
              </section>

              <section className="proof-section">
                <div className="proof-section-heading">
                  <h2>Firma del recibido</h2>
                  <button type="button" disabled={!hasProofSignature || isPreparingProof} onClick={handleClearProofSignature}>
                    Limpiar
                  </button>
                </div>
                <div className="signature-pad" aria-label="Firma capturada">
                  <canvas
                    ref={proofSignatureCanvasRef}
                    aria-label="Espacio para firmar"
                    onPointerDown={isPreparingProof ? undefined : handleProofSignatureStart}
                    onPointerMove={handleProofSignatureMove}
                    onPointerUp={handleProofSignatureEnd}
                    onPointerCancel={handleProofSignatureEnd}
                    onLostPointerCapture={handleProofSignatureEnd}
                  />
                </div>
              </section>

              <label className="proof-field">
                <span>Nombre del recibido (opcional)</span>
                <input
                  type="text"
                  placeholder="Nombre de quien recibe"
                  value={proofRecipientName}
                  disabled={isPreparingProof}
                  onChange={(event) => setProofRecipientName(event.target.value)}
                />
              </label>

              <label className="proof-field">
                <span>Documento de quien recibe (opcional)</span>
                <input type="text" value={proofRecipientDocument} disabled={isPreparingProof}
                  onChange={(event) => setProofRecipientDocument(event.target.value)} />
              </label>
              <label className="proof-field">
                <span>Observaciones (opcional)</span>
                <input type="text" value={proofObservations} disabled={isPreparingProof}
                  onChange={(event) => setProofObservations(event.target.value)} />
              </label>

              {assignError ? <p className="status-message error-message">{assignError}</p> : null}

              <button
                type="button"
                className="proof-confirm-action"
                disabled={isPreparingProof || deliveringPedido === proofPedido.numero_pedido}
                onClick={handleConfirmDeliveryProof}
              >
                {isPreparingProof || deliveringPedido === proofPedido.numero_pedido ? 'Confirmando...' : 'Confirmar entrega'}
              </button>
            </section>
          </div>
        ) : null}

        {novedadPedido ? (
          <div className="novedad-overlay" role="dialog" aria-modal="true" aria-label="Reportar novedad">
            <section className="novedad-view">
              <header className="proof-topbar">
                <button type="button" aria-label="Volver" onClick={() => setNovedadPedido(null)}>
                  <ArrowLeft size={21} />
                </button>
                <strong>Reportar novedad</strong>
                <span aria-hidden="true" />
              </header>

              <section className="novedad-order">
                <img
                  src={novedadPedido.imagen_arreglo || novedadPedido.imagenes_arreglo?.[0] || APP_LOGO_URL}
                  alt={novedadPedido.arreglo || `Pedido ${novedadPedido.numero_pedido}`}
                />
                <div>
                  <strong>PO-{novedadPedido.numero_pedido}</strong>
                  <span>{novedadPedido.arreglo || 'Arreglo sin especificar'}</span>
                </div>
                <em>Novedad</em>
              </section>

              <section className="novedad-section">
                <h2>Selecciona el tipo de novedad</h2>
                <div className="novedad-options">
                  {NOVEDAD_OPTIONS.map((option) => (
                    <label key={option.value} className="novedad-option">
                      <input
                        type="radio"
                        name="novedad-type"
                        value={option.value}
                        checked={novedadType === option.value}
                        onChange={() => setNovedadType(option.value)}
                      />
                      <span>
                        <Radio size={15} />
                      </span>
                      {option.label}
                    </label>
                  ))}
                </div>
              </section>

              <label className="novedad-section">
                <h2>Descripción (opcional)</h2>
                <textarea
                  value={novedadDescription}
                  onChange={(event) => setNovedadDescription(event.target.value)}
                  placeholder="Describe lo ocurrido"
                />
              </label>

              <section className="novedad-section">
                <h2>Foto (opcional)</h2>
                <div className="novedad-photo-grid">
                  {novedadPhotoUrl ? (
                    <img src={novedadPhotoUrl} alt="Foto de la novedad" />
                  ) : null}
                  <button
                    type="button"
                    aria-label="Tomar foto de la novedad con la camara"
                    onClick={() => novedadPhotoInputRef.current?.click()}
                  >
                    <Camera size={28} />
                    Tomar foto
                  </button>
                </div>
                <input
                  ref={novedadPhotoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="sr-only"
                  onChange={handleNovedadPhotoChange}
                />
              </section>

              {assignError ? <p className="status-message error-message">{assignError}</p> : null}

              <button
                type="button"
                className="novedad-save-action"
                disabled={savingNovedadPedido === novedadPedido.numero_pedido}
                onClick={handleSaveNovedad}
              >
                {savingNovedadPedido === novedadPedido.numero_pedido ? 'Guardando...' : 'Guardar novedad'}
              </button>
            </section>
          </div>
        ) : null}

        {resolvingNovedad ? (
          <div className="novedad-overlay" role="dialog" aria-modal="true" aria-label="Resolver novedad">
            <section className="novedad-view">
              <header className="proof-topbar">
                <button type="button" aria-label="Volver" onClick={() => setResolvingNovedad(null)}>
                  <ArrowLeft size={21} />
                </button>
                <strong>Resolver novedad</strong>
                <span aria-hidden="true" />
              </header>

              <section className="novedad-order">
                <img
                  src={resolvingNovedad.imagen_arreglo || resolvingNovedad.imagenes_arreglo?.[0] || APP_LOGO_URL}
                  alt={resolvingNovedad.arreglo || `Pedido ${resolvingNovedad.numero_pedido}`}
                />
                <div>
                  <strong>#{resolvingNovedad.numero_pedido ?? 'N/A'}</strong>
                  <span>{resolvingNovedad.motivo || resolvingNovedad.tipo_novedad || 'Novedad reportada'}</span>
                </div>
                <em>Abierta</em>
              </section>

              <section className="novedad-section">
                <h2>Que paso despues de la novedad</h2>
                <div className="resolve-actions">
                  {RESOLVE_NOVEDAD_ACTIONS.map((action) => (
                    <button
                      key={action.value}
                      type="button"
                      className={resolveAction === action.value ? 'active' : undefined}
                      onClick={() => setResolveAction(action.value)}
                    >
                      <span>
                        {action.value === 'entregar' ? <CheckCircle2 size={17} /> : null}
                        {action.value === 'reintentar' ? <Bike size={17} /> : null}
                        {action.value === 'devolver' ? <Package size={17} /> : null}
                        {action.label}
                      </span>
                      <small>{action.description}</small>
                    </button>
                  ))}
                </div>
              </section>

              {resolveAction === 'entregar' ? (
                <>
                  <section className="novedad-section">
                    <h2>Evidencia de entrega</h2>
                    <div className="novedad-photo-grid">
                      {resolveEvidenceUrl ? (
                        <img src={resolveEvidenceUrl} alt="Evidencia de entrega" />
                      ) : null}
                      <button type="button" onClick={() => resolveEvidenceInputRef.current?.click()}>
                        <Camera size={28} />
                        Agregar foto
                      </button>
                    </div>
                    <input
                      ref={resolveEvidenceInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={handleResolveEvidenceChange}
                    />
                  </section>

                  <label className="novedad-section resolve-field">
                    <h2>Nombre de quien recibe (opcional)</h2>
                    <input
                      type="text"
                      value={resolveSignatureName}
                      onChange={(event) => setResolveSignatureName(event.target.value)}
                      placeholder="Nombre del recibido"
                    />
                  </label>

                  <label className="novedad-section resolve-field">
                    <h2>Documento (opcional)</h2>
                    <input
                      type="text"
                      value={resolveSignatureDocument}
                      onChange={(event) => setResolveSignatureDocument(event.target.value)}
                      placeholder="Documento de quien recibe"
                    />
                  </label>
                </>
              ) : null}

              <label className="novedad-section">
                <h2>Observaciones (opcional)</h2>
                <textarea
                  value={resolveObservations}
                  onChange={(event) => setResolveObservations(event.target.value)}
                  placeholder="Notas internas"
                />
              </label>

              {assignError ? <p className="status-message error-message">{assignError}</p> : null}

              <button
                type="button"
                className="novedad-save-action"
                disabled={savingResolveNovedadId === resolvingNovedad.id_novedad}
                onClick={handleResolveNovedad}
              >
                {savingResolveNovedadId === resolvingNovedad.id_novedad ? 'Resolviendo...' : 'Confirmar resolucion'}
              </button>
            </section>
          </div>
        ) : null}

        <nav className="bottom-nav" aria-label="Navegación principal">
          <button
            type="button"
            className={mainTab === 'ordenes' ? 'active' : undefined}
            onClick={() => setMainTab('ordenes')}
          >
            <Package size={20} />
            Pedidos
          </button>
          <button
            type="button"
            className={mainTab === 'mapa' ? 'active' : undefined}
            onClick={() => setMainTab('mapa')}
          >
            <FileText size={20} />
            Novedades
          </button>
          <button
            type="button"
            className={mainTab === 'historial' ? 'active' : undefined}
            onClick={() => setMainTab('historial')}
          >
            <History size={20} />
            Historial
          </button>
          <button
            type="button"
            className={mainTab === 'perfil' ? 'active' : undefined}
            onClick={() => setMainTab('perfil')}
          >
            <User size={20} />
            Perfil
          </button>
        </nav>
      </section>
    </main>
  )
}

function App() {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession())
  const [loginMessage, setLoginMessage] = useState<string | null>(null)

  const logout = () => {
    clearSavedSession()
    setLoginMessage(null)
    setSession(null)
  }

  const handleSessionExpired = () => {
    clearSavedSession()
    setLoginMessage(SESSION_EXPIRED_MESSAGE)
    setSession(null)
  }

  const handleLogin = (nextSession: AuthSession) => {
    setLoginMessage(null)
    setSession(nextSession)
  }

  return session ? (
    <AvailableOrdersScreen
      session={session}
      onLogout={logout}
      onSessionExpired={handleSessionExpired}
      onSessionUpdate={setSession}
    />
  ) : (
    <LoginScreen onLogin={handleLogin} initialMessage={loginMessage} />
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

