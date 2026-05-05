import math
from typing import List, Dict, Any


def calculate_item(item: Dict[str, Any]) -> Dict[str, Any]:
    """Compute per-group calculations from raw inputs."""
    n = int(item.get("number_of_microservices", 0) or 0)
    r = int(item.get("replicas_per_microservice", 0) or 0)
    cpu_mc = float(item.get("cpu_millicores_per_pod", 0) or 0)
    mem_mb = float(item.get("memory_mb_per_pod", 0) or 0)
    s_app = float(item.get("storage_app_gb_per_pod", 0) or 0)
    s_log = float(item.get("storage_logs_gb_per_pod", 0) or 0)

    pods = n * r
    cpu_vcpu = (n * r * cpu_mc) / 1000.0
    memory_gb = (n * r * mem_mb) / 1000.0
    storage_gb = n * r * (s_app + s_log)

    return {
        "calculated_pods": pods,
        "calculated_cpu_vcpu": round(cpu_vcpu, 4),
        "calculated_memory_gb": round(memory_gb, 4),
        "calculated_storage_gb": round(storage_gb, 4),
    }


def calculate_totals(
    items: List[Dict[str, Any]],
    instance_vcpu: float,
    instance_memory_gb: float,
    instance_monthly_cost_usd: float,
    kubernetes_overhead_percent: float,
    buffer_percent: float,
) -> Dict[str, Any]:
    """Aggregate and compute final node sizing."""
    enriched = []
    total_pods = 0
    total_cpu = 0.0
    total_memory = 0.0
    total_storage = 0.0

    for it in items:
        calc = calculate_item(it)
        merged = {**it, **calc}
        enriched.append(merged)
        total_pods += calc["calculated_pods"]
        total_cpu += calc["calculated_cpu_vcpu"]
        total_memory += calc["calculated_memory_gb"]
        total_storage += calc["calculated_storage_gb"]

    overhead = max(float(kubernetes_overhead_percent or 0), 0.0)
    buffer = max(float(buffer_percent or 0), 0.0)
    factor = 1.0 + ((overhead + buffer) / 100.0)

    adjusted_cpu = total_cpu * factor
    adjusted_memory = total_memory * factor

    # Guard against zero/negative instance specs
    safe_vcpu = float(instance_vcpu) if instance_vcpu and instance_vcpu > 0 else 0
    safe_mem = float(instance_memory_gb) if instance_memory_gb and instance_memory_gb > 0 else 0

    if safe_vcpu > 0:
        nodes_by_cpu = math.ceil(adjusted_cpu / safe_vcpu) if adjusted_cpu > 0 else 0
    else:
        nodes_by_cpu = 0

    if safe_mem > 0:
        nodes_by_memory = math.ceil(adjusted_memory / safe_mem) if adjusted_memory > 0 else 0
    else:
        nodes_by_memory = 0

    required_nodes = max(nodes_by_cpu, nodes_by_memory)
    limiting_factor = "CPU" if nodes_by_cpu >= nodes_by_memory else "Memory"

    cost = required_nodes * float(instance_monthly_cost_usd or 0)

    return {
        "total_cpu_vcpu": round(total_cpu, 4),
        "total_memory_gb": round(total_memory, 4),
        "total_storage_gb": round(total_storage, 4),
        "total_pods": int(total_pods),
        "adjusted_cpu_vcpu": round(adjusted_cpu, 4),
        "adjusted_memory_gb": round(adjusted_memory, 4),
        "nodes_by_cpu": int(nodes_by_cpu),
        "nodes_by_memory": int(nodes_by_memory),
        "required_nodes": int(required_nodes),
        "limiting_factor": limiting_factor,
        "estimated_monthly_cost_usd": round(cost, 2),
        "items": enriched,
    }
