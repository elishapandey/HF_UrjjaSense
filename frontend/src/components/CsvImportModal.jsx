import { useState } from 'react';
import { Upload, X } from 'lucide-react';

export default function CsvImportModal({ isOpen, onClose, onImportCsv }) {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('');
  const [uploading, setUploading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setStatus('');
    try {
      const res = await onImportCsv(file);
      setStatus(`Success: ${res.imported_rows} rows imported with tag [${res.source}].`);
      setFile(null);
    } catch (err) {
      setStatus(`Error: ${err?.message || 'CSV upload failed'}`);
    } finally {
      setUploading(false);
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
            <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Import Historical Meter CSV
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:opacity-70 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Uploaded readings are persisted with source label <strong>CSV_IMPORT</strong> so they are never confused with live ESP32 sensor readings.
        </p>

        <input
          type="file"
          accept=".csv"
          required
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="w-full text-xs p-2.5 rounded-lg border cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)' }}
        />

        {status && (
          <div className="p-2.5 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-500">
            {status}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs border cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            Close
          </button>
          <button
            type="submit"
            disabled={!file || uploading}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {uploading ? 'Importing...' : 'Upload CSV'}
          </button>
        </div>
      </form>
    </div>
  );
}