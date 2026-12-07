import StatusIndicator, { type StatusTone } from "./StatusIndicator";
import { safeErrorMessage } from '@/lib/safe-error-message';
import { available, type Metrics } from '@/lib/polaris-api';

type Props = {
  metrics?: Metrics | undefined;
  pending: boolean;
  error?: unknown;
  version: string;
  demo: boolean;
  t: (label: string) => string;
};

export function captureStatus(state: string | undefined, pending: boolean, error: unknown) {
  if (error) {
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    return ['NETWORK_ERROR', 'BACKEND_UNREACHABLE', 'TIMEOUT'].includes(String(code))
      ? 'DISCONNECTED' : 'ERROR';
  }
  const normalized = state?.trim().toUpperCase();
  if (normalized === 'ACTIVE' || normalized === 'RUNNING') return 'CAPTURING';
  return normalized || (pending ? 'CONNECTING' : 'UNKNOWN');
}

export function captureTone(state:string):StatusTone {
  if(state==='CAPTURING')return 'success';
  if(['CONNECTING','STARTING','STOPPING','PROCESSING'].includes(state))return 'warning';
  if(['DISCONNECTED','ERROR','BLOCKED','FAILED'].includes(state))return 'danger';
  return 'muted';
}

export default function StatusBar({metrics,pending,error,version,demo,t}:Props) {
  const capture = captureStatus(metrics?.capture_state,pending,error);
  const segments = available(metrics?.segments_ingested);
  const release = 'POLARIS '+version;
  const mode = demo ? t('Données de démo') : undefined;
  const captureTitle = error instanceof Error ? capture+' · '+safeErrorMessage(error) : capture;

  return <footer className="polaris-statusbar" aria-label={t('Barre d’état')}>
    <span className="polaris-statusbar-field polaris-statusbar-capture">
      <span>{t('Capture')} :</span>
      <span data-capture-state={capture}><StatusIndicator tone={captureTone(capture)} active={!demo&&capture==='CAPTURING'} title={captureTitle}>{capture}</StatusIndicator></span>
    </span>
    <span className="polaris-statusbar-field polaris-statusbar-segments">
      <span>{t('Segments ingérés')} :</span>
      <span className="polaris-statusbar-counter" title={String(segments)}>{segments}</span>
    </span>
    {mode&&<span className="polaris-statusbar-mode" title={mode}>{mode}</span>}
    <span className="polaris-statusbar-version font-mono" title={release}>{release}</span>
  </footer>;
}
