// API base URL. In Docker the frontend runs in the browser,
// so it reaches the backend via the host-exposed port.
export const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined) ??
  "http://localhost:8000";

export interface ComponentType {
  id: number;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface InstanceType {
  id: number;
  name: string;
  vcpu: number;
  memory_gb: number;
  monthly_cost_usd: number;
  provider: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface QuoteItemInput {
  component_type_id?: number | null;
  component_type_snapshot?: string | null;
  group_description?: string;
  environment: string;
  number_of_microservices: number;
  replicas_per_microservice: number;
  cpu_millicores_per_pod: number;
  memory_mb_per_pod: number;
  storage_app_gb_per_pod: number;
  storage_logs_gb_per_pod: number;
  notes?: string;
}

export interface QuoteItem extends QuoteItemInput {
  id: number;
  quote_id: number;
  component_type_snapshot: string;
  calculated_pods: number;
  calculated_cpu_vcpu: number;
  calculated_memory_gb: number;
  calculated_storage_gb: number;
}

export interface Quote {
  id: number;
  quote_name: string;
  customer_name: string;
  environment: string;
  instance_type_id: number | null;
  instance_type_snapshot: string;
  instance_vcpu_snapshot: number;
  instance_memory_gb_snapshot: number;
  instance_monthly_cost_usd_snapshot: number;
  kubernetes_overhead_percent: number;
  buffer_percent: number;
  notes: string;
  total_cpu_vcpu: number;
  total_memory_gb: number;
  total_storage_gb: number;
  total_pods: number;
  adjusted_cpu_vcpu: number;
  adjusted_memory_gb: number;
  nodes_by_cpu: number;
  nodes_by_memory: number;
  required_nodes: number;
  limiting_factor: string;
  estimated_monthly_cost_usd: number;
  created_at: string;
  updated_at: string;
  items: QuoteItem[];
}

export interface QuoteListItem {
  id: number;
  quote_name: string;
  customer_name: string;
  environment: string;
  instance_type_snapshot: string;
  required_nodes: number;
  estimated_monthly_cost_usd: number;
  created_at: string;
}

export interface CalculationResult {
  total_cpu_vcpu: number;
  total_memory_gb: number;
  total_storage_gb: number;
  total_pods: number;
  adjusted_cpu_vcpu: number;
  adjusted_memory_gb: number;
  nodes_by_cpu: number;
  nodes_by_memory: number;
  required_nodes: number;
  limiting_factor: string;
  estimated_monthly_cost_usd: number;
  items: Array<
    QuoteItemInput & {
      calculated_pods: number;
      calculated_cpu_vcpu: number;
      calculated_memory_gb: number;
      calculated_storage_gb: number;
    }
  >;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.detail) detail = data.detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as unknown as T;
  return (await res.json()) as T;
}

export const api = {
  // Component types
  listComponentTypes: () =>
    request<ComponentType[]>("/api/component-types"),
  createComponentType: (body: { name: string; description?: string }) =>
    request<ComponentType>("/api/component-types", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateComponentType: (
    id: number,
    body: { name: string; description?: string }
  ) =>
    request<ComponentType>(`/api/component-types/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteComponentType: (id: number) =>
    request<void>(`/api/component-types/${id}`, { method: "DELETE" }),

  // Instance types
  listInstanceTypes: () => request<InstanceType[]>("/api/instance-types"),
  createInstanceType: (body: Omit<InstanceType, "id" | "created_at" | "updated_at">) =>
    request<InstanceType>("/api/instance-types", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateInstanceType: (
    id: number,
    body: Omit<InstanceType, "id" | "created_at" | "updated_at">
  ) =>
    request<InstanceType>(`/api/instance-types/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteInstanceType: (id: number) =>
    request<void>(`/api/instance-types/${id}`, { method: "DELETE" }),

  // Quotes
  listQuotes: () => request<QuoteListItem[]>("/api/quotes"),
  getQuote: (id: number) => request<Quote>(`/api/quotes/${id}`),
  createQuote: (body: {
    quote_name: string;
    customer_name: string;
    environment: string;
    instance_type_id: number;
    kubernetes_overhead_percent: number;
    buffer_percent: number;
    notes?: string;
    items: QuoteItemInput[];
  }) =>
    request<Quote>("/api/quotes", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteQuote: (id: number) =>
    request<void>(`/api/quotes/${id}`, { method: "DELETE" }),
  duplicateQuote: (id: number) =>
    request<Quote>(`/api/quotes/${id}/duplicate`, { method: "POST" }),
  exportCsvUrl: (id: number) => `${API_BASE}/api/quotes/${id}/export-csv`,

  // Calculator
  calculate: (body: {
    instance_type_id?: number | null;
    instance_vcpu?: number | null;
    instance_memory_gb?: number | null;
    instance_monthly_cost_usd?: number | null;
    kubernetes_overhead_percent: number;
    buffer_percent: number;
    items: QuoteItemInput[];
  }) =>
    request<CalculationResult>("/api/calculate", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};

// Helpers
export const fmt = {
  num2: (n: number) => Number(n ?? 0).toFixed(2),
  int: (n: number) => Math.round(n ?? 0).toString(),
  usd: (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(n ?? 0),
  date: (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString();
  },
};
