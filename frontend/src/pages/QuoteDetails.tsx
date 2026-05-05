import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, fmt, Quote } from "../lib/api";

export default function QuoteDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      try {
        const q = await api.getQuote(Number(id));
        setQuote(q);
        setError(null);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const onDuplicate = async () => {
    if (!quote) return;
    try {
      const dup = await api.duplicateQuote(quote.id);
      navigate(`/quotes/${dup.id}`);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const onDelete = async () => {
    if (!quote) return;
    if (!confirm(`Delete quote "${quote.quote_name}"?`)) return;
    try {
      await api.deleteQuote(quote.id);
      navigate("/");
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <div className="card">Loading...</div>;
  if (error) return <div className="error-banner">{error}</div>;
  if (!quote) return <div className="empty">Quote not found.</div>;

  return (
    <div>
      <div className="page-header">
        <h2>{quote.quote_name}</h2>
        <div className="actions">
          <button className="btn" onClick={() => navigate("/")}>
            Back
          </button>
          <a
            className="btn"
            href={api.exportCsvUrl(quote.id)}
            target="_blank"
            rel="noreferrer"
          >
            Export CSV
          </a>
          <button className="btn" onClick={onDuplicate}>
            Duplicate
          </button>
          <button className="btn btn-danger" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>

      <div className="card">
        <h3>Quote Header</h3>
        <div className="form-grid">
          <Info label="Customer / Project" value={quote.customer_name || "-"} />
          <Info label="Environment" value={quote.environment} />
          <Info label="Instance Type" value={quote.instance_type_snapshot} />
          <Info
            label="Instance Specs"
            value={`${quote.instance_vcpu_snapshot} vCPU / ${quote.instance_memory_gb_snapshot} GB`}
          />
          <Info
            label="Cost / Node (snapshot)"
            value={fmt.usd(quote.instance_monthly_cost_usd_snapshot)}
          />
          <Info
            label="K8s Overhead %"
            value={`${quote.kubernetes_overhead_percent}%`}
          />
          <Info label="Buffer %" value={`${quote.buffer_percent}%`} />
          <Info label="Created" value={fmt.date(quote.created_at)} />
        </div>
        {quote.notes && (
          <div style={{ marginTop: 12 }}>
            <strong>Notes:</strong> {quote.notes}
          </div>
        )}
      </div>

      <div className="card">
        <h3>Component Groups</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Component Type</th>
              <th>Description</th>
              <th>Env</th>
              <th># MS</th>
              <th>Replicas</th>
              <th>CPU mC/pod</th>
              <th>Mem MB/pod</th>
              <th>App GB/pod</th>
              <th>Logs GB/pod</th>
              <th>Pods</th>
              <th>CPU vCPU</th>
              <th>Memory GB</th>
              <th>Storage GB</th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((it) => (
              <tr key={it.id}>
                <td>{it.component_type_snapshot}</td>
                <td>{it.group_description || "-"}</td>
                <td>{it.environment}</td>
                <td>{it.number_of_microservices}</td>
                <td>{it.replicas_per_microservice}</td>
                <td>{it.cpu_millicores_per_pod}</td>
                <td>{it.memory_mb_per_pod}</td>
                <td>{it.storage_app_gb_per_pod}</td>
                <td>{it.storage_logs_gb_per_pod}</td>
                <td>{fmt.int(it.calculated_pods)}</td>
                <td>{fmt.num2(it.calculated_cpu_vcpu)}</td>
                <td>{fmt.num2(it.calculated_memory_gb)}</td>
                <td>{fmt.num2(it.calculated_storage_gb)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Sizing Result</h3>
        <div className="summary-grid">
          <Tile label="Total Pods" value={fmt.int(quote.total_pods)} />
          <Tile
            label="Total CPU (vCPU)"
            value={fmt.num2(quote.total_cpu_vcpu)}
          />
          <Tile
            label="Total Memory (GB)"
            value={fmt.num2(quote.total_memory_gb)}
          />
          <Tile
            label="Total Storage (GB)"
            value={fmt.num2(quote.total_storage_gb)}
          />
          <Tile
            label="Adjusted CPU (vCPU)"
            value={fmt.num2(quote.adjusted_cpu_vcpu)}
          />
          <Tile
            label="Adjusted Memory (GB)"
            value={fmt.num2(quote.adjusted_memory_gb)}
          />
          <Tile label="Nodes by CPU" value={fmt.int(quote.nodes_by_cpu)} />
          <Tile
            label="Nodes by Memory"
            value={fmt.int(quote.nodes_by_memory)}
          />
          <Tile
            label="Required Nodes"
            value={fmt.int(quote.required_nodes)}
            highlight
          />
          <Tile label="Limiting Factor" value={quote.limiting_factor} />
          <Tile
            label="Estimated Monthly Cost"
            value={fmt.usd(quote.estimated_monthly_cost_usd)}
            highlight
          />
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="field">
      <label>{label}</label>
      <div style={{ padding: "6px 0", fontWeight: 500 }}>{value}</div>
    </div>
  );
}

function Tile({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className={`summary-tile${highlight ? " highlight" : ""}`}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  );
}
