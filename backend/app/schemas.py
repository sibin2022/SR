from datetime import datetime
from decimal import Decimal
from typing import Annotated

import phonenumbers
from pydantic import (
    BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator,
)

Amount = Annotated[Decimal, Field(gt=0, le=1_000_000, decimal_places=2)]


class RegisterIn(BaseModel):
    full_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)
    ]
    email: EmailStr
    phone: str = Field(max_length=30)
    password: str = Field(min_length=8)
    reference_code: Annotated[
        str, StringConstraints(strip_whitespace=True, to_upper=True, max_length=20)
    ]
    captcha_token: str = Field(max_length=1000)
    captcha_code: str = Field(max_length=20)

    @field_validator("password")
    @classmethod
    def fits_bcrypt(cls, value: str) -> str:
        if len(value.encode()) > 72:
            raise ValueError("Password must be 72 bytes or shorter")
        return value

    @field_validator("phone")
    @classmethod
    def indian_phone(cls, value: str) -> str:
        """Accept Indian numbers, with or without +91, and store them as +919876543210."""
        try:
            number = phonenumbers.parse(value, "IN")
        except phonenumbers.NumberParseException:
            number = None
        if number is None or number.country_code != 91 or not phonenumbers.is_valid_number(number):
            raise ValueError("Enter a valid Indian phone number")
        return phonenumbers.format_number(number, phonenumbers.PhoneNumberFormat.E164)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=200)


class ContactIn(BaseModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)
    ]
    email: EmailStr
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2000)
    ]


class DepositIn(BaseModel):
    amount: Amount


class InvestIn(BaseModel):
    plan_id: int
    amount: Amount


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserOut(Out):
    id: int
    full_name: str
    email: str


class CaptchaOut(BaseModel):
    token: str
    image: str


class PlanOut(Out):
    id: int
    name: str
    daily_rate: Decimal
    duration_days: int
    min_amount: Decimal
    max_amount: Decimal


class InvestmentOut(Out):
    id: int
    plan: PlanOut
    amount: Decimal
    daily_rate: Decimal
    daily_income: Decimal
    duration_days: int
    days_paid: int
    status: str
    started_at: datetime


class TransactionOut(Out):
    id: int
    investment_id: int | None
    kind: str
    day_number: int | None
    amount: Decimal
    created_at: datetime


class DashboardOut(BaseModel):
    balance: Decimal
    invested: Decimal
    daily_income: Decimal
    total_income: Decimal
    investments: list[InvestmentOut]
    transactions: list[TransactionOut]
