from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..calculations import calculate_totals

router = APIRouter(prefix="/api", tags=["calculator"])


@router.post("/calculate", response_model=schemas.CalculationResult)
def calculate(payload: schemas.QuoteCalculateRequest,
              db: Session = Depends(get_db)):
    vcpu = payload.instance_vcpu
    mem = payload.instance_memory_gb
    cost = payload.instance_monthly_cost_usd

    if payload.instance_type_id:
        instance = db.get(models.InstanceType, payload.instance_type_id)
        if instance:
            vcpu = instance.vcpu
            mem = instance.memory_gb
            cost = instance.monthly_cost_usd

    if vcpu is None or mem is None:
        raise HTTPException(
            400,
            "Instance specs are required: provide instance_type_id or "
            "instance_vcpu/instance_memory_gb.")

    raw_items = [it.model_dump() for it in payload.items]

    return calculate_totals(
        items=raw_items,
        instance_vcpu=vcpu or 0,
        instance_memory_gb=mem or 0,
        instance_monthly_cost_usd=cost or 0,
        kubernetes_overhead_percent=payload.kubernetes_overhead_percent,
        buffer_percent=payload.buffer_percent,
    )
