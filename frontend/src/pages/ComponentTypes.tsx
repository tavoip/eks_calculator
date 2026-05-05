import { useEffect, useState } from "react";
import { api, ComponentType, fmt } from "../lib/api";

interface FormState {
  id?: number;
  name: string;
  description: string;
}

const empty: FormState = { name: "", description: "" };

export default function ComponentTypes() {
  const [items, setItems] = useState<ComponentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(empty);

  const load = async () => {
    try {
      setItems(await api.listComponentTypes());
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setForm(empty);
    setShowForm(true);
  };
  const openEdit = (ct: ComponentType) => {
    setForm({ id: ct.id, name: ct.name, description: ct.description || "" });
    setShowForm(true);
  };

  const submit = async () => {
    if (!form.name.trim()) {
      setError("Name is required.");
      return;
    }
    try {
      if (form.id) {
        await api.updateComponentType(form.id, {
          name: form.name.trim(),
          description: form.description,
        });
      } else {
        await api.createComponentType({
          name: form.name.trim(),
          description: form.description,
        });
      }
      setShowForm(false);
      setError(null);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const remove = async (ct: ComponentType) => {
    if (!confirm(`Delete component type "${ct.name}"?`)) return;
    try {
      await api.deleteComponentType(ct.id);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>Component Types</h2>
        <button className="btn btn-primary" onClick={openCreate}>
          + Add Component Type
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Description</th>
            <th>Updated</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td>{c.description || "-"}</td>
              <td>{fmt.date(c.updated_at)}</td>
              <td className="actions">
                <button className="btn btn-sm" onClick={() => openEdit(c)}>
                  Edit
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => remove(c)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr>
              <td colSpan={4} className="empty">
                No component types yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{form.id ? "Edit Component Type" : "Add Component Type"}</h3>
            <div className="form-grid">
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Name</label>
                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                />
              </div>
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={submit}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
