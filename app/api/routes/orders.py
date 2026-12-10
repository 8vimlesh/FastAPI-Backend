from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, require_role
from app.db.models import Order, OrderItem, User, UserRole
from app.db.session import get_db
from app.schemas.order import OrderCreate, OrderRead
from app.services.order_service import (
    place_order_transactional,
    send_order_receipt_email,
)

router = APIRouter(prefix="/orders", tags=["Customer & Admin Orders"])


@router.post("", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
async def create_order(
    payload: OrderCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.CUSTOMER, UserRole.ADMIN)),
) -> Order:
    order = await place_order_transactional(db=db, customer=current_user, payload=payload)

    background_tasks.add_task(
        send_order_receipt_email,
        recipient_email=current_user.email,
        customer_name=current_user.full_name,
        order_id=order.id,
        total_amount=order.total_amount,
        item_count=sum(item.quantity for item in order.items),
    )
    return order


@router.get("/my", response_model=list[OrderRead])
async def list_my_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Order]:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.laptop))
        .where(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
    )
    return list(result.scalars().all())


@router.get("", response_model=list[OrderRead])
async def list_all_orders_admin(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_role(UserRole.ADMIN)),
) -> list[Order]:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.laptop))
        .order_by(Order.created_at.desc())
    )
    return list(result.scalars().all())


@router.get("/{order_id}", response_model=OrderRead)
async def get_order_by_id(
    order_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Order:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.laptop))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if current_user.role != UserRole.ADMIN.value and order.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view this order.",
        )
    return order
