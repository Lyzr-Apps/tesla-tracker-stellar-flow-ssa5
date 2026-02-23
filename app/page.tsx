'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  createSchedule,
  listSchedules,
  pauseSchedule,
  resumeSchedule,
  triggerScheduleNow,
  getScheduleLogs,
  cronToHuman,
  deleteSchedule,
} from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import {
  RiMailLine,
  RiTimeLine,
  RiPlayCircleLine,
  RiPauseCircleLine,
  RiRefreshLine,
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiSettings3Line,
  RiStockLine,
} from 'react-icons/ri'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MANAGER_AGENT_ID = '699c6a8c63be0d4b5eeeb66f'
const RESEARCH_AGENT_ID = '699c6a66f75ee4297f34b958'
const EMAIL_AGENT_ID = '699c6a7ac4b74c5a83ecea77'
const CRON_EXPRESSION = '*/10 * * * *'
const TIMEZONE = 'America/New_York'
const MESSAGE_TEMPLATE = 'Run Tesla stock analysis and send the report to'

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

interface WorkflowResult {
  workflow_status?: string
  research_status?: string
  email_status?: string
  recipient_email?: string
  summary?: string
  timestamp?: string
}

interface ParsedLogOutput {
  workflow_status?: string
  research_status?: string
  email_status?: string
  recipient_email?: string
  summary?: string
  timestamp?: string
  [key: string]: unknown
}

// ---------------------------------------------------------------------------
// Sample Data
// ---------------------------------------------------------------------------

const SAMPLE_LOGS: ExecutionLog[] = [
  {
    id: 'log-001',
    schedule_id: 'sched-001',
    agent_id: MANAGER_AGENT_ID,
    user_id: 'user-001',
    session_id: 'sess-001',
    executed_at: '2026-02-23T14:30:00Z',
    attempt: 1,
    max_attempts: 3,
    success: true,
    payload_message: 'Run Tesla stock analysis and send the report to analyst@example.com',
    response_status: 200,
    response_output: JSON.stringify({
      workflow_status: 'Completed',
      research_status: 'Completed',
      email_status: 'Sent',
      recipient_email: 'analyst@example.com',
      summary: 'TSLA trading at $248.50, up 2.3% on strong Q4 earnings beat. RSI at 62 (neutral-bullish). Market sentiment: Bullish. Report delivered successfully.',
      timestamp: '2026-02-23T14:30:00Z',
    }),
    error_message: null,
  },
  {
    id: 'log-002',
    schedule_id: 'sched-001',
    agent_id: MANAGER_AGENT_ID,
    user_id: 'user-001',
    session_id: 'sess-002',
    executed_at: '2026-02-23T14:20:00Z',
    attempt: 1,
    max_attempts: 3,
    success: true,
    payload_message: 'Run Tesla stock analysis and send the report to analyst@example.com',
    response_status: 200,
    response_output: JSON.stringify({
      workflow_status: 'Completed',
      research_status: 'Completed',
      email_status: 'Sent',
      recipient_email: 'analyst@example.com',
      summary: 'TSLA at $243.10, flat day. Technical indicators mixed with MACD crossover approaching. Three new analyst upgrades noted. Report sent.',
      timestamp: '2026-02-23T14:20:00Z',
    }),
    error_message: null,
  },
  {
    id: 'log-003',
    schedule_id: 'sched-001',
    agent_id: MANAGER_AGENT_ID,
    user_id: 'user-001',
    session_id: 'sess-003',
    executed_at: '2026-02-23T14:10:00Z',
    attempt: 2,
    max_attempts: 3,
    success: false,
    payload_message: 'Run Tesla stock analysis and send the report to analyst@example.com',
    response_status: 500,
    response_output: '',
    error_message: 'Gmail API rate limit exceeded. Retry attempt 2 of 3.',
  },
  {
    id: 'log-004',
    schedule_id: 'sched-001',
    agent_id: MANAGER_AGENT_ID,
    user_id: 'user-001',
    session_id: 'sess-004',
    executed_at: '2026-02-23T14:00:00Z',
    attempt: 1,
    max_attempts: 3,
    success: true,
    payload_message: 'Run Tesla stock analysis and send the report to analyst@example.com',
    response_status: 200,
    response_output: JSON.stringify({
      workflow_status: 'Completed',
      research_status: 'Completed',
      email_status: 'Sent',
      recipient_email: 'analyst@example.com',
      summary: 'TSLA opened at $241.80, pre-market volume high. Bearish divergence on RSI noted. Recent news: Cybertruck recall affects 20K units. Report delivered.',
      timestamp: '2026-02-23T14:00:00Z',
    }),
    error_message: null,
  },
  {
    id: 'log-005',
    schedule_id: 'sched-001',
    agent_id: MANAGER_AGENT_ID,
    user_id: 'user-001',
    session_id: 'sess-005',
    executed_at: '2026-02-23T13:50:00Z',
    attempt: 1,
    max_attempts: 3,
    success: true,
    payload_message: 'Run Tesla stock analysis and send the report to analyst@example.com',
    response_status: 200,
    response_output: JSON.stringify({
      workflow_status: 'Completed',
      research_status: 'Completed',
      email_status: 'Sent',
      recipient_email: 'analyst@example.com',
      summary: 'TSLA at $245.20, up 1.1%. Strong support at $240 level. Analyst consensus: Buy. Morgan Stanley raised PT to $310. Report sent successfully.',
      timestamp: '2026-02-23T13:50:00Z',
    }),
    error_message: null,
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTimestamp(iso: string): string {
  if (!iso) return '--'
  try {
    const d = new Date(iso)
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  } catch {
    return iso
  }
}

function parseLogOutput(output: string): ParsedLogOutput | null {
  if (!output) return null
  try {
    return JSON.parse(output)
  } catch {
    return null
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-sm text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function PulseIndicator({ active }: { active: boolean }) {
  if (active) {
    return (
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent" />
      </span>
    )
  }
  return <span className="inline-flex rounded-full h-2.5 w-2.5 bg-muted-foreground" />
}

function CountdownDisplay({ nextRunTime }: { nextRunTime: string | null }) {
  const [timeLeft, setTimeLeft] = useState<string>('')

  useEffect(() => {
    if (!nextRunTime) {
      setTimeLeft('')
      return
    }

    function calculate() {
      const now = Date.now()
      const target = new Date(nextRunTime).getTime()
      const diff = target - now
      if (diff <= 0) {
        setTimeLeft('Running...')
        return
      }
      const mins = Math.floor(diff / 60000)
      const secs = Math.floor((diff % 60000) / 1000)
      setTimeLeft(`${mins}m ${secs.toString().padStart(2, '0')}s`)
    }

    calculate()
    const interval = setInterval(calculate, 1000)
    return () => clearInterval(interval)
  }, [nextRunTime])

  if (!timeLeft) return null

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
      <RiTimeLine className="w-3.5 h-3.5" />
      <span>Next run: {timeLeft}</span>
    </div>
  )
}

function StatusBanner({
  schedule,
  isActivated,
}: {
  schedule: Schedule | null
  isActivated: boolean
}) {
  const isActive = schedule?.is_active === true

  if (!isActivated || !schedule) {
    return (
      <div className="flex items-center gap-3 px-4 py-3 border border-border bg-secondary/50 rounded-sm">
        <PulseIndicator active={false} />
        <span className="text-sm font-medium text-muted-foreground">Inactive</span>
        <span className="text-xs text-muted-foreground ml-auto">Schedule not activated</span>
      </div>
    )
  }

  return (
    <div className={`flex items-center gap-3 px-4 py-3 border rounded-sm ${isActive ? 'border-accent/30 bg-accent/5' : 'border-border bg-secondary/50'}`}>
      <PulseIndicator active={isActive} />
      <span className={`text-sm font-medium ${isActive ? 'text-accent' : 'text-muted-foreground'}`}>
        {isActive ? 'Active' : 'Paused'}
      </span>
      <span className="text-xs text-muted-foreground">
        {cronToHuman(CRON_EXPRESSION)} | {TIMEZONE}
      </span>
      {isActive && schedule?.next_run_time && (
        <div className="ml-auto">
          <CountdownDisplay nextRunTime={schedule.next_run_time} />
        </div>
      )}
      {!isActive && (
        <span className="text-xs text-muted-foreground ml-auto">Paused</span>
      )}
    </div>
  )
}

function LogRow({
  log,
  isExpanded,
  onToggle,
}: {
  log: ExecutionLog
  isExpanded: boolean
  onToggle: () => void
}) {
  const parsed = parseLogOutput(log.response_output)

  return (
    <div className="border-b border-border last:border-b-0">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-secondary/30 transition-colors"
      >
        <div className="flex-shrink-0">
          {log.success ? (
            <RiCheckboxCircleLine className="w-4 h-4 text-accent" />
          ) : (
            <RiCloseCircleLine className="w-4 h-4 text-destructive" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-muted-foreground">
              {formatTimestamp(log.executed_at)}
            </span>
            <Badge
              variant={log.success ? 'default' : 'destructive'}
              className={`text-[10px] px-1.5 py-0 h-4 ${log.success ? 'bg-accent/20 text-accent border-accent/30 hover:bg-accent/20' : ''}`}
            >
              {log.success ? 'Sent' : 'Failed'}
            </Badge>
            {log.attempt > 1 && (
              <span className="text-[10px] text-muted-foreground">
                Attempt {log.attempt}/{log.max_attempts}
              </span>
            )}
          </div>
          <p className="text-xs text-foreground/70 mt-0.5 truncate">
            {parsed?.summary ?? log.payload_message ?? '--'}
          </p>
        </div>
        <div className="flex-shrink-0 text-muted-foreground">
          {isExpanded ? (
            <RiArrowUpSLine className="w-4 h-4" />
          ) : (
            <RiArrowDownSLine className="w-4 h-4" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 pt-1 bg-secondary/20 space-y-3">
          {log.error_message && (
            <div className="p-2.5 border border-destructive/30 bg-destructive/5 rounded-sm">
              <p className="text-xs font-medium text-destructive mb-1">Error</p>
              <p className="text-xs text-destructive/80">{log.error_message}</p>
            </div>
          )}
          {parsed && (
            <div className="grid grid-cols-2 gap-2">
              <DetailField label="Workflow" value={parsed.workflow_status} />
              <DetailField label="Research" value={parsed.research_status} />
              <DetailField label="Email" value={parsed.email_status} />
              <DetailField label="Recipient" value={parsed.recipient_email} />
              <DetailField label="Timestamp" value={parsed.timestamp ? formatTimestamp(String(parsed.timestamp)) : undefined} />
              <DetailField label="Attempt" value={`${log.attempt} / ${log.max_attempts}`} />
            </div>
          )}
          {parsed?.summary && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-medium">Summary</p>
              <div className="text-xs text-foreground/80 leading-relaxed">
                {renderMarkdown(String(parsed.summary))}
              </div>
            </div>
          )}
          {!parsed && log.response_output && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-medium">Raw Output</p>
              <pre className="text-xs text-foreground/70 font-mono whitespace-pre-wrap break-all bg-secondary/50 p-2 rounded-sm border border-border">
                {log.response_output}
              </pre>
            </div>
          )}
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-medium">Payload</p>
            <p className="text-xs text-foreground/60 font-mono">{log.payload_message}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function DetailField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
      <p className="text-xs text-foreground/80 font-mono">{value ?? '--'}</p>
    </div>
  )
}

function ManualRunResult({ result }: { result: WorkflowResult | null }) {
  if (!result) return null
  return (
    <div className="space-y-2 mt-3 p-3 border border-border bg-secondary/30 rounded-sm">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Manual Run Result</p>
      <div className="grid grid-cols-2 gap-2">
        <DetailField label="Workflow" value={result.workflow_status} />
        <DetailField label="Research" value={result.research_status} />
        <DetailField label="Email" value={result.email_status} />
        <DetailField label="Recipient" value={result.recipient_email} />
      </div>
      {result.summary && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-medium">Summary</p>
          <div className="text-xs text-foreground/80">{renderMarkdown(result.summary)}</div>
        </div>
      )}
      {result.timestamp && (
        <p className="text-[10px] text-muted-foreground font-mono">
          Completed: {formatTimestamp(result.timestamp)}
        </p>
      )}
    </div>
  )
}

function AgentInfoPanel() {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Stock Analysis Coordinator', role: 'Manager -- orchestrates research and email delivery', model: 'GPT-4.1' },
    { id: RESEARCH_AGENT_ID, name: 'Tesla Research Agent', role: 'Sub-agent -- performs TSLA analysis via Perplexity', model: 'Sonar Pro' },
    { id: EMAIL_AGENT_ID, name: 'Email Report Agent', role: 'Sub-agent -- formats and sends reports via Gmail', model: 'GPT-4.1' },
  ]

  return (
    <Card className="border border-border bg-card rounded-sm">
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-2">
          <RiSettings3Line className="w-3.5 h-3.5" />
          Agent Pipeline
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-0">
        <div className="space-y-2">
          {agents.map((agent) => (
            <div key={agent.id} className="flex items-start gap-2 text-xs">
              <span className="inline-flex rounded-full h-1.5 w-1.5 bg-primary mt-1.5 flex-shrink-0" />
              <div className="min-w-0">
                <span className="font-medium text-foreground">{agent.name}</span>
                <span className="text-muted-foreground ml-1.5">{agent.model}</span>
                <p className="text-muted-foreground text-[11px] leading-tight">{agent.role}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function Page() {
  // Schedule state
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleId, setScheduleId] = useState<string | null>(null)
  const [isActivated, setIsActivated] = useState(false)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [emailError, setEmailError] = useState('')

  // Logs state
  const [logs, setLogs] = useState<ExecutionLog[]>([])
  const [logsTotal, setLogsTotal] = useState(0)
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null)

  // Loading states
  const [initialLoading, setInitialLoading] = useState(true)
  const [activating, setActivating] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [triggeringNow, setTriggeringNow] = useState(false)
  const [manualRunning, setManualRunning] = useState(false)
  const [refreshingLogs, setRefreshingLogs] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Inline status messages
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)

  // Manual run result
  const [manualResult, setManualResult] = useState<WorkflowResult | null>(null)

  // Sample data toggle
  const [showSample, setShowSample] = useState(false)

  // Ref for auto-refresh interval
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // -----------------------------------------------------------------------
  // Load email from localStorage
  // -----------------------------------------------------------------------
  useEffect(() => {
    try {
      const saved = localStorage.getItem('tsla_recipient_email')
      if (saved) setRecipientEmail(saved)
    } catch {
      // localStorage not available
    }
  }, [])

  // Save email to localStorage
  useEffect(() => {
    try {
      if (recipientEmail) {
        localStorage.setItem('tsla_recipient_email', recipientEmail)
      }
    } catch {
      // localStorage not available
    }
  }, [recipientEmail])

  // -----------------------------------------------------------------------
  // Load schedules on mount
  // -----------------------------------------------------------------------
  const loadSchedules = useCallback(async () => {
    const result = await listSchedules({ agentId: MANAGER_AGENT_ID })
    if (result.success && Array.isArray(result.schedules) && result.schedules.length > 0) {
      const sched = result.schedules[0]
      setSchedule(sched)
      setScheduleId(sched.id)
      setIsActivated(true)
      return sched
    } else {
      setSchedule(null)
      setScheduleId(null)
      setIsActivated(false)
      return null
    }
  }, [])

  const loadLogs = useCallback(async (sid: string) => {
    if (!sid) return
    setRefreshingLogs(true)
    const result = await getScheduleLogs(sid, { limit: 50 })
    if (result.success) {
      setLogs(Array.isArray(result.executions) ? result.executions : [])
      setLogsTotal(result.total ?? 0)
    }
    setRefreshingLogs(false)
  }, [])

  useEffect(() => {
    async function init() {
      setInitialLoading(true)
      const sched = await loadSchedules()
      if (sched) {
        await loadLogs(sched.id)
      }
      setInitialLoading(false)
    }
    init()
  }, [loadSchedules, loadLogs])

  // -----------------------------------------------------------------------
  // Auto-refresh logs every 30s when schedule is active
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (refreshIntervalRef.current) {
      clearInterval(refreshIntervalRef.current)
      refreshIntervalRef.current = null
    }

    if (schedule?.is_active && scheduleId) {
      refreshIntervalRef.current = setInterval(() => {
        loadLogs(scheduleId)
        loadSchedules()
      }, 30000)
    }

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current)
      }
    }
  }, [schedule?.is_active, scheduleId, loadLogs, loadSchedules])

  // -----------------------------------------------------------------------
  // Handlers
  // -----------------------------------------------------------------------

  const handleActivate = async () => {
    if (!recipientEmail || !isValidEmail(recipientEmail)) {
      setEmailError('Enter a valid email address')
      return
    }
    setEmailError('')
    setActivating(true)
    setStatusMessage(null)

    const fullMessage = `${MESSAGE_TEMPLATE} ${recipientEmail}`
    const result = await createSchedule({
      agent_id: MANAGER_AGENT_ID,
      cron_expression: CRON_EXPRESSION,
      message: fullMessage,
      timezone: TIMEZONE,
      max_retries: 3,
      retry_delay: 30,
    })

    if (result.success && result.schedule) {
      setSchedule(result.schedule)
      setScheduleId(result.schedule.id)
      setIsActivated(true)
      setStatusMessage({ type: 'success', text: 'Schedule activated successfully' })
    } else {
      setStatusMessage({ type: 'error', text: result.error ?? 'Failed to activate schedule' })
    }
    setActivating(false)
  }

  const handleToggle = async () => {
    if (!scheduleId || !schedule) return
    setToggling(true)
    setStatusMessage(null)

    if (schedule.is_active) {
      const result = await pauseSchedule(scheduleId)
      if (result.success) {
        setStatusMessage({ type: 'info', text: 'Schedule paused' })
      } else {
        setStatusMessage({ type: 'error', text: result.error ?? 'Failed to pause schedule' })
      }
    } else {
      const result = await resumeSchedule(scheduleId)
      if (result.success) {
        setStatusMessage({ type: 'info', text: 'Schedule resumed' })
      } else {
        setStatusMessage({ type: 'error', text: result.error ?? 'Failed to resume schedule' })
      }
    }

    await loadSchedules()
    setToggling(false)
  }

  const handleTriggerNow = async () => {
    if (!scheduleId) return
    setTriggeringNow(true)
    setStatusMessage(null)

    const result = await triggerScheduleNow(scheduleId)
    if (result.success) {
      setStatusMessage({ type: 'success', text: 'Triggered -- execution will appear in logs shortly' })
      setTimeout(() => {
        if (scheduleId) loadLogs(scheduleId)
      }, 5000)
    } else {
      setStatusMessage({ type: 'error', text: result.error ?? 'Failed to trigger' })
    }
    setTriggeringNow(false)
  }

  const handleManualRun = async () => {
    if (!recipientEmail || !isValidEmail(recipientEmail)) {
      setEmailError('Enter a valid email address')
      return
    }
    setEmailError('')
    setManualRunning(true)
    setManualResult(null)
    setStatusMessage({ type: 'info', text: 'Running analysis (this may take up to 5 minutes)...' })

    const fullMessage = `${MESSAGE_TEMPLATE} ${recipientEmail}`
    const result = await callAIAgent(fullMessage, MANAGER_AGENT_ID)

    if (result.success) {
      const data = result?.response?.result as WorkflowResult | undefined
      setManualResult({
        workflow_status: data?.workflow_status ?? 'Unknown',
        research_status: data?.research_status ?? 'Unknown',
        email_status: data?.email_status ?? 'Unknown',
        recipient_email: data?.recipient_email ?? recipientEmail,
        summary: data?.summary ?? '',
        timestamp: data?.timestamp ?? '',
      })
      setStatusMessage({ type: 'success', text: 'Analysis complete' })
    } else {
      setStatusMessage({ type: 'error', text: result.error ?? 'Manual run failed' })
    }
    setManualRunning(false)
  }

  const handleDelete = async () => {
    if (!scheduleId) return
    setDeleting(true)
    setStatusMessage(null)

    const result = await deleteSchedule(scheduleId)
    if (result.success) {
      setSchedule(null)
      setScheduleId(null)
      setIsActivated(false)
      setLogs([])
      setLogsTotal(0)
      setStatusMessage({ type: 'info', text: 'Schedule deleted' })
    } else {
      setStatusMessage({ type: 'error', text: result.error ?? 'Failed to delete schedule' })
    }
    setDeleting(false)
  }

  const handleRefreshLogs = async () => {
    if (!scheduleId) return
    setRefreshingLogs(true)
    await loadLogs(scheduleId)
    setRefreshingLogs(false)
  }

  // Determine display data
  const displayLogs = showSample ? SAMPLE_LOGS : logs
  const displayLogsTotal = showSample ? SAMPLE_LOGS.length : logsTotal
  const displaySchedule = showSample
    ? ({
        id: 'sample-sched',
        user_id: 'user-sample',
        agent_id: MANAGER_AGENT_ID,
        message: 'Run Tesla stock analysis and send the report to analyst@example.com',
        cron_expression: CRON_EXPRESSION,
        timezone: TIMEZONE,
        max_retries: 3,
        retry_delay: 30,
        is_active: true,
        created_at: '2026-02-23T12:00:00Z',
        updated_at: '2026-02-23T14:30:00Z',
        next_run_time: new Date(Date.now() + 7 * 60 * 1000).toISOString(),
        last_run_at: '2026-02-23T14:30:00Z',
        last_run_success: true,
      } as Schedule)
    : schedule
  const displayIsActivated = showSample ? true : isActivated

  const isActive = displaySchedule?.is_active === true

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        {/* Header */}
        <header className="border-b border-border bg-card px-4 md:px-6 py-3 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 bg-primary/10 rounded-sm">
              <RiStockLine className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-foreground">TSLA Analysis Agent</h1>
              <p className="text-[11px] text-muted-foreground leading-none mt-0.5">Automated stock research and email delivery</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={showSample}
                onCheckedChange={setShowSample}
              />
            </div>
            <div className="flex items-center gap-2">
              <PulseIndicator active={displayIsActivated && isActive} />
              <span className={`text-xs font-medium ${displayIsActivated && isActive ? 'text-accent' : 'text-muted-foreground'}`}>
                {!displayIsActivated ? 'Inactive' : isActive ? 'Active' : 'Paused'}
              </span>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-4 md:px-6 py-4 space-y-4">
            {/* Status Banner */}
            <StatusBanner schedule={displaySchedule} isActivated={displayIsActivated} />

            {/* Inline Status Message */}
            {statusMessage && !showSample && (
              <div className={`flex items-center gap-2 px-3 py-2 rounded-sm text-xs border ${statusMessage.type === 'success' ? 'border-accent/30 bg-accent/5 text-accent' : statusMessage.type === 'error' ? 'border-destructive/30 bg-destructive/5 text-destructive' : 'border-primary/30 bg-primary/5 text-primary'}`}>
                {statusMessage.type === 'success' && <RiCheckboxCircleLine className="w-3.5 h-3.5 flex-shrink-0" />}
                {statusMessage.type === 'error' && <RiCloseCircleLine className="w-3.5 h-3.5 flex-shrink-0" />}
                {statusMessage.type === 'info' && <RiTimeLine className="w-3.5 h-3.5 flex-shrink-0" />}
                <span>{statusMessage.text}</span>
                <button onClick={() => setStatusMessage(null)} className="ml-auto text-muted-foreground hover:text-foreground">
                  <RiCloseCircleLine className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Configuration Card */}
            <Card className="border border-border bg-card rounded-sm">
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-2">
                  <RiSettings3Line className="w-3.5 h-3.5" />
                  Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0 space-y-4">
                {/* Email Input */}
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs text-foreground/80 font-medium">
                    Recipient Email
                  </Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <RiMailLine className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="analyst@company.com"
                        value={showSample ? 'analyst@example.com' : recipientEmail}
                        onChange={(e) => {
                          setRecipientEmail(e.target.value)
                          setEmailError('')
                        }}
                        disabled={showSample}
                        className="pl-8 h-8 text-sm bg-input border-border rounded-sm font-mono"
                      />
                    </div>
                  </div>
                  {emailError && <p className="text-[11px] text-destructive">{emailError}</p>}
                </div>

                {/* Schedule Info */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">Frequency</p>
                    <p className="text-xs text-foreground font-mono">{cronToHuman(CRON_EXPRESSION)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">Timezone</p>
                    <p className="text-xs text-foreground font-mono">{TIMEZONE}</p>
                  </div>
                </div>

                <Separator className="bg-border" />

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {!displayIsActivated ? (
                    <Button
                      onClick={handleActivate}
                      disabled={activating || showSample || initialLoading}
                      className="h-8 text-xs px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm"
                    >
                      {activating ? (
                        <>
                          <RiRefreshLine className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                          Activating...
                        </>
                      ) : (
                        <>
                          <RiPlayCircleLine className="w-3.5 h-3.5 mr-1.5" />
                          Activate Agent
                        </>
                      )}
                    </Button>
                  ) : (
                    <>
                      <Button
                        onClick={handleToggle}
                        disabled={toggling || showSample}
                        variant={isActive ? 'secondary' : 'default'}
                        className="h-8 text-xs px-4 rounded-sm"
                      >
                        {toggling ? (
                          <>
                            <RiRefreshLine className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            {isActive ? 'Pausing...' : 'Resuming...'}
                          </>
                        ) : isActive ? (
                          <>
                            <RiPauseCircleLine className="w-3.5 h-3.5 mr-1.5" />
                            Pause Agent
                          </>
                        ) : (
                          <>
                            <RiPlayCircleLine className="w-3.5 h-3.5 mr-1.5" />
                            Resume Agent
                          </>
                        )}
                      </Button>
                      <Button
                        onClick={handleTriggerNow}
                        disabled={triggeringNow || showSample}
                        variant="outline"
                        className="h-8 text-xs px-4 border-border hover:bg-secondary rounded-sm"
                      >
                        {triggeringNow ? (
                          <>
                            <RiRefreshLine className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            Triggering...
                          </>
                        ) : (
                          <>
                            <RiPlayCircleLine className="w-3.5 h-3.5 mr-1.5" />
                            Run Now
                          </>
                        )}
                      </Button>
                      <Button
                        onClick={handleDelete}
                        disabled={deleting || showSample}
                        variant="outline"
                        className="h-8 text-xs px-4 border-destructive/30 text-destructive hover:bg-destructive/10 rounded-sm ml-auto"
                      >
                        {deleting ? (
                          <>
                            <RiRefreshLine className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            Deleting...
                          </>
                        ) : (
                          <>
                            <RiCloseCircleLine className="w-3.5 h-3.5 mr-1.5" />
                            Delete Schedule
                          </>
                        )}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Manual Run Section */}
            <Card className="border border-border bg-card rounded-sm">
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-2">
                  <RiPlayCircleLine className="w-3.5 h-3.5" />
                  Manual Analysis
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Run a one-time analysis immediately by calling the agent directly. The result will be displayed below and an email report will be sent.
                </p>
                <Button
                  onClick={handleManualRun}
                  disabled={manualRunning || showSample || !recipientEmail}
                  variant="outline"
                  className="h-8 text-xs px-4 border-accent/30 text-accent hover:bg-accent/10 rounded-sm"
                >
                  {manualRunning ? (
                    <>
                      <RiRefreshLine className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      Analyzing (up to 5 min)...
                    </>
                  ) : (
                    <>
                      <RiStockLine className="w-3.5 h-3.5 mr-1.5" />
                      Run Analysis Now
                    </>
                  )}
                </Button>
                {!recipientEmail && !showSample && (
                  <p className="text-[11px] text-muted-foreground">Enter a recipient email above first.</p>
                )}
                <ManualRunResult result={showSample ? {
                  workflow_status: 'Completed',
                  research_status: 'Completed',
                  email_status: 'Sent',
                  recipient_email: 'analyst@example.com',
                  summary: 'TSLA trading at $248.50, up 2.3% on strong Q4 earnings beat. RSI at 62 (neutral-bullish). MACD showing bullish crossover. Market sentiment: Bullish. Morgan Stanley raised price target to $310. Report delivered successfully to analyst@example.com.',
                  timestamp: '2026-02-23T14:35:00Z',
                } : manualResult} />
              </CardContent>
            </Card>

            {/* Run History */}
            <Card className="border border-border bg-card rounded-sm">
              <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-2">
                  <RiTimeLine className="w-3.5 h-3.5" />
                  Run History
                  {displayLogsTotal > 0 && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 bg-secondary text-secondary-foreground">
                      {displayLogsTotal}
                    </Badge>
                  )}
                </CardTitle>
                {!showSample && scheduleId && (
                  <Button
                    onClick={handleRefreshLogs}
                    disabled={refreshingLogs}
                    variant="ghost"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  >
                    <RiRefreshLine className={`w-3.5 h-3.5 ${refreshingLogs ? 'animate-spin' : ''}`} />
                  </Button>
                )}
              </CardHeader>
              <CardContent className="px-0 pb-0 pt-0">
                {initialLoading && !showSample ? (
                  <div className="flex items-center justify-center py-10 gap-2 text-muted-foreground text-xs">
                    <RiRefreshLine className="w-4 h-4 animate-spin" />
                    <span>Loading...</span>
                  </div>
                ) : displayLogs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                    <RiTimeLine className="w-8 h-8 mb-2 opacity-30" />
                    <p className="text-xs">No execution logs yet</p>
                    <p className="text-[11px] mt-1 opacity-60">
                      {displayIsActivated
                        ? 'Logs will appear after the first scheduled run'
                        : 'Activate the schedule to start receiving logs'}
                    </p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-[400px]">
                    <div>
                      {displayLogs.map((log) => (
                        <LogRow
                          key={log.id}
                          log={log}
                          isExpanded={expandedLogId === log.id}
                          onToggle={() =>
                            setExpandedLogId(expandedLogId === log.id ? null : log.id)
                          }
                        />
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>

            {/* Agent Info */}
            <AgentInfoPanel />
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
