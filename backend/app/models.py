from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, ForeignKey, DateTime, Text
)
from sqlalchemy.orm import relationship
from .database import Base


class ComponentType(Base):
    __tablename__ = "component_types"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True)
    description = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow,
                        onupdate=datetime.utcnow, nullable=False)


class InstanceType(Base):
    __tablename__ = "instance_types"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True)
    vcpu = Column(Float, nullable=False)
    memory_gb = Column(Float, nullable=False)
    monthly_cost_usd = Column(Float, nullable=False)
    provider = Column(String(80), nullable=False, default="AWS")
    notes = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow,
                        onupdate=datetime.utcnow, nullable=False)


class Quote(Base):
    __tablename__ = "quotes"

    id = Column(Integer, primary_key=True, index=True)
    quote_name = Column(String(200), nullable=False)
    customer_name = Column(String(200), nullable=False, default="")
    environment = Column(String(80), nullable=False, default="Production")
    instance_type_id = Column(
        Integer, ForeignKey("instance_types.id", ondelete="SET NULL"),
        nullable=True
    )

    # Snapshots of the instance at quote-time so the quote remains stable
    instance_type_snapshot = Column(String(120), nullable=False)
    instance_vcpu_snapshot = Column(Float, nullable=False)
    instance_memory_gb_snapshot = Column(Float, nullable=False)
    instance_monthly_cost_usd_snapshot = Column(Float, nullable=False)

    kubernetes_overhead_percent = Column(Float, nullable=False, default=0.0)
    buffer_percent = Column(Float, nullable=False, default=0.0)
    notes = Column(Text, nullable=True, default="")

    # Calculated totals (backend-authoritative)
    total_cpu_vcpu = Column(Float, nullable=False, default=0.0)
    total_memory_gb = Column(Float, nullable=False, default=0.0)
    total_storage_gb = Column(Float, nullable=False, default=0.0)
    total_pods = Column(Integer, nullable=False, default=0)
    adjusted_cpu_vcpu = Column(Float, nullable=False, default=0.0)
    adjusted_memory_gb = Column(Float, nullable=False, default=0.0)
    nodes_by_cpu = Column(Integer, nullable=False, default=0)
    nodes_by_memory = Column(Integer, nullable=False, default=0)
    required_nodes = Column(Integer, nullable=False, default=0)
    limiting_factor = Column(String(20), nullable=False, default="CPU")
    estimated_monthly_cost_usd = Column(Float, nullable=False, default=0.0)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow,
                        onupdate=datetime.utcnow, nullable=False)

    items = relationship(
        "QuoteItem",
        back_populates="quote",
        cascade="all, delete-orphan",
    )
    instance_type = relationship("InstanceType")


class QuoteItem(Base):
    __tablename__ = "quote_items"

    id = Column(Integer, primary_key=True, index=True)
    quote_id = Column(
        Integer, ForeignKey("quotes.id", ondelete="CASCADE"), nullable=False
    )
    component_type_id = Column(
        Integer, ForeignKey("component_types.id", ondelete="SET NULL"),
        nullable=True
    )
    component_type_snapshot = Column(String(120), nullable=False)
    group_description = Column(String(255), nullable=True, default="")
    environment = Column(String(80), nullable=False, default="Production")

    number_of_microservices = Column(Integer, nullable=False, default=0)
    replicas_per_microservice = Column(Integer, nullable=False, default=0)
    cpu_millicores_per_pod = Column(Float, nullable=False, default=0.0)
    memory_mb_per_pod = Column(Float, nullable=False, default=0.0)
    storage_app_gb_per_pod = Column(Float, nullable=False, default=0.0)
    storage_logs_gb_per_pod = Column(Float, nullable=False, default=0.0)

    calculated_pods = Column(Integer, nullable=False, default=0)
    calculated_cpu_vcpu = Column(Float, nullable=False, default=0.0)
    calculated_memory_gb = Column(Float, nullable=False, default=0.0)
    calculated_storage_gb = Column(Float, nullable=False, default=0.0)

    notes = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow,
                        onupdate=datetime.utcnow, nullable=False)

    quote = relationship("Quote", back_populates="items")
    component_type = relationship("ComponentType")
