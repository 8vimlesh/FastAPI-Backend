from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_role
from app.db.models import Laptop, User, UserRole
from app.db.session import get_db
from app.schemas.laptop import LaptopCreate, LaptopRead, LaptopUpdate

router = APIRouter(prefix="/laptops", tags=["Laptops Inventory"])


@router.get("", response_model=list[LaptopRead])
async def list_laptops(
    brand: str | None = Query(default=None, description="Filter by brand (case-insensitive)"),
    min_ram_gb: int | None = Query(default=None, ge=8),
    max_price: Decimal | None = Query(default=None, gt=0),
    in_stock_only: bool = Query(default=False),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> list[Laptop]:
    query = select(Laptop)

    if brand:
        query = query.where(Laptop.brand.ilike(f"%{brand}%"))
    if min_ram_gb is not None:
        query = query.where(Laptop.ram_gb >= min_ram_gb)
    if max_price is not None:
        query = query.where(Laptop.price <= max_price)
    if in_stock_only:
        query = query.where(Laptop.stock_quantity > 0)

    query = query.order_by(Laptop.id.asc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


@router.get("/{laptop_id}", response_model=LaptopRead)
async def get_laptop(
    laptop_id: int,
    db: AsyncSession = Depends(get_db),
) -> Laptop:
    result = await db.execute(select(Laptop).where(Laptop.id == laptop_id))
    laptop = result.scalar_one_or_none()
    if not laptop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laptop not found.")
    return laptop


@router.post("", response_model=LaptopRead, status_code=status.HTTP_201_CREATED)
async def create_laptop(
    payload: LaptopCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_role(UserRole.ADMIN)),
) -> Laptop:
    existing = await db.execute(select(Laptop).where(Laptop.sku == payload.sku))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Laptop with SKU '{payload.sku}' already exists.",
        )

    laptop = Laptop(**payload.model_dump())
    db.add(laptop)
    await db.commit()
    await db.refresh(laptop)
    return laptop


@router.patch("/{laptop_id}", response_model=LaptopRead)
async def update_laptop(
    laptop_id: int,
    payload: LaptopUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_role(UserRole.ADMIN)),
) -> Laptop:
    result = await db.execute(select(Laptop).where(Laptop.id == laptop_id))
    laptop = result.scalar_one_or_none()
    if not laptop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laptop not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if "sku" in update_data and update_data["sku"] != laptop.sku:
        dup = await db.execute(select(Laptop).where(Laptop.sku == update_data["sku"]))
        if dup.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Laptop with SKU '{update_data['sku']}' already exists.",
            )

    for field, value in update_data.items():
        setattr(laptop, field, value)

    await db.commit()
    await db.refresh(laptop)
    return laptop


@router.delete("/{laptop_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_laptop(
    laptop_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_role(UserRole.ADMIN)),
) -> None:
    result = await db.execute(select(Laptop).where(Laptop.id == laptop_id))
    laptop = result.scalar_one_or_none()
    if not laptop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Laptop not found.")

    await db.delete(laptop)
    await db.commit()