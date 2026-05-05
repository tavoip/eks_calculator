import csv
import io
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..calculations import calculate_totals

router = APIRouter(prefix="/api/quotes", tags=["quotes"])


def _resolve_component_snapshot(db: Session, item: schemas.QuoteItemInput) -> str:
    if item.component_type_snapshot:
        return item.component_type_snapshot
    if item.component_type_id:
        ct = db.get(models.ComponentType, item.component_type_id)
        if ct:
            return ct.name
    return "Unknown"


def _persist_quote(
    db: Session,
    payload: schemas.QuoteCreate,
) -> models.Quote:
    instance = db.get(models.InstanceType, payload.instance_type_id)
    if not instance:
        raise HTTPException(400, "Selected instance type does not exist.")

    if not payload.items:
        raise HTTPException(400, "A quote must have at least one component group.")

    raw_items = []
    for it in payload.items:
        snapshot = _resolve_component_snapshot(db, it)
        raw_items.append({
            "component_type_id": it.component_type_id,
            "component_type_snapshot": snapshot,
            "group_description": it.group_description or "",
            "environment": it.environment or "Production",
            "number_of_microservices": it.number_of_microservices,
            "replicas_per_microservice": it.replicas_per_microservice,
            "cpu_millicores_per_pod": it.cpu_millicores_per_pod,
            "memory_mb_per_pod": it.memory_mb_per_pod,
            "storage_app_gb_per_pod": it.storage_app_gb_per_pod,
            "storage_logs_gb_per_pod": it.storage_logs_gb_per_pod,
            "notes": it.notes or "",
        })

    result = calculate_totals(
        items=raw_items,
        instance_vcpu=instance.vcpu,
        instance_memory_gb=instance.memory_gb,
        instance_monthly_cost_usd=instance.monthly_cost_usd,
        kubernetes_overhead_percent=payload.kubernetes_overhead_percent,
        buffer_percent=payload.buffer_percent,
    )

    quote = models.Quote(
        quote_name=payload.quote_name.strip(),
        customer_name=(payload.customer_name or "").strip(),
        environment=payload.environment or "Production",
        instance_type_id=instance.id,
        instance_type_snapshot=instance.name,
        instance_vcpu_snapshot=instance.vcpu,
        instance_memory_gb_snapshot=instance.memory_gb,
        instance_monthly_cost_usd_snapshot=instance.monthly_cost_usd,
        kubernetes_overhead_percent=payload.kubernetes_overhead_percent,
        buffer_percent=payload.buffer_percent,
        notes=payload.notes or "",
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

    for raw, enriched in zip(raw_items, result["items"]):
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
    db.refresh(quote)
    return quote


@router.get("", response_model=list[schemas.QuoteListItem])
def list_quotes(db: Session = Depends(get_db)):
    return db.query(models.Quote).order_by(
        models.Quote.created_at.desc()).all()


@router.get("/{quote_id}", response_model=schemas.QuoteOut)
def get_quote(quote_id: int, db: Session = Depends(get_db)):
    obj = db.get(models.Quote, quote_id)
    if not obj:
        raise HTTPException(404, "Quote not found")
    return obj


@router.post("", response_model=schemas.QuoteOut,
             status_code=status.HTTP_201_CREATED)
def create_quote(payload: schemas.QuoteCreate, db: Session = Depends(get_db)):
    return _persist_quote(db, payload)


@router.delete("/{quote_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quote(quote_id: int, db: Session = Depends(get_db)):
    obj = db.get(models.Quote, quote_id)
    if not obj:
        raise HTTPException(404, "Quote not found")
    db.delete(obj)
    db.commit()
    return None


@router.post("/{quote_id}/duplicate", response_model=schemas.QuoteOut,
             status_code=status.HTTP_201_CREATED)
def duplicate_quote(quote_id: int, db: Session = Depends(get_db)):
    src = db.get(models.Quote, quote_id)
    if not src:
        raise HTTPException(404, "Quote not found")
    if not src.instance_type_id:
        raise HTTPException(
            400, "Cannot duplicate: original instance type was deleted.")

    items = [
        schemas.QuoteItemInput(
            component_type_id=i.component_type_id,
            component_type_snapshot=i.component_type_snapshot,
            group_description=i.group_description,
            environment=i.environment,
            number_of_microservices=i.number_of_microservices,
            replicas_per_microservice=i.replicas_per_microservice,
            cpu_millicores_per_pod=i.cpu_millicores_per_pod,
            memory_mb_per_pod=i.memory_mb_per_pod,
            storage_app_gb_per_pod=i.storage_app_gb_per_pod,
            storage_logs_gb_per_pod=i.storage_logs_gb_per_pod,
            notes=i.notes or "",
        )
        for i in src.items
    ]

    payload = schemas.QuoteCreate(
        quote_name=f"{src.quote_name} (Copy)",
        customer_name=src.customer_name,
        environment=src.environment,
        instance_type_id=src.instance_type_id,
        kubernetes_overhead_percent=src.kubernetes_overhead_percent,
        buffer_percent=src.buffer_percent,
        notes=src.notes or "",
        items=items,
    )
    return _persist_quote(db, payload)


@router.get("/{quote_id}/export-csv")
def export_quote_csv(quote_id: int, db: Session = Depends(get_db)):
    q = db.get(models.Quote, quote_id)
    if not q:
        raise HTTPException(404, "Quote not found")

    buf = io.StringIO()
    writer = csv.writer(buf)

    writer.writerow(["EKS Sizing Quote Export"])
    writer.writerow(["Quote Name", q.quote_name])
    writer.writerow(["Customer", q.customer_name])
    writer.writerow(["Environment", q.environment])
    writer.writerow(["Instance Type", q.instance_type_snapshot])
    writer.writerow(["Instance vCPU", q.instance_vcpu_snapshot])
    writer.writerow(["Instance Memory (GB)", q.instance_memory_gb_snapshot])
    writer.writerow(["Monthly Cost / Node (USD)",
                    q.instance_monthly_cost_usd_snapshot])
    writer.writerow(["K8s Overhead %", q.kubernetes_overhead_percent])
    writer.writerow(["Buffer %", q.buffer_percent])
    writer.writerow([])

    writer.writerow([
        "Component Type", "Group Description", "Environment",
        "# Microservices", "Replicas", "CPU mC/pod", "Mem MB/pod",
        "App GB/pod", "Logs GB/pod", "Pods", "CPU vCPU",
        "Memory GB", "Storage GB",
    ])
    for it in q.items:
        writer.writerow([
            it.component_type_snapshot, it.group_description, it.environment,
            it.number_of_microservices, it.replicas_per_microservice,
            it.cpu_millicores_per_pod, it.memory_mb_per_pod,
            it.storage_app_gb_per_pod, it.storage_logs_gb_per_pod,
            it.calculated_pods, f"{it.calculated_cpu_vcpu:.2f}",
            f"{it.calculated_memory_gb:.2f}",
            f"{it.calculated_storage_gb:.2f}",
        ])

    writer.writerow([])
    writer.writerow(["Totals"])
    writer.writerow(["Total Pods", q.total_pods])
    writer.writerow(["Total CPU (vCPU)", f"{q.total_cpu_vcpu:.2f}"])
    writer.writerow(["Total Memory (GB)", f"{q.total_memory_gb:.2f}"])
    writer.writerow(["Total Storage (GB)", f"{q.total_storage_gb:.2f}"])
    writer.writerow(["Adjusted CPU (vCPU)", f"{q.adjusted_cpu_vcpu:.2f}"])
    writer.writerow(["Adjusted Memory (GB)", f"{q.adjusted_memory_gb:.2f}"])
    writer.writerow(["Nodes by CPU", q.nodes_by_cpu])
    writer.writerow(["Nodes by Memory", q.nodes_by_memory])
    writer.writerow(["Required Nodes", q.required_nodes])
    writer.writerow(["Limiting Factor", q.limiting_factor])
    writer.writerow(["Estimated Monthly Cost (USD)",
                    f"{q.estimated_monthly_cost_usd:.2f}"])

    buf.seek(0)
    safe_name = "".join(c if c.isalnum() else "_" for c in q.quote_name)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition":
                f'attachment; filename="quote_{q.id}_{safe_name}.csv"'
        },
    )
