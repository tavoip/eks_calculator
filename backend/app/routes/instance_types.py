from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/instance-types", tags=["instance-types"])


@router.get("", response_model=list[schemas.InstanceTypeOut])
def list_instance_types(db: Session = Depends(get_db)):
    return db.query(models.InstanceType).order_by(
        models.InstanceType.name).all()


@router.post("", response_model=schemas.InstanceTypeOut,
             status_code=status.HTTP_201_CREATED)
def create_instance_type(payload: schemas.InstanceTypeCreate,
                         db: Session = Depends(get_db)):
    obj = models.InstanceType(
        name=payload.name.strip(),
        vcpu=payload.vcpu,
        memory_gb=payload.memory_gb,
        monthly_cost_usd=payload.monthly_cost_usd,
        provider=payload.provider or "AWS",
        notes=payload.notes or "",
    )
    db.add(obj)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409, "An instance type with that name already exists.")
    db.refresh(obj)
    return obj


@router.put("/{it_id}", response_model=schemas.InstanceTypeOut)
def update_instance_type(it_id: int, payload: schemas.InstanceTypeUpdate,
                         db: Session = Depends(get_db)):
    obj = db.get(models.InstanceType, it_id)
    if not obj:
        raise HTTPException(404, "Instance type not found")
    obj.name = payload.name.strip()
    obj.vcpu = payload.vcpu
    obj.memory_gb = payload.memory_gb
    obj.monthly_cost_usd = payload.monthly_cost_usd
    obj.provider = payload.provider or "AWS"
    obj.notes = payload.notes or ""
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409, "An instance type with that name already exists.")
    db.refresh(obj)
    return obj


@router.delete("/{it_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_instance_type(it_id: int, db: Session = Depends(get_db)):
    obj = db.get(models.InstanceType, it_id)
    if not obj:
        raise HTTPException(404, "Instance type not found")
    in_use = db.query(models.Quote).filter_by(instance_type_id=it_id).first()
    if in_use:
        raise HTTPException(
            409, "Cannot delete: instance type is in use by a saved quote.")
    db.delete(obj)
    db.commit()
    return None
