from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AlertRule, AppNotification
from ..schemas import AlertRuleIn, AlertRuleOut, NotificationOut
from ..services.serializer import serialize_alert, serialize_notification

router = APIRouter(tags=["Alerts & Notifications"])


@router.get("/alerts", response_model=list[AlertRuleOut])
def list_alerts(db: Session = Depends(get_db)) -> list[AlertRuleOut]:
    rows = list(db.scalars(select(AlertRule).order_by(AlertRule.created_at.desc())).all())
    return [serialize_alert(r) for r in rows]


@router.post("/alerts", response_model=AlertRuleOut, status_code=status.HTTP_201_CREATED)
def create_alert(payload: AlertRuleIn, db: Session = Depends(get_db)) -> AlertRuleOut:
    rule = AlertRule(
        id=f"alr_{uuid.uuid4().hex[:14]}",
        perfume_query=payload.perfumeQuery.strip(),
        brand=payload.brand.strip() or "Any Brand",
        variant=payload.variant,
        size_ml=payload.sizeMl,
        condition=payload.condition,
        target_value=payload.targetValue,
        currency=payload.currency.upper(),
        notify_email=payload.notifyEmail,
        notify_website=payload.notifyWebsite,
        active=payload.active,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return serialize_alert(rule)


@router.delete("/alerts/{alert_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alert(alert_id: str, db: Session = Depends(get_db)) -> None:
    rule = db.get(AlertRule, alert_id)
    if not rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert rule not found.")
    db.delete(rule)
    db.commit()


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(db: Session = Depends(get_db)) -> list[NotificationOut]:
    rows = list(
        db.scalars(select(AppNotification).order_by(AppNotification.created_at.desc())).all()
    )
    return [serialize_notification(n) for n in rows]


@router.post("/notifications/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_notification_read(notification_id: str, db: Session = Depends(get_db)) -> None:
    note = db.get(AppNotification, notification_id)
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    note.read = True
    db.commit()
