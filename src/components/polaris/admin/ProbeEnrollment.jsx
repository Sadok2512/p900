import React, { useEffect, useState } from 'react';
import { useEnrollProbe } from '@/lib/polaris-api';
import { FooterButton, ProbeDialog, Section } from './ProbeForm';
import { countdownLabel, enrollErrorMessage, enrollmentFrom, remainingSeconds } from './probeIngest';

/*
 * 2.16.0 — R1 : enrôlement d'une sonde distante depuis l'app.
 * POST /probes/{id}/enroll rend un lien de paquet à usage unique (15 min) et la
 * commande d'installation, sans secret. Le lien vit seulement dans l'état de ce
 * dialogue : jamais stocké, journalisé ni réaffiché après fermeture.
 */
export default function ProbeEnrollment({ probeId, onClose }) {
  const enroll = useEnrollProbe();
  const [issued, setIssued] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!issued) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [issued]);

  const enrollment = issued?.enrollment ?? null;
  const left = enrollment ? remainingSeconds(enrollment, issued.at, now) : 0;
  const expired = !!enrollment && left === 0;
  const bundleName = `oiran-probe-${probeId}-enroll.tar`;

  const submit = event => {
    event.preventDefault();
    if (issued || enroll.isPending) return;
    enroll.mutate(probeId, {
      onSuccess: answer => {
        const value = enrollmentFrom(answer?.data);
        setIssued(value ? { enrollment: value, at: Date.now() } : { enrollment: null, at: Date.now() });
      },
    });
  };
  const copy = () => { navigator.clipboard?.writeText(enrollment.installCommand); setCopied(true); setTimeout(() => setCopied(false), 1600); };

  const footer = <>
    <span className="text-[12px] text-subtle">{enrollment ? 'Le lien ne sert qu’une fois : il disparaît à la fermeture.' : 'Le central signe le certificat de la sonde.'}</span>
    <span className="ml-auto flex items-center gap-2">
      <FooterButton onClick={onClose}>{issued ? 'Fermer' : 'Annuler'}</FooterButton>
      {!issued && <FooterButton type="submit" primary disabled={enroll.isPending}>{enroll.isPending ? 'En cours…' : 'Générer le lien'}</FooterButton>}
    </span>
  </>;

  return <ProbeDialog label="Enrôler la sonde" height="h-[min(600px,90vh)]" title="Enrôler la sonde"
    subtitle="POST /api/v1/probes/{id}/enroll · lien de paquet à usage unique, valable 15 min"
    identifier={probeId} onClose={onClose} onSubmit={submit} footer={footer}>
    {!issued && <Section title="Étapes">
      <ol className="list-decimal space-y-1.5 pl-5 text-[13px] text-ink-2">
        <li>Générer le lien (ci-dessous).</li>
        <li>Télécharger le paquet : il contient le certificat de la sonde et n’est servi qu’une fois.</li>
        <li>Le copier sur la machine de la sonde et lancer la commande d’installation.</li>
        <li>La sonde passe « En ligne » dans le tableau dès son premier segment.</li>
      </ol>
    </Section>}

    {enroll.isError && <div role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-[12.5px] text-danger">{enrollErrorMessage(enroll.error)}</div>}

    {issued && !enrollment && <div role="alert" className="rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-[12.5px] text-warning">Réponse d’enrôlement inattendue : aucun lien affiché.</div>}

    {enrollment && <>
      <Section title="1 · Paquet d’enrôlement">
        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          {expired
            ? <span className="text-danger">Lien expiré : fermez et générez un nouveau lien.</span>
            : <a href={enrollment.bundleUrl} download={bundleName} rel="noreferrer" onClick={() => setDownloaded(true)}
                className="inline-flex h-9 items-center rounded-md bg-[var(--app-accent)] px-4 text-[12.5px] font-medium text-white">Télécharger le paquet</a>}
          <span className={`font-mono tabular-nums ${left < 60 ? 'text-danger' : 'text-muted-foreground'}`}>{expired ? '0:00' : countdownLabel(left)}</span>
          {downloaded && <span className="text-[12px] text-success">Téléchargé : un second téléchargement est refusé.</span>}
        </div>
        {enrollment.certificateSha256 && <p className="mt-2 break-all font-mono text-[11.5px] text-subtle">certificat SHA-256 {enrollment.certificateSha256}</p>}
      </Section>
      <Section title="2 · Installation sur la machine de la sonde">
        <div className="flex items-start gap-2">
          <pre className="min-w-0 flex-1 whitespace-pre-wrap break-all rounded-md border border-border bg-surface-2 px-3 py-2 font-mono text-[12.5px] text-foreground">{enrollment.installCommand}</pre>
          <button type="button" onClick={copy} className="h-9 shrink-0 rounded-md border border-border px-3 text-[12.5px] text-ink-2 hover:bg-surface-2">{copied ? 'Copié' : 'Copier'}</button>
        </div>
        <p className="mt-2 text-[12px] text-subtle">Le script installe le paquet puis efface le fichier téléchargé.</p>
      </Section>
    </>}
  </ProbeDialog>;
}
