from pydantic import BaseModel, Field, FiniteFloat


class Reading(BaseModel):
    leitura: FiniteFloat
    id_contador: str = Field(pattern=r"^[a-fA-F0-9]{24}$")


class Correction(BaseModel):
    leitura: FiniteFloat


class Batch(BaseModel):
    ids: list[str] = Field(min_length=1)
    month: int | None = Field(default=None, ge=1, le=12)
    year: int | None = Field(default=None, ge=1000, le=9998)
    monthly: bool = False
