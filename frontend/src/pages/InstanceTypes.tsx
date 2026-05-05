import { useEffect, useState } from "react";
import { api, fmt, InstanceType } from "../lib/api";

interface FormState {
  id?: number;
  name: string;
  vcpu: number;
  memory_gb: number;
  monthly_cost_usd: number;
  provider: string;
  notes: string;
}

const empty: FormState = {
  name: "",
  vcpu: 0,
  memory_gb: 0,
  monthly_cost_usd: 0,
  provider: "AWS",
  notes: "",
};

export default function InstanceTypes() {
  const [items, setItems] = useState<InstanceType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(empty);

  const load = async () => {
    try {
      setItems(await api.listInstanceTypes());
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

  const openEdit = (it: InstanceType) => {
    setForm({
      id: it.id,
      name: it.name,
      vcpu: it.vcpu,
      memory_gb: it.memory_gb,
      monthly_cost_usd: it.monthly_cost_usd,
      provider: it.provider,
      notes: it.notes || "",
    });
    setShowForm(true);
  };

  const submit = async () => {
    if (!form.name.trim()) {
      setError("Name is required.");
      return;
    }
    if (form.vcpu < 0 || form.memory_gb < 0 || form.monthly_cost_usd < 0) {
      setError("Numeric values must be zero or greater.");
      return;
    }
    try {
      const payload = {
        name: form.name.trim(),
        vcpu: form.vcpu,
        memory_gb: form.memory_gb,
        monthly_cost_usd: form.monthly_cost_usd,
        provider: form.provider || "AWS",
        notes: form.notes,
      };
      if (form.id) {
        await api.updateInstanceType(form.id, payload);
      } else {
        await api.createInstanceType(payload);
      }
      setShowForm(false);
      setError(null);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const remove = async (it: InstanceType) => {
    if (!confirm(`Delete instance type "${it.name}"?`)) return;
    try {
      await api.deleteInstanceType(it.id);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>EC2 Instance Types</h2>
        <button className="btn btn-primary" onClick={openCreate}>
          + Add Instance Type
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>vCPU</th>
            <th>Memory (GB)</th>
            <th>Monthly Cost</th>
            <th>Provider</th>
            <th>Notes</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id}>
              <td>{it.name}</td>
              <td>{it.vcpu}</td>
              <td>{it.memory_gb}</td>
              <td>{fmt.usd(it.monthly_cost_usd)}</td>
              <td>{it.provider}</td>
              <td>{it.notes || "-"}</td>
              <td className="actions">
                <button className="btn btn-sm" onClick={() => openEdit(it)}>
                  Edit
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => remove(it)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr>
              <td colSpan={7} className="empty">
                No instance types yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{form.id ? "Edit Instance Type" : "Add Instance Type"}</h3>
            <div className="form-grid">
              <div className="field">
                <label>Name</label>
                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Provider</label>
                <input
                  value={form.provider}
                  onChange={(e) =>
                    setForm({ ...form, provider: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>vCPU</label>
                <input
                  type="number"
                  min={0}
                  value={form.vcpu}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      vcpu: Math.max(0, Number(e.target.value)),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Memory (GB)</label>
                <input
                  type="number"
                  min={0}
                  value={form.memory_gb}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      memory_gb: Math.max(0, Number(e.target.value)),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Monthly cost (USD)</label>
                <input
                  type="number"
                  min={0}
                  value={form.monthly_cost_usd}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      monthly_cost_usd: Math.max(0, Number(e.target.value)),
                    })
                  }
                />
              </div>
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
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
