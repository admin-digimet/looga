'use client';

import * as React from 'react';
import { createEventUi } from '../../../packages/event-ui/primitives';
import type { ExperienceTone } from '../../../packages/event-ui/experience-tokens';
import { EXPERIENCE_THEME_CLASS, experienceStyles } from '../../lib/experience/design-system';

/**
 * Opt-in scope for EXP pages only. Reuses the historic event-ui primitives
 * with the new scoped styling rather than changing the shared factory.
 * Mount a single scope per experience subtree; never wrap the historic layout.
 */
export function ExperienceScope({ children }: { children: React.ReactNode }) {
  return <div className={EXPERIENCE_THEME_CLASS}><style>{experienceStyles}</style>{children}</div>;
}

export const ExperienceUI = createEventUi(React);

export function ExperienceBadge({ tone = 'neutral', children }: { tone?: ExperienceTone; children: React.ReactNode }) {
  return <span className="exp-badge" data-tone={tone}>{children}</span>;
}

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'className' | 'aria-invalid' | 'aria-describedby'> & {
  label: string;
  help?: string;
  error?: string;
  id?: string;
};
export function ExperienceField({ label, help, error, id, ...input }: FieldProps) {
  const generated = React.useId();
  const fieldId = id ?? generated;
  const description = [help && fieldId + '-help', error && fieldId + '-error'].filter(Boolean).join(' ') || undefined;
  return <div className="exp-field">
    <label htmlFor={fieldId}>{label}</label>
    <input {...input} id={fieldId} className="exp-input" aria-invalid={Boolean(error) || undefined} aria-describedby={description}/>
    {help && <p id={fieldId + '-help'} className="exp-help">{help}</p>}
    {error && <p id={fieldId + '-error'} className="exp-help exp-error">{error}</p>}
  </div>;
}

type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'className' | 'aria-invalid' | 'aria-describedby'> & {
  label: string;
  help?: string;
  error?: string;
  id?: string;
};
export function ExperienceSelect({ label, help, error, id, children, ...select }: SelectProps) {
  const generated = React.useId();
  const fieldId = id ?? generated;
  const description = [help && fieldId + '-help', error && fieldId + '-error'].filter(Boolean).join(' ') || undefined;
  return <div className="exp-field">
    <label htmlFor={fieldId}>{label}</label>
    <select {...select} id={fieldId} className="exp-select" aria-invalid={Boolean(error) || undefined} aria-describedby={description}>{children}</select>
    {help && <p id={fieldId + '-help'} className="exp-help">{help}</p>}
    {error && <p id={fieldId + '-error'} className="exp-help exp-error">{error}</p>}
  </div>;
}

type ChipProps = Pick<React.InputHTMLAttributes<HTMLInputElement>, 'name' | 'value' | 'checked' | 'defaultChecked' | 'onChange' | 'disabled'> & {
  label: string;
  type?: 'checkbox' | 'radio';
};
export function ExperienceChip({ label, type = 'checkbox', ...input }: ChipProps) {
  return <label className="exp-chip"><input {...input} type={type}/><span>{label}</span></label>;
}

export function ExperienceIconButton({ label, children, ...button }: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'className'> & {
  label: string;
}) {
  return <button type="button" {...button} className="exp-icon-button" aria-label={label}><span aria-hidden="true">{children}</span></button>;
}
