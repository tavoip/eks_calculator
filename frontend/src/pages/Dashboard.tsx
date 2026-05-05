import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, fmt, QuoteListItem } from "../lib/api";

export default function Dashboard() {
  const [quotes, setQuotes] = useState<QuoteListItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.listQuotes();
      setQuotes(data);
      setError(null);
    } catch (e: any) {
      setError(e.message || "Failed to load quotes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <div className="page-header">
        <h2>Dashboard</h2>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/quotes/new")}
        >
          + New Quote
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="card">Loading...</div>
      ) : quotes.length === 0 ? (
        <div className="card empty">
          No quotes yet. Click <strong>+ New Quote</strong> to create one.
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Quote</th>
              <th>Customer / Project</th>
              <th>Environment</th>
              <th>Instance</th>
              <th>Required Nodes</th>
              <th>Estimated Monthly Cost</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {quotes.map((q) => (
              <tr key={q.id}>
                <td>
                  <Link to={`/quotes/${q.id}`}>{q.quote_name}</Link>
                </td>
                <td>{q.customer_name || "-"}</td>
                <td>{q.environment}</td>
                <td>{q.instance_type_snapshot}</td>
                <td>{fmt.int(q.required_nodes)}</td>
                <td>{fmt.usd(q.estimated_monthly_cost_usd)}</td>
                <td>{fmt.date(q.created_at)}</td>
                <td>
                  <Link className="btn btn-sm" to={`/quotes/${q.id}`}>
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
