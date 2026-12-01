'use client';
import { useActionState } from 'react';
import { saveSettingsAction, type SettingsFormState } from '@/app/(admin)/admin/actions';
import { SETTINGS_FIELDS } from '@/app/(admin)/admin/settings-fields';

/** Website settings (business info, WhatsApp number, delivery, hours). */
export default function SettingsForm({ initial }: { initial: Record<string, string> }) {
  const [state, formAction, pending] = useActionState<SettingsFormState, FormData>(saveSettingsAction, {
    errors: [],
    seq: 0,
  });
  const vals = state.values ?? initial;

  return (
    <>
      {state.errors.length > 0 && (
        <div className="alert alert-error">
          <ul>{[...new Set(state.errors)].map((er) => <li key={er}>{er}</li>)}</ul>
        </div>
      )}
      <form action={formAction} className="card narrow settings-form" key={state.seq}>
        {SETTINGS_FIELDS.map((f) => (
          <div key={f.key}>
            <label>
              {f.label}
              {f.type === 'textarea' ? (
                <textarea name={f.key} rows={3} defaultValue={vals[f.key] ?? ''} />
              ) : (
                <input type="text" name={f.key} defaultValue={vals[f.key] ?? ''} />
              )}
            </label>
            {f.key === 'whatsapp_number' && (
              <p className="hint">Format: country code + number, no &quot;+&quot; or spaces. Example: 60123456789</p>
            )}
          </div>
        ))}
        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={pending}>Save Settings</button>
        </div>
      </form>
    </>
  );
}
