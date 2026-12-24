import { useState } from 'react';
import { PlusCircle, X } from 'lucide-react';

export default function AddZoneModal({ isOpen, onClose, onAddZone }) {
  const [name, setName] = useState('');
  const [priority, setPriority] = useState('FLEXIBLE');
  const [ratedKw, setRatedKw] = useState('4.5');
  const [gpio, setGpio] = useState('32');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onAddZone({
        name: name.trim(),
        priority,
        rated_kw: parseFloat(ratedKw),
        gpio: parseInt(gpio, 10),
      });
      setName('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl p-5 border shadow-xl space-y-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <PlusCircle className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Hot-Add New Zone / Load
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:opacity-70 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            Zone / Appliance Name
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Library HVAC or Corridor Lights"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border text-sm bg-transparent"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border text-xs bg-transparent"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <option value="FLEXIBLE" className="text-black">FLEXIBLE</option>
              <option value="CRITICAL" className="text-black">CRITICAL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              Rated (kW)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={ratedKw}
              onChange={(e) => setRatedKw(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border text-sm bg-transparent"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              ESP32 GPIO
            </label>
            <input
              type="number"
              required
              value={gpio}
              onChange={(e) => setGpio(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border text-sm bg-transparent"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs border cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {submitting ? 'Adding...' : 'Add Zone'}
          </button>
        </div>
      </form>
    </div>
  );
}