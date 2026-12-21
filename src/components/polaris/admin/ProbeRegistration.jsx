import React, { useMemo, useState } from 'react';
import { useCreateProbe } from '@/lib/polaris-api';
import ProbeForm from './ProbeForm';
import { ADDITIONAL_PROBE_ROLES, emptyAdditionalProbeDraft, probeCreatePayload } from './probeRegistration';

export default function ProbeRegistration({ backendVersion, onClose }) {
  const [draft, setDraft] = useState(emptyAdditionalProbeDraft);
  const mutation = useCreateProbe();
  const payload = useMemo(() => probeCreatePayload(draft), [draft]);
  const patch = values => setDraft(current => ({ ...current, ...values }));
  const submit = event => {
    event.preventDefault();
    mutation.mutate(payload, { onSuccess: onClose });
  };
  const serverError = mutation.isError ? `POST /api/v1/probes → ${mutation.error?.status ? `HTTP ${mutation.error.status}` : mutation.error?.message}` : null;
  return <ProbeForm mode="create" draft={draft} patch={patch} payload={payload} endpoint="POST /api/v1/probes"
    canSubmit permissionNote={null} busy={mutation.isPending} serverError={serverError}
    submitLabel="Enregistrer la sonde" title="Ajouter une sonde additionnelle" dialogLabel="Ajouter une sonde additionnelle" roles={ADDITIONAL_PROBE_ROLES}
    subtitle={`Registre OIRAN persistant · API ${backendVersion ?? '—'}`}
    onClose={onClose} onSubmit={submit}
    footerNote="Rôle Additionnelle (N3, N6, N9, S1-U, S5-U). Les nodes Contrôle et Session sont fixes par site. Aucun processus de capture n'est démarré par l'enregistrement."/>;
}
