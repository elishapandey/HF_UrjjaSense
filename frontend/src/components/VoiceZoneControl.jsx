import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';

const ZONE_ALIASES = [
  { match: ['computer lab', 'computer', 'lab', 'labs'], nameHint: 'computer' },
  { match: ['classroom', 'class room', 'class'], nameHint: 'classroom' },
  { match: ['workshop', 'mechanical', 'machinery'], nameHint: 'workshop' },
  { match: ['canteen', 'cafeteria', 'mess', 'kitchen'], nameHint: 'canteen' },
  { match: ['water pump', 'water pumps', 'pump', 'pumps'], nameHint: 'pump' },
  { match: ['admin', 'office', 'offices'], nameHint: 'admin' },
  { match: ['server', 'security'], nameHint: 'server' },
  { match: ['hostel essential', 'hostel essentials', 'hostel'], nameHint: 'hostel' },
];

export default function VoiceZoneControl({
  zones = [],
  totalDemandKw = 0,
  limitKw = 41,
  onToggleZone,
  onToggleSubZone,
  adminZone,
}) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success'|'warn'|'error', text }
  const recRef = useRef(null);

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSupported(false);
    }
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const speak = (msg) => {
    if (!voiceReply || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(msg);
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore TTS errors
    }
  };

  const report = (type, text, spoken = text) => {
    setFeedback({ type, text });
    speak(spoken);
  };

  const findZoneFromSpeech = (cmd) => {
    // 1. Direct substring match against live zone names
    const direct = zones.find((z) => {
      const zName = String(z.name || '').toLowerCase();
      return zName && cmd.includes(zName);
    });
    if (direct) return direct;

    // 2. Alias match (prioritize specific names like "hostel pump" before "hostel")
    for (const entry of ZONE_ALIASES) {
      if (entry.match.some((alias) => cmd.includes(alias))) {
        const found = zones.find((z) =>
          String(z.name || '').toLowerCase().includes(entry.nameHint)
        );
        if (found) return found;
      }
    }
    return null;
  };

  const handleCommand = async (rawText) => {
    const cmd = rawText.toLowerCase().trim();
    if (!cmd) return;

    // Status query command
    if (cmd.includes('status') || cmd.includes('report') || cmd.includes('how many')) {
      const onCount = zones.filter((z) => z.is_on).length;
      const msg = `${onCount} of ${zones.length} zones are ON. Current demand is ${Number(totalDemandKw || 0).toFixed(1)} kW out of ${limitKw} kW cap.`;
      report('success', msg);
      return;
    }

    // Detect intent: ON vs OFF (handles common speech typos like "of" for "off")
    const wantsOff =
      /\b(turn off|switch off|shut down|shutdown|power off|cut|disable|shed|stop|turn of|switch of)\b/.test(cmd);
    const wantsOn =
      /\b(turn on|switch on|power on|enable|restore|start)\b/.test(cmd);

    if (!wantsOff && !wantsOn) {
      report('error', `Heard "${rawText}". Try "Turn on computer lab" or "Turn off workshop".`, 'Sorry, please say turn on or turn off followed by a zone name.');
      return;
    }

    const targetOn = wantsOn && !wantsOff;

    // Bulk flexible command
    if (cmd.includes('all flexible') || cmd.includes('all zone') || cmd.includes('everything')) {
      const flexible = zones.filter((z) => z.priority !== 'CRITICAL');
      const toChange = flexible.filter((z) => Boolean(z.is_on) !== targetOn);
      if (toChange.length === 0) {
        report('success', `All flexible zones are already ${targetOn ? 'ON' : 'OFF'}.`);
        return;
      }
      for (const z of toChange) {
        await onToggleZone?.(z.id, targetOn);
      }
      report('success', `Switched ${targetOn ? 'ON' : 'OFF'} ${toChange.length} flexible zone(s).`);
      return;
    }

    // Check Admin sub-zones first if present
    const subZones = adminZone?.sub_zones || [];
    if (subZones.length > 0 && onToggleSubZone) {
      const subMatch = subZones.find((sz) => {
        const sName = String(sz.name || '').toLowerCase();
        const sType = String(sz.type || '').toLowerCase();
        return (sName && cmd.includes(sName)) || (sType && cmd.includes(sType));
      });
      if (subMatch) {
        await onToggleSubZone(subMatch.id, targetOn);
        report('success', `${subMatch.name} requested ${targetOn ? 'ON' : 'OFF'}.`);
        return;
      }
    }

    // Match main zone
    const zone = findZoneFromSpeech(cmd);
    if (!zone) {
      report('error', `Could not match a zone in "${rawText}".`, 'Zone not recognized. Please try again.');
      return;
    }

    // Critical safety lock (never allow voice shutdown of CRITICAL zones)
    if (zone.priority === 'CRITICAL' && !targetOn) {
      report(
        'warn',
        `Blocked: ${zone.name} is CRITICAL and cannot be turned off.`,
        `${zone.name} is a critical protected zone and cannot be turned off.`
      );
      return;
    }

    try {
      await onToggleZone?.(zone.id, targetOn);
      report('success', `Voice command sent: ${zone.name} → ${targetOn ? 'ON' : 'OFF'}.`, `Turning ${targetOn ? 'on' : 'off'} ${zone.name}.`);
    } catch (err) {
      report('error', `Failed to toggle ${zone.name}: ${err?.message || 'API error'}`, `Could not toggle ${zone.name}.`);
    }
  };

  const toggleListening = () => {
    if (!supported) return;

    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setListening(true);
      setTranscript('');
      setFeedback(null);
    };

    rec.onresult = (event) => {
      let live = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else live += piece;
      }
      setTranscript(finalText || live);
      if (finalText) {
        handleCommand(finalText);
      }
    };

    rec.onerror = (event) => {
      setListening(false);
      if (event.error === 'not-allowed') {
        report('error', 'Microphone permission denied. Allow mic access in browser settings.', '');
      } else if (event.error === 'no-speech') {
        setFeedback({ type: 'warn', text: 'No speech detected. Click the mic and try again.' });
      } else {
        setFeedback({ type: 'error', text: `Voice error: ${event.error}` });
      }
    };

    rec.onend = () => setListening(false);

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <div
      className="rounded-xl p-4 border shadow-sm flex flex-col gap-3"
      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!supported}
            onClick={toggleListening}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white transition shadow-sm ${
              !supported
                ? 'bg-gray-500 cursor-not-allowed opacity-60'
                : listening
                ? 'bg-red-500 animate-pulse'
                : 'hover:opacity-90'
            }`}
            style={!supported || listening ? undefined : { backgroundColor: 'var(--accent)' }}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{listening ? 'Listening... (Tap to stop)' : 'Voice Control'}</span>
          </button>

          <div>
            <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              Hands-Free Zone Control (Web Speech API)
            </p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {supported
                ? 'Free browser speech engine • Try: "Turn on computer lab", "Turn off workshop", "Status"'
                : 'Not supported in this browser — open in Chrome or Microsoft Edge.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setVoiceReply((v) => !v)}
          title={voiceReply ? 'Mute voice reply' : 'Enable voice reply'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition hover:opacity-80"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-soft-text)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {voiceReply ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>{voiceReply ? 'Voice Reply ON' : 'Muted'}</span>
        </button>
      </div>

      {(transcript || feedback) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          {transcript && (
            <span
              className="px-2.5 py-1 rounded-lg font-medium shrink-0"
              style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
            >
              Heard: &ldquo;{transcript}&rdquo;
            </span>
          )}
          {feedback && (
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                feedback.type === 'success'
                  ? 'text-emerald-500'
                  : feedback.type === 'warn'
                  ? 'text-amber-500'
                  : 'text-red-500'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : feedback.type === 'warn' ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              {feedback.text}
            </span>
          )}
        </div>
      )}
    </div>
  );
}