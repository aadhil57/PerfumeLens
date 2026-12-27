from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import AuthLoginIn, AuthRegisterIn, AuthResponseOut, UserProfileOut
from ..security import create_access_token, decode_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _to_profile(user: User) -> UserProfileOut:
    return UserProfileOut(
        id=user.id,
        fullName=user.full_name,
        email=user.email,
        createdAt=user.created_at.isoformat(),
    )


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token.",
        )
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
        )
    user = db.get(User, str(payload["sub"]))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found.",
        )
    return user


@router.post("/register", response_model=AuthResponseOut, status_code=status.HTTP_201_CREATED)
def register_user(payload: AuthRegisterIn, db: Session = Depends(get_db)) -> AuthResponseOut:
    email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        id=f"usr_{uuid.uuid4().hex[:16]}",
        full_name=payload.fullName.strip(),
        email=email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthResponseOut(accessToken=token, user=_to_profile(user))


@router.post("/login", response_model=AuthResponseOut)
def login_user(payload: AuthLoginIn, db: Session = Depends(get_db)) -> AuthResponseOut:
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id, user.email)
    return AuthResponseOut(accessToken=token, user=_to_profile(user))


@router.get("/me", response_model=UserProfileOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserProfileOut:
    return _to_profile(current_user)
