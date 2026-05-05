from sqlalchemy.orm import Session

from . import models
from .calculations import calculate_totals


SEED_COMPONENT_TYPES = [
    {"name": "Connector", "description": "Connector microservices"},
    {"name": "TMF", "description": "TMF API microservices"},
    {"name": "Orchestrator", "description": "Orchestrator microservices"},
]

SEED_INSTANCE_TYPES = [
    {"name": "t3.xlarge", "vcpu": 4, "memory_gb": 16,
     "monthly_cost_usd": 120, "provider": "AWS", "notes": ""},
    {"name": "t3.2xlarge", "vcpu": 8, "memory_gb": 32,
     "monthly_cost_usd": 240, "provider": "AWS", "notes": ""},
    {"name": "m5.2xlarge", "vcpu": 8, "memory_gb": 32,
     "monthly_cost_usd": 280, "provider": "AWS", "notes": ""},
    {"name": "m6i.2xlarge", "vcpu": 8, "memory_gb": 32,
     "monthly_cost_usd": 300, "provider": "AWS", "notes": ""},
]


def seed_database(db: Session) -> None:
    # Component types
    for ct in SEED_COMPONENT_TYPES:
        existing = db.query(models.ComponentType).filter_by(
            name=ct["name"]).first()
        if not existing:
            db.add(models.ComponentType(**ct))

    # Instance types
    for it in SEED_INSTANCE_TYPES:
        existing = db.query(models.InstanceType).filter_by(
            name=it["name"]).first()
        if not existing:
            db.add(models.InstanceType(**it))

    db.commit()

    # Sample quote (only if no quotes exist)
    if db.query(models.Quote).count() == 0:
        connector = db.query(models.ComponentType).filter_by(
            name="Connector").first()
        instance = db.query(models.InstanceType).filter_by(
            name="t3.2xlarge").first()
        if connector and instance:
            items = [{
                "component_type_id": connector.id,
                "component_type_snapshot": connector.name,
                "group_description": "Production connectors",
                "environment": "Production",
                "number_of_microservices": 11,
                "replicas_per_microservice": 12,
                "cpu_millicores_per_pod": 800,
                "memory_mb_per_pod": 1200,
                "storage_app_gb_per_pod": 5,
                "storage_logs_gb_per_pod": 15,
                "notes": "",
            }]
            result = calculate_totals(
                items=items,
                instance_vcpu=instance.vcpu,
                instance_memory_gb=instance.memory_gb,
                instance_monthly_cost_usd=instance.monthly_cost_usd,
                kubernetes_overhead_percent=0,
                buffer_percent=0,
            )

            quote = models.Quote(
                quote_name="Production Connector Sizing",
                customer_name="Sample Project",
                environment="Production",
                instance_type_id=instance.id,
                instance_type_snapshot=instance.name,
                instance_vcpu_snapshot=instance.vcpu,
                instance_memory_gb_snapshot=instance.memory_gb,
                instance_monthly_cost_usd_snapshot=instance.monthly_cost_usd,
                kubernetes_overhead_percent=0,
                buffer_percent=0,
                notes="Seed sample quote",
                total_cpu_vcpu=result["total_cpu_vcpu"],
                total_memory_gb=result["total_memory_gb"],
                total_storage_gb=result["total_storage_gb"],
                total_pods=result["total_pods"],
                adjusted_cpu_vcpu=result["adjusted_cpu_vcpu"],
                adjusted_memory_gb=result["adjusted_memory_gb"],
                nodes_by_cpu=result["nodes_by_cpu"],
                nodes_by_memory=result["nodes_by_memory"],
                required_nodes=result["required_nodes"],
                limiting_factor=result["limiting_factor"],
                estimated_monthly_cost_usd=result["estimated_monthly_cost_usd"],
            )
            db.add(quote)
            db.flush()

            for raw, enriched in zip(items, result["items"]):
                db.add(models.QuoteItem(
                    quote_id=quote.id,
                    component_type_id=raw["component_type_id"],
                    component_type_snapshot=raw["component_type_snapshot"],
                    group_description=raw["group_description"],
                    environment=raw["environment"],
                    number_of_microservices=raw["number_of_microservices"],
                    replicas_per_microservice=raw["replicas_per_microservice"],
                    cpu_millicores_per_pod=raw["cpu_millicores_per_pod"],
                    memory_mb_per_pod=raw["memory_mb_per_pod"],
                    storage_app_gb_per_pod=raw["storage_app_gb_per_pod"],
                    storage_logs_gb_per_pod=raw["storage_logs_gb_per_pod"],
                    calculated_pods=enriched["calculated_pods"],
                    calculated_cpu_vcpu=enriched["calculated_cpu_vcpu"],
                    calculated_memory_gb=enriched["calculated_memory_gb"],
                    calculated_storage_gb=enriched["calculated_storage_gb"],
                    notes=raw["notes"],
                ))
            db.commit()
