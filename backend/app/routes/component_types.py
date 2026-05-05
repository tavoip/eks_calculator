from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/component-types", tags=["component-types"])


@router.get("", response_model=list[schemas.ComponentTypeOut])
def list_component_types(db: Session = Depends(get_db)):
    return db.query(models.ComponentType).order_by(
        models.ComponentType.name).all()


@router.post("", response_model=schemas.ComponentTypeOut,
             status_code=status.HTTP_201_CREATED)
def create_component_type(payload: schemas.ComponentTypeCreate,
                          db: Session = Depends(get_db)):
    obj = models.ComponentType(
        name=payload.name.strip(),
        description=payload.description or "",
    )
    db.add(obj)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A component type with that name already exists.")
    db.refresh(obj)
    return obj


@router.put("/{ct_id}", response_model=schemas.ComponentTypeOut)
def update_component_type(ct_id: int, payload: schemas.ComponentTypeUpdate,
                          db: Session = Depends(get_db)):
    obj = db.get(models.ComponentType, ct_id)
    if not obj:
        raise HTTPException(404, "Component type not found")
    obj.name = payload.name.strip()
    obj.description = payload.description or ""
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A component type with that name already exists.")
    db.refresh(obj)
    return obj


@router.delete("/{ct_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_component_type(ct_id: int, db: Session = Depends(get_db)):
    obj = db.get(models.ComponentType, ct_id)
    if not obj:
        raise HTTPException(404, "Component type not found")
    in_use = db.query(models.QuoteItem).filter_by(
        component_type_id=ct_id).first()
    if in_use:
        raise HTTPException(
            409, "Cannot delete: component type is in use by a saved quote.")
    db.delete(obj)
    db.commit()
    return None
