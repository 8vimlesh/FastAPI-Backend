from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.db.models import OrderStatus
from app.schemas.laptop import LaptopRead


class OrderItemCreate(BaseModel):
    laptop_id: int = Field(..., gt=0)
    quantity: int = Field(..., ge=1, le=50)


class OrderCreate(BaseModel):
    shipping_address: str = Field(..., min_length=10, max_length=500)
    items: list[OrderItemCreate] = Field(..., min_length=1)

    @field_validator("items")
    @classmethod
    def validate_unique_laptops(cls, items: list[OrderItemCreate]) -> list[OrderItemCreate]:
        laptop_ids = [item.laptop_id for item in items]
        if len(laptop_ids) != len(set(laptop_ids)):
            raise ValueError("Duplicate laptop_id entries are not allowed; combine quantities instead.")
        return items


class OrderItemRead(BaseModel):
    id: int
    laptop_id: int
    quantity: int
    unit_price: Decimal
    laptop: LaptopRead

    model_config = ConfigDict(from_attributes=True)


class OrderRead(BaseModel):
    id: int
    user_id: int
    status: OrderStatus
    total_amount: Decimal
    shipping_address: str
    created_at: datetime
    items: list[OrderItemRead]

    model_config = ConfigDict(from_attributes=True)