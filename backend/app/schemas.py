from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict


# ---------- Component Types ----------

class ComponentTypeBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = ""


class ComponentTypeCreate(ComponentTypeBase):
    pass


class ComponentTypeUpdate(ComponentTypeBase):
    pass


class ComponentTypeOut(ComponentTypeBase):
    id: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ---------- Instance Types ----------

class InstanceTypeBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    vcpu: float = Field(..., ge=0)
    memory_gb: float = Field(..., ge=0)
    monthly_cost_usd: float = Field(..., ge=0)
    provider: str = Field(default="AWS", max_length=80)
    notes: Optional[str] = ""


class InstanceTypeCreate(InstanceTypeBase):
    pass


class InstanceTypeUpdate(InstanceTypeBase):
    pass


class InstanceTypeOut(InstanceTypeBase):
    id: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ---------- Quote Items ----------

class QuoteItemInput(BaseModel):
    component_type_id: Optional[int] = None
    component_type_snapshot: Optional[str] = None
    group_description: Optional[str] = ""
    environment: str = "Production"
    number_of_microservices: int = Field(..., ge=0)
    replicas_per_microservice: int = Field(..., ge=0)
    cpu_millicores_per_pod: float = Field(..., ge=0)
    memory_mb_per_pod: float = Field(..., ge=0)
    storage_app_gb_per_pod: float = Field(..., ge=0)
    storage_logs_gb_per_pod: float = Field(..., ge=0)
    notes: Optional[str] = ""


class QuoteItemOut(BaseModel):
    id: int
    quote_id: int
    component_type_id: Optional[int]
    component_type_snapshot: str
    group_description: Optional[str]
    environment: str
    number_of_microservices: int
    replicas_per_microservice: int
    cpu_millicores_per_pod: float
    memory_mb_per_pod: float
    storage_app_gb_per_pod: float
    storage_logs_gb_per_pod: float
    calculated_pods: int
    calculated_cpu_vcpu: float
    calculated_memory_gb: float
    calculated_storage_gb: float
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ---------- Quotes ----------

class QuoteBase(BaseModel):
    quote_name: str = Field(..., min_length=1, max_length=200)
    customer_name: str = Field(default="", max_length=200)
    environment: str = "Production"
    instance_type_id: int
    kubernetes_overhead_percent: float = Field(default=0.0, ge=0)
    buffer_percent: float = Field(default=0.0, ge=0)
    notes: Optional[str] = ""


class QuoteCreate(QuoteBase):
    items: List[QuoteItemInput] = Field(default_factory=list)


class QuoteCalculateRequest(BaseModel):
    instance_type_id: Optional[int] = None
    instance_vcpu: Optional[float] = None
    instance_memory_gb: Optional[float] = None
    instance_monthly_cost_usd: Optional[float] = None
    kubernetes_overhead_percent: float = Field(default=0.0, ge=0)
    buffer_percent: float = Field(default=0.0, ge=0)
    items: List[QuoteItemInput] = Field(default_factory=list)


class CalculationResult(BaseModel):
    total_cpu_vcpu: float
    total_memory_gb: float
    total_storage_gb: float
    total_pods: int
    adjusted_cpu_vcpu: float
    adjusted_memory_gb: float
    nodes_by_cpu: int
    nodes_by_memory: int
    required_nodes: int
    limiting_factor: str
    estimated_monthly_cost_usd: float
    items: List[dict]


class QuoteOut(BaseModel):
    id: int
    quote_name: str
    customer_name: str
    environment: str
    instance_type_id: Optional[int]
    instance_type_snapshot: str
    instance_vcpu_snapshot: float
    instance_memory_gb_snapshot: float
    instance_monthly_cost_usd_snapshot: float
    kubernetes_overhead_percent: float
    buffer_percent: float
    notes: Optional[str]
    total_cpu_vcpu: float
    total_memory_gb: float
    total_storage_gb: float
    total_pods: int
    adjusted_cpu_vcpu: float
    adjusted_memory_gb: float
    nodes_by_cpu: int
    nodes_by_memory: int
    required_nodes: int
    limiting_factor: str
    estimated_monthly_cost_usd: float
    created_at: datetime
    updated_at: datetime
    items: List[QuoteItemOut] = []
    model_config = ConfigDict(from_attributes=True)


class QuoteListItem(BaseModel):
    id: int
    quote_name: str
    customer_name: str
    environment: str
    instance_type_snapshot: str
    required_nodes: int
    estimated_monthly_cost_usd: float
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
