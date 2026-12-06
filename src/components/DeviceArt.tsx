import type { DeviceKind } from '../domain/types'

export function DeviceArt({ kind, tint, label }: { kind: DeviceKind; tint: string; label: string }) {
  return (
    <div className="relative grid h-full max-h-full w-full place-items-center overflow-hidden" role="img" aria-label={label || undefined} style={{ background: `linear-gradient(180deg, ${tint}22, #f8fafc)` }}>
      {kind === 'laptop' ? (
        <div className="w-[72%]">
          <div className="aspect-[16/10] rounded-md border-2 bg-white" style={{ borderColor: tint }} />
          <div className="mx-auto h-1.5 w-[108%] rounded-b-md" style={{ background: tint }} />
        </div>
      ) : kind === 'tablet' ? (
        <div className="aspect-[3/4] h-[88%] max-h-full w-auto rounded-xl border-2 bg-white" style={{ borderColor: tint }} />
      ) : kind === 'watch' ? (
        <div className="grid justify-items-center">
          <div className="h-3 w-8 rounded-t" style={{ background: tint }} />
          <div className="h-14 w-12 rounded-xl border-2 bg-white" style={{ borderColor: tint }} />
          <div className="h-3 w-8 rounded-b" style={{ background: tint }} />
        </div>
      ) : kind === 'audio' ? (
        <div className="flex items-end gap-2">
          <div className="h-8 w-10 rounded-md border-2 bg-white" style={{ borderColor: tint }} />
          <div className="h-10 w-6 rounded-b-full rounded-t-lg border-2 bg-white" style={{ borderColor: tint }} />
          <div className="h-10 w-6 rounded-b-full rounded-t-lg border-2 bg-white" style={{ borderColor: tint }} />
        </div>
      ) : kind === 'accessory' ? (
        <div className="relative h-16 w-10">
          <div className="absolute left-4 top-0 h-16 w-2 rounded-full" style={{ background: tint }} />
          <div className="absolute left-1 top-1 h-3 w-6 rounded-full border-2 bg-white" style={{ borderColor: tint }} />
        </div>
      ) : (
        <div className="relative aspect-[9/16] h-[88%] max-h-full w-auto rounded-[1.2rem] border-2 bg-white" style={{ borderColor: tint }}>
          <div className="absolute inset-x-0 top-1 mx-auto h-1.5 w-6 rounded-full" style={{ background: tint }} />
        </div>
      )}
    </div>
  )
}
