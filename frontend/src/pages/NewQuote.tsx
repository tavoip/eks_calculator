import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  api,
  CalculationResult,
  ComponentType,
  fmt,
  InstanceType,
  QuoteItemInput,
} from "../lib/api";

const ENVIRONMENTS = [
  "Production",
  "Non-Production",
  "DEV",
  "QA",
  "PreProd",
  "Custom",
];

interface GroupRow extends QuoteItemInput {
  _key: string;
}

const newRow = (defaultEnv: string, defaultCtId?: number): GroupRow => ({
  _key: Math.random().toString(36).slice(2),
  component_type_id: defaultCtId ?? null,
  group_description: "",
  environment: defaultEnv,
  number_of_microservices: 1,
  replicas_per_microservice: 1,
  cpu_millicores_per_pod: 0,
  memory_mb_per_pod: 0,
  storage_app_gb_per_pod: 0,
  storage_logs_gb_per_pod: 0,
  notes: "",
});

export default function NewQuote() {
  const navigate = useNavigate();
  const [componentTypes, setComponentTypes] = useState<ComponentType[]>([]);
  const [instanceTypes, setInstanceTypes] = useState<InstanceType[]>([]);

  // Header state
  const [quoteName, setQuoteName] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [environment, setEnvironment] = useState("Production");
  const [instanceTypeId, setInstanceTypeId] = useState<number | "">("");
  const [overhead, setOverhead] = useState(0);
  const [buffer, setBuffer] = useState(0);
  const [notes, setNotes] = useState("");

  const [rows, setRows] = useState<GroupRow[]>([newRow("Production")]);

  const [calc, setCalc] = useState<CalculationResult | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Load catalogs on mount
  useEffect(() => {
    (async () => {
      try {
        const [cts, its] = await Promise.all([
          api.listComponentTypes(),
          api.listInstanceTypes(),
        ]);
        setComponentTypes(cts);
        setInstanceTypes(its);
        if (its.length > 0) setInstanceTypeId(its[0].id);
        if (cts.length > 0) {
          setRows((prev) =>
            prev.map((r) =>
              r.component_type_id == null
                ? { ...r, component_type_id: cts[0].id }
                : r
            )
          );
        }
      } catch (e: any) {
        setError(e.message);
      }
    })();
  }, []);

  // Live calculation (debounced) calling backend
  const debounceRef = useRef<number | null>(null);
  useEffect(() => {
    if (instanceTypeId === "") {
      setCalc(null);
      return;
    }
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(async () => {
      try {
        const items: QuoteItemInput[] = rows.map((r) => ({
          component_type_id: r.component_type_id ?? null,
          group_description: r.group_description,
          environment: r.environment,
          number_of_microservices: r.number_of_microservices,
          replicas_per_microservice: r.replicas_per_microservice,
          cpu_millicores_per_pod: r.cpu_millicores_per_pod,
          memory_mb_per_pod: r.memory_mb_per_pod,
          storage_app_gb_per_pod: r.storage_app_gb_per_pod,
          storage_logs_gb_per_pod: r.storage_logs_gb_per_pod,
          notes: r.notes,
        }));
        const result = await api.calculate({
          instance_type_id: instanceTypeId as number,
          kubernetes_overhead_percent: overhead,
          buffer_percent: buffer,
          items,
        });
        setCalc(result);
        setCalcError(null);
      } catch (e: any) {
        setCalcError(e.message);
      }
    }, 250);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [rows, instanceTypeId, overhead, buffer]);

  const updateRow = (key: string, patch: Partial<GroupRow>) => {
    setRows((prev) =>
      prev.map((r) => (r._key === key ? { ...r, ...patch } : r))
    );
  };

  const addRow = () => {
    const defaultCt = componentTypes[0]?.id;
    setRows((prev) => [...prev, newRow(environment, defaultCt)]);
  };

  const removeRow = (key: string) => {
    setRows((prev) => prev.filter((r) => r._key !== key));
  };

  const enrichedItems = calc?.items ?? [];

  const save = async () => {
    if (!quoteName.trim()) {
      setError("Quote name is required.");
      return;
    }
    if (instanceTypeId === "") {
      setError("Please select an EC2 instance type.");
      return;
    }
    if (rows.length === 0) {
      setError("Add at least one component group.");
      return;
    }
    for (const r of rows) {
      if (
        r.number_of_microservices < 0 ||
        r.replicas_per_microservice < 0 ||
        r.cpu_millicores_per_pod < 0 ||
        r.memory_mb_per_pod < 0 ||
        r.storage_app_gb_per_pod < 0 ||
        r.storage_logs_gb_per_pod < 0
      ) {
        setError("Negative values are not allowed.");
        return;
      }
      if (!r.component_type_id) {
        setError("Each component group must have a component type selected.");
        return;
      }
    }

    setSaving(true);
    try {
      const created = await api.createQuote({
        quote_name: quoteName.trim(),
        customer_name: customerName.trim(),
        environment,
        instance_type_id: instanceTypeId as number,
        kubernetes_overhead_percent: overhead,
        buffer_percent: buffer,
        notes,
        items: rows.map((r) => ({
          component_type_id: r.component_type_id ?? null,
          group_description: r.group_description,
          environment: r.environment,
          number_of_microservices: r.number_of_microservices,
          replicas_per_microservice: r.replicas_per_microservice,
          cpu_millicores_per_pod: r.cpu_millicores_per_pod,
          memory_mb_per_pod: r.memory_mb_per_pod,
          storage_app_gb_per_pod: r.storage_app_gb_per_pod,
          storage_logs_gb_per_pod: r.storage_logs_gb_per_pod,
          notes: r.notes,
        })),
      });
      navigate(`/quotes/${created.id}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const selectedInstance = useMemo(
    () => instanceTypes.find((i) => i.id === instanceTypeId),
    [instanceTypes, instanceTypeId]
  );

  return (
    <div>
      <div className="page-header">
        <h2>New Quote</h2>
        <div className="actions">
          <button className="btn" onClick={() => navigate("/")}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={save}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Quote"}
          </button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card">
        <h3>Quote Header</h3>
        <div className="form-grid">
          <div className="field">
            <label>Quote name *</label>
            <input
              value={quoteName}
              onChange={(e) => setQuoteName(e.target.value)}
              placeholder="e.g. Production Connector Sizing"
            />
          </div>
          <div className="field">
            <label>Customer / Project</label>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Environment</label>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
            >
              {ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>EC2 Instance Type *</label>
            <select
              value={instanceTypeId}
              onChange={(e) =>
                setInstanceTypeId(
                  e.target.value === "" ? "" : Number(e.target.value)
                )
              }
            >
              <option value="">Select an instance type...</option>
              {instanceTypes.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} ({it.vcpu} vCPU / {it.memory_gb} GB /{" "}
                  {fmt.usd(it.monthly_cost_usd)})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Kubernetes overhead %</label>
            <input
              type="number"
              min={0}
              value={overhead}
              onChange={(e) =>
                setOverhead(Math.max(0, Number(e.target.value)))
              }
            />
          </div>
          <div className="field">
            <label>Buffer %</label>
            <input
              type="number"
              min={0}
              value={buffer}
              onChange={(e) =>
                setBuffer(Math.max(0, Number(e.target.value)))
              }
            />
          </div>
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0 }}>Component Groups</h3>
          <button className="btn btn-primary btn-sm" onClick={addRow}>
            + Add Component Group
          </button>
        </div>

        {rows.length === 0 && (
          <div className="empty">
            No component groups yet. Click <strong>+ Add Component Group</strong>.
          </div>
        )}

        {rows.map((r, idx) => {
          const enriched = enrichedItems[idx];
          return (
            <div key={r._key} className="group-card">
              <div className="group-card-header">
                <h4>Group #{idx + 1}</h4>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => removeRow(r._key)}
                >
                  Remove
                </button>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Component Type</label>
                  <select
                    value={r.component_type_id ?? ""}
                    onChange={(e) =>
                      updateRow(r._key, {
                        component_type_id:
                          e.target.value === ""
                            ? null
                            : Number(e.target.value),
                      })
                    }
                  >
                    <option value="">Select...</option>
                    {componentTypes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Group description</label>
                  <input
                    value={r.group_description ?? ""}
                    onChange={(e) =>
                      updateRow(r._key, { group_description: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label>Environment</label>
                  <select
                    value={r.environment}
                    onChange={(e) =>
                      updateRow(r._key, { environment: e.target.value })
                    }
                  >
                    {ENVIRONMENTS.map((env) => (
                      <option key={env} value={env}>
                        {env}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label># of microservices</label>
                  <input
                    type="number"
                    min={0}
                    value={r.number_of_microservices}
                    onChange={(e) =>
                      updateRow(r._key, {
                        number_of_microservices: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Replicas per microservice</label>
                  <input
                    type="number"
                    min={0}
                    value={r.replicas_per_microservice}
                    onChange={(e) =>
                      updateRow(r._key, {
                        replicas_per_microservice: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>CPU millicores / pod</label>
                  <input
                    type="number"
                    min={0}
                    value={r.cpu_millicores_per_pod}
                    onChange={(e) =>
                      updateRow(r._key, {
                        cpu_millicores_per_pod: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Memory MB / pod</label>
                  <input
                    type="number"
                    min={0}
                    value={r.memory_mb_per_pod}
                    onChange={(e) =>
                      updateRow(r._key, {
                        memory_mb_per_pod: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Storage app GB / pod</label>
                  <input
                    type="number"
                    min={0}
                    value={r.storage_app_gb_per_pod}
                    onChange={(e) =>
                      updateRow(r._key, {
                        storage_app_gb_per_pod: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Storage logs GB / pod</label>
                  <input
                    type="number"
                    min={0}
                    value={r.storage_logs_gb_per_pod}
                    onChange={(e) =>
                      updateRow(r._key, {
                        storage_logs_gb_per_pod: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                  />
                </div>
                <div className="field" style={{ gridColumn: "1 / -1" }}>
                  <label>Notes</label>
                  <input
                    value={r.notes ?? ""}
                    onChange={(e) =>
                      updateRow(r._key, { notes: e.target.value })
                    }
                  />
                </div>
              </div>
              {enriched && (
                <div className="group-stats">
                  <span>
                    Pods: <strong>{fmt.int(enriched.calculated_pods)}</strong>
                  </span>
                  <span>
                    CPU:{" "}
                    <strong>
                      {fmt.num2(enriched.calculated_cpu_vcpu)} vCPU
                    </strong>
                  </span>
                  <span>
                    Memory:{" "}
                    <strong>{fmt.num2(enriched.calculated_memory_gb)} GB</strong>
                  </span>
                  <span>
                    Storage:{" "}
                    <strong>
                      {fmt.num2(enriched.calculated_storage_gb)} GB
                    </strong>
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="card">
        <h3>Sizing Summary</h3>
        {calcError && <div className="error-banner">{calcError}</div>}
        {!selectedInstance && (
          <div className="empty">
            Select an EC2 instance type to see calculations.
          </div>
        )}
        {selectedInstance && calc && (
          <div className="summary-grid">
            <div className="summary-tile">
              <div className="label">Total Pods</div>
              <div className="value">{fmt.int(calc.total_pods)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Total CPU (vCPU)</div>
              <div className="value">{fmt.num2(calc.total_cpu_vcpu)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Total Memory (GB)</div>
              <div className="value">{fmt.num2(calc.total_memory_gb)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Total Storage (GB)</div>
              <div className="value">{fmt.num2(calc.total_storage_gb)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Adjusted CPU (vCPU)</div>
              <div className="value">{fmt.num2(calc.adjusted_cpu_vcpu)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Adjusted Memory (GB)</div>
              <div className="value">{fmt.num2(calc.adjusted_memory_gb)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Nodes by CPU</div>
              <div className="value">{fmt.int(calc.nodes_by_cpu)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Nodes by Memory</div>
              <div className="value">{fmt.int(calc.nodes_by_memory)}</div>
            </div>
            <div className="summary-tile highlight">
              <div className="label">Required Nodes</div>
              <div className="value">{fmt.int(calc.required_nodes)}</div>
            </div>
            <div className="summary-tile">
              <div className="label">Limiting Factor</div>
              <div className="value">{calc.limiting_factor}</div>
            </div>
            <div className="summary-tile highlight">
              <div className="label">Estimated Monthly Cost</div>
              <div className="value">
                {fmt.usd(calc.estimated_monthly_cost_usd)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
