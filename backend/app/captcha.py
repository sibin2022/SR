"""Number captcha for the registration form. Each picture can be tried once."""
import base64
import hashlib
import hmac
import io
import random
import secrets
import time

import jwt
from PIL import Image, ImageDraw, ImageFont

from .config import settings

LIFETIME = 600  # seconds
FONT = ImageFont.load_default(38)
used: dict[str, float] = {}  # captcha id -> expiry. Kept in memory, for one server process.


def _digest(captcha_id: str, code: str) -> str:
    message = f"captcha:{captcha_id}:{code}".encode()
    return hmac.new(settings.secret_key.encode(), message, hashlib.sha256).hexdigest()


def new_captcha() -> tuple[str, str]:
    """Returns a signed token and its code. The token does not reveal the code."""
    code = "".join(secrets.choice("0123456789") for _ in range(6))
    captcha_id = secrets.token_hex(16)
    claims = {"cid": captcha_id, "answer": _digest(captcha_id, code), "exp": time.time() + LIFETIME}
    return jwt.encode(claims, settings.secret_key, algorithm="HS256"), code


def check_captcha(token: str, code: str) -> bool:
    try:
        claims = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
        captcha_id, answer, expires = claims["cid"], claims["answer"], claims["exp"]
    except (jwt.InvalidTokenError, KeyError):
        return False
    now = time.time()
    for old in [key for key, expiry in list(used.items()) if expiry < now]:
        used.pop(old, None)
    # setdefault is atomic, so two requests cannot both use the same captcha.
    marker = float(expires) + random.random()
    if used.setdefault(captcha_id, marker) is not marker:
        return False
    return hmac.compare_digest(answer, _digest(captcha_id, code.strip()))


def draw(code: str) -> str:
    """The code as a PNG data URL, with tilted digits and lines through it."""
    image = Image.new("RGB", (240, 56), "#07090a")
    pen = ImageDraw.Draw(image)

    def line(colour: str) -> None:
        pen.line(
            [(x, random.randint(0, 56)) for x in range(0, 281, 40)], fill=colour, width=2)

    for _ in range(7):
        line("#6b4e1f")
    for i, digit in enumerate(code):
        tile = Image.new("L", (44, 52), 0)
        ImageDraw.Draw(tile).text((22, 26), digit, font=FONT, fill=255, anchor="mm")
        tile = tile.rotate(random.uniform(-22, 22), Image.Resampling.BICUBIC)
        image.paste("#f7f5ee", (i * 38 + 3, random.randint(-1, 5)), tile)
    for _ in range(2):
        line("#b9832a")
    out = io.BytesIO()
    image.save(out, "PNG")
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()
