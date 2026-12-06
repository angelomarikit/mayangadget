import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' }) {
  const styles = {
    primary: 'bg-brand text-white hover:bg-brand-dark border-transparent',
    secondary: 'bg-white text-ink border-line hover:bg-canvas',
    ghost: 'bg-transparent text-ink border-transparent hover:bg-canvas',
    danger: 'bg-white text-accent border-red-200 hover:bg-red-50',
  }[variant]
  const sizing = size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm'
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border font-medium disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${sizing} ${className}`}
    />
  )
}

export function FileUploadButton({
  accept = 'image/*',
  multiple = false,
  disabled,
  className = '',
  children = 'Choose image',
  onFiles,
}: {
  accept?: string
  multiple?: boolean
  disabled?: boolean
  className?: string
  children?: ReactNode
  onFiles: (files: FileList) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const files = event.target.files
          if (files?.length) onFiles(files)
          event.target.value = ''
        }}
      />
      <Button type="button" size="sm" disabled={disabled} className={className} onClick={() => inputRef.current?.click()}>
        {children}
      </Button>
    </>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  )
}

export function controlClass(extra = '') {
  return `h-9 w-full rounded-md border border-line bg-white px-2.5 text-sm outline-none focus:border-brand ${extra}`
}

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: string
  description?: string
  actions?: ReactNode
  meta?: ReactNode
}) {
  return (
    <div className="sticky top-0 z-10 -mx-4 mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-transparent bg-canvas/95 px-4 py-2 backdrop-blur-sm lg:-mx-6 lg:px-6">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p> : null}
        {meta ? <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function Panel({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-white">
      {title ? (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  )
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-white px-4 py-10 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{body}</p>
    </div>
  )
}

export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={`shrink-0 border-b-2 px-3 py-2 text-sm ${value === tab.id ? 'border-brand font-semibold text-brand' : 'border-transparent text-muted hover:text-ink'}`}
        >
          {tab.label}
          {typeof tab.count === 'number' ? <span className="ml-1.5 text-xs text-muted">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const previous = useRef<HTMLElement | null>(null)
  useEffect(() => {
    previous.current = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous.current?.focus()
    }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/40 p-4" onMouseDown={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-lg border border-line bg-white p-4 shadow-lg outline-none"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  )
}

export function Badge({ tone, children }: { tone: 'blue' | 'green' | 'amber' | 'red' | 'slate'; children: ReactNode }) {
  const styles = {
    blue: 'bg-brand-soft text-brand-dark',
    green: 'bg-emerald-50 text-emerald-800',
    amber: 'bg-amber-50 text-amber-900',
    red: 'bg-red-50 text-red-800',
    slate: 'bg-slate-100 text-slate-700',
  }[tone]
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${styles}`}>{children}</span>
}

export function pesosToCentavos(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  return Math.round(Number(trimmed) * 100)
}

export function centavosToInput(cents: number): string {
  return (cents / 100).toFixed(2)
}
