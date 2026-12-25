import { Lock, Radio, Loader2 } from 'lucide-react';

export default function ZoneGrid({ zones, onToggleZone, canControl = false }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-sm font-bold">ZoneGrid — Confirmed ESP32 Relay States</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Pending appears until ESP32 confirms physical relay state (is_on)
          </p>
        </div>
        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          {zones.filter((z) => z.is_on).length} / {zones.length} Zones ON
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {zones.map((zone) => {
          const isCritical = zone.priority === 'CRITICAL';
          const isPending =
            zone.requested_on !== null &&
            zone.requested_on !== undefined &&
            zone.requested_on !== zone.is_on;
          const hasPir = zone.pir_active !== null && zone.pir_active !== undefined;

          return (
            <div
              key={zone.id}
              className="rounded-xl p-4 border shadow-sm flex flex-col justify-between"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  {isCritical ? (
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                    >
                      CRITICAL • NEVER SHED
                    </span>
                  ) : zone.auto_shed ? (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-red-500/15 text-red-500">
                      AUTO-SHED
                    </span>
                  ) : hasPir ? (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-500">
                      FLEXIBLE • PIR
                    </span>
                  ) : (
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-500/10"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      FLEXIBLE
                    </span>
                  )}

                  {isPending ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Pending...
                    </span>
                  ) : zone.is_on ? (
                    <span className="text-xs font-semibold text-emerald-500">● ON</span>
                  ) : (
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                      ○ OFF
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-sm mt-2.5">
                  {zone.id}. {zone.name}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  GPIO {zone.relay_pin} • Rated: <strong>{zone.rated_kw} kW</strong>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
                {hasPir ? (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      zone.pir_active ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    <Radio className="w-3 h-3" />
                    {zone.pir_active ? 'Motion Active' : `Idle (${zone.pir_idle_seconds || 0}s)`}
                  </span>
                ) : isCritical ? (
                  <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <Lock className="w-3 h-3" /> Protected
                  </span>
                ) : isPending ? (
                  <span className="text-[11px] text-amber-500 font-medium">Awaiting ESP32</span>
                ) : (
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {zone.auto_shed ? 'Restores <70%' : 'Ready'}
                  </span>
                )}

                {isCritical ? (
                  <button
                    disabled
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-500 text-white opacity-80 cursor-not-allowed"
                  >
                    Locked ON
                  </button>
                ) : (
                  <button
                    disabled={isPending || !canControl}
                    title={!canControl ? 'Admin or Super Admin required' : undefined}
                    onClick={() => onToggleZone(zone.id, !zone.is_on)}
                    className="px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={
                      !canControl
                        ? { backgroundColor: 'var(--bg-app)', color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }
                        : isPending
                        ? { backgroundColor: 'rgba(245, 158, 11, 0.18)', color: '#F59E0B' }
                        : zone.is_on
                        ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }
                        : { backgroundColor: 'var(--accent)', color: '#FFFFFF' }
                    }
                  >
                    {!canControl ? 'View Only' : isPending ? 'Pending...' : zone.is_on ? 'Turn OFF' : 'Turn ON'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}