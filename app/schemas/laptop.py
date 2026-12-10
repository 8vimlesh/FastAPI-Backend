from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator

ALLOWED_RAM_TIERS = {8, 16, 32, 64, 128}


class LaptopBase(BaseModel):
    sku: str = Field(..., min_length=3, max_length=64, pattern=r"^[A-Z0-9\-]+$")
    brand: str = Field(..., min_length=2, max_length=80)
    model_name: str = Field(..., min_length=2, max_length=150)
    cpu: str = Field(..., min_length=3, max_length=120)
    ram_gb: int = Field(..., description="Supported RAM tiers: 8, 16, 32, 64, 128 GB")
    storage_gb: int = Field(..., ge=128, le=8192)
    price: Decimal = Field(..., gt=0, max_digits=10, decimal_places=2)
    stock_quantity: int = Field(default=0, ge=0)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("ram_gb")
    @classmethod
    def validate_ram_tier(cls, value: int) -> int:
        if value not in ALLOWED_RAM_TIERS:
            raise ValueError(
                f"Unsupported RAM tier: {value}GB. Must be one of {sorted(ALLOWED_RAM_TIERS)}."
            )
        return value

    @field_validator("price")
    @classmethod
    def validate_enterprise_pricing(cls, value: Decimal) -> Decimal:
        if value < Decimal("199.00"):
            raise ValueError("Enterprise laptop price must be at least $199.00.")
        return value.quantize(Decimal("0.01"))


class LaptopCreate(LaptopBase):
    pass


class LaptopUpdate(BaseModel):
    sku: str | None = Field(default=None, min_length=3, max_length=64, pattern=r"^[A-Z0-9\-]+$")
    brand: str | None = Field(default=None, min_length=2, max_length=80)
    model_name: str | None = Field(default=None, min_length=2, max_length=150)
    cpu: str | None = Field(default=None, min_length=3, max_length=120)
    ram_gb: int | None = None
    storage_gb: int | None = Field(default=None, ge=128, le=8192)
    price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    stock_quantity: int | None = Field(default=None, ge=0)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("ram_gb")
    @classmethod
    def validate_ram_tier(cls, value: int | None) -> int | None:
        if value is not None and value not in ALLOWED_RAM_TIERS:
            raise ValueError(
                f"Unsupported RAM tier: {value}GB. Must be one of {sorted(ALLOWED_RAM_TIERS)}."
            )
        return value

    @field_validator("price")
    @classmethod
    def validate_enterprise_pricing(cls, value: Decimal | None) -> Decimal | None:
        if value is not None:
            if value < Decimal("199.00"):
                raise ValueError("Enterprise laptop price must be at least $199.00.")
            return value.quantize(Decimal("0.01"))
        return value


class LaptopRead(LaptopBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)