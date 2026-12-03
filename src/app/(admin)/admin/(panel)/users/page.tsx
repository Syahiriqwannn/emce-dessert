import type { Metadata } from 'next';
import ConfirmForm from '@/components/admin/ConfirmForm';
import Flash from '@/components/admin/Flash';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { createServiceClient } from '@/lib/supabase/service';
import { addAdminAction, removeAdminAction } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Users' };

type SP = Promise<Record<string, string | string[] | undefined>>;

const fmt = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-GB', {
        day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kuala_Lumpur',
      }).format(new Date(iso))
    : 'Never';

/** Admin accounts: list, add (email + password), remove. */
export default async function AdminUsersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { user } = await requireAdmin();
  const svc = createServiceClient();

  if (!svc) {
    return (
      <>
        <Flash flash={flashFrom(sp)} />
        <div className="card users-setup">
          <h2>One-time setup needed</h2>
          <p>
            Adding and removing admins needs your Supabase <strong>service role key</strong> on the server.
            It stays on the server and is never sent to the browser.
          </p>
          <ol>
            <li>Supabase dashboard → <strong>Project Settings → API Keys</strong> → copy the <strong>service_role</strong> (or <strong>secret</strong>) key.</li>
            <li>Local: add <code>SUPABASE_SERVICE_ROLE_KEY=…</code> to <code>.env.local</code>, then restart <code>npm run dev</code>.</li>
            <li>Live site: Vercel → your project → <strong>Settings → Environment Variables</strong> → add <code>SUPABASE_SERVICE_ROLE_KEY</code>, then <strong>Redeploy</strong>.</li>
          </ol>
          <p className="hint">Never put this key in a variable that starts with NEXT_PUBLIC_, and never share it.</p>
        </div>
      </>
    );
  }

  const [adminsRes, usersRes] = await Promise.all([
    svc.from('admins').select('user_id, email, created_at').order('created_at'),
    svc.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);
  const lastSignIn = new Map((usersRes.data?.users ?? []).map((u) => [u.id, u.last_sign_in_at]));
  const admins = (adminsRes.data ?? []) as { user_id: string; email: string | null; created_at: string }[];

  return (
    <>
      <Flash flash={flashFrom(sp)} />
      <div className="users-grid">
        <div className="card">
          <div className="card-head"><h2>Admins ({admins.length})</h2></div>
          <p className="hint">Everyone listed here has full access to the admin panel (products, orders, settings, users).</p>
          <div className="table-wrap">
            <table className="responsive">
              <thead>
                <tr><th>Email</th><th>Added</th><th>Last sign-in</th><th></th></tr>
              </thead>
              <tbody>
                {admins.map((a) => {
                  const me = a.user_id === user.id;
                  return (
                    <tr key={a.user_id}>
                      <td data-label="Email">
                        <strong>{a.email ?? '—'}</strong> {me && <span className="badge on">You</span>}
                      </td>
                      <td data-label="Added">{fmt(a.created_at)}</td>
                      <td data-label="Last sign-in">{fmt(lastSignIn.get(a.user_id))}</td>
                      <td className="act-cell">
                        {me ? (
                          <span className="muted">—</span>
                        ) : admins.length > 1 ? (
                          <ConfirmForm action={removeAdminAction} message={`Remove ${a.email ?? 'this admin'}? Their login will be deleted.`}>
                            <input type="hidden" name="id" value={a.user_id} />
                            <button className="btn btn-danger btn-sm" type="submit">Remove</button>
                          </ConfirmForm>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <form action={addAdminAction} className="card users-add">
          <h2>Add an admin</h2>
          <label>
            Email
            <input type="email" name="email" required maxLength={200} autoComplete="off" placeholder="name@example.com" />
          </label>
          <label>
            Password
            <input type="password" name="password" minLength={8} maxLength={72} autoComplete="new-password" placeholder="At least 8 characters" />
          </label>
          <p className="hint">
            Each admin needs their own email. Gmail tip: <code>you+admin2@gmail.com</code> counts as a different email but arrives in
            the same inbox. If the email already has a login, it is simply given admin access (password is ignored).
          </p>
          <button className="btn btn-primary" type="submit">Add admin</button>
        </form>
      </div>
    </>
  );
}
