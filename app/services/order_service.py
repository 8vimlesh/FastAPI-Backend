import logging
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import Laptop, Order, OrderItem, OrderStatus, User
from app.schemas.order import OrderCreate

logger = logging.getLogger("api.orders")


def send_order_receipt_email(
    recipient_email: str,
    customer_name: str,
    order_id: int,
    total_amount: Decimal,
    item_count: int,
) -> None:
    """Runs asynchronously after the HTTP response is sent."""
    logger.info(
        "[RECEIPT DISPATCHED] To: %s (%s) | Order #%d | Items: %d | Total: $%s",
        recipient_email,
        customer_name,
        order_id,
        item_count,
        total_amount,
    )


async def place_order_transactional(
    db: AsyncSession,
    customer: User,
    payload: OrderCreate,
) -> Order:
    laptop_ids = [item.laptop_id for item in payload.items]

    result = await db.execute(select(Laptop).where(Laptop.id.in_(laptop_ids)))
    laptops_by_id = {laptop.id: laptop for laptop in result.scalars().all()}

    missing_ids = set(laptop_ids) - set(laptops_by_id.keys())
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Laptop IDs not found: {sorted(missing_ids)}",
        )

    total_amount = Decimal("0.00")
    order_items: list[OrderItem] = []

    for item in payload.items:
        laptop = laptops_by_id[item.laptop_id]

        # Atomic conditional stock decrement prevents overselling under concurrent orders
        stmt = (
            update(Laptop)
            .where(
                Laptop.id == laptop.id,
                Laptop.stock_quantity >= item.quantity,
            )
            .values(stock_quantity=Laptop.stock_quantity - item.quantity)
        )
        update_result = await db.execute(stmt)

        if update_result.rowcount == 0:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Insufficient stock for '{laptop.brand} {laptop.model_name}' (SKU: {laptop.sku}). "
                    f"Requested: {item.quantity}, Available: {laptop.stock_quantity}."
                ),
            )

        line_total = (laptop.price * item.quantity).quantize(Decimal("0.01"))
        total_amount += line_total

        order_items.append(
            OrderItem(
                laptop_id=laptop.id,
                quantity=item.quantity,
                unit_price=laptop.price,
            )
        )

    order = Order(
        user_id=customer.id,
        status=OrderStatus.CONFIRMED.value,
        total_amount=total_amount,
        shipping_address=payload.shipping_address,
        items=order_items,
    )
    db.add(order)
    await db.commit()

    # Eager-load relationships for async JSON serialization
    loaded_result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.laptop))
        .where(Order.id == order.id)
    )
    return loaded_result.scalar_one()