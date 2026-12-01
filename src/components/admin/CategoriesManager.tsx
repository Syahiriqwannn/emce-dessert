'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import {
  deleteCategoryAction,
  saveCategoryAction,
  type CategoryFormState,
} from '@/app/(admin)/admin/actions';
import { strimwidth } from '@/lib/format';
import ConfirmForm from './ConfirmForm';

interface Cat {
  id: number;
  category_name: string;
  description: string | null;
  cnt: number;
}

/** Category list + add/edit form. A category that still has products cannot be deleted. */
export default function CategoriesManager({ cats, editing }: { cats: Cat[]; editing: Cat | null }) {
  const [state, formAction, pending] = useActionState<CategoryFormState, FormData>(saveCategoryAction, {
    errors: [],
    seq: 0,
  });
  const formName = state.values?.category_name ?? editing?.category_name ?? '';
  const formDesc = state.values?.description ?? editing?.description ?? '';

  return (
    <>
      {state.errors.length > 0 && <div className="alert alert-error">{state.errors.join(' ')}</div>}

      <div className="two-col">
        <div className="card">
          <div className="card-head"><h2>All Categories</h2></div>
          <div className="table-wrap">
            <table className="responsive">
              <thead><tr><th>Name</th><th>Products</th><th>Actions</th></tr></thead>
              <tbody>
                {cats.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Name">
                      <strong>{c.category_name}</strong><br />
                      <small className="muted">{strimwidth(c.description, 70)}</small>
                    </td>
                    <td data-label="Products">{c.cnt}</td>
                    <td className="act-cell" data-label="Actions">
                      <div className="act-wrap">
                        <Link className="btn btn-outline btn-sm" href={`/admin/categories?edit=${c.id}`}>Edit</Link>
                        <ConfirmForm action={deleteCategoryAction} message="Delete this category?">
                          <input type="hidden" name="id" value={c.id} />
                          <button className="btn btn-danger btn-sm" type="submit">Delete</button>
                        </ConfirmForm>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2>{editing ? 'Edit Category' : 'Add Category'}</h2>
          <form action={formAction} key={`${editing?.id ?? 'new'}-${state.seq}`}>
            <input type="hidden" name="action" value={editing ? 'edit' : 'add'} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <label>Category Name *
              <input type="text" name="category_name" maxLength={100} required defaultValue={formName} />
            </label>
            <label>Description<textarea name="description" rows={4} defaultValue={formDesc} /></label>
            <div className="form-actions">
              <button className="btn btn-primary" type="submit" disabled={pending}>
                {editing ? 'Save Changes' : 'Add Category'}
              </button>
              {editing && <Link className="btn btn-outline" href="/admin/categories">Cancel</Link>}
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
