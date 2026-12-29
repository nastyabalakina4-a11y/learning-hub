"""Бот Viver-lab: отвечает в Telegram и принимает формы из мини-приложения.

Запуск: python bot.py   (настройки — в файле .env рядом)
"""
import asyncio
import csv
import json
import logging
import os
import time
from collections import defaultdict, deque
from datetime import datetime
from pathlib import Path

from aiohttp import web
from aiogram import Bot, Dispatcher, F
from aiogram.filters import Command, CommandStart
from aiogram.types import (CallbackQuery, FSInputFile, InlineKeyboardButton,
                           InlineKeyboardMarkup, Message, WebAppInfo)
from aiogram.utils.web_app import safe_parse_webapp_init_data
from dotenv import load_dotenv

import texts

BASE = Path(__file__).resolve().parent
load_dotenv(BASE / ".env")

BOT_TOKEN = os.environ["BOT_TOKEN"]
# Можно несколько через запятую: 111,222
ADMIN_CHAT_IDS = [x.strip() for x in os.getenv("ADMIN_CHAT_ID", "").split(",") if x.strip()]
WEBAPP_URL = os.environ["WEBAPP_URL"]
ALLOWED_ORIGIN = os.getenv("ALLOWED_ORIGIN", "*")
PORT = int(os.getenv("PORT", "8080"))
DATA_FILE = BASE / "data" / "submissions.csv"

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("viver")

bot = Bot(BOT_TOKEN)
dp = Dispatcher()


# ---------- Telegram ----------

def main_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=texts.BTN_OPEN, web_app=WebAppInfo(url=WEBAPP_URL))],
        [InlineKeyboardButton(text=texts.BTN_SITE, web_app=WebAppInfo(url=texts.SITE_URL))],
        [InlineKeyboardButton(text=texts.BTN_CONTACT, url=texts.CONTACT_URL)],
    ])


@dp.message(CommandStart())
async def start(m: Message):
    await m.answer(texts.WELCOME, reply_markup=main_kb())


@dp.message(Command("id"))
async def my_id(m: Message):
    # Нужен один раз: узнать свой chat id для ADMIN_CHAT_ID
    await m.answer(f"Ваш chat id: {m.chat.id}")


async def show_guides(chat_id: int):
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=g["title"], callback_data=f"guide:{g['id']}")]
        for g in texts.GUIDES
    ])
    await bot.send_message(chat_id, texts.GUIDES_INTRO, reply_markup=kb)


@dp.message(Command("guides"))
async def guides_cmd(m: Message):
    await show_guides(m.chat.id)


@dp.callback_query(F.data == "guides")
async def guides_cb(c: CallbackQuery):
    await c.answer()
    await show_guides(c.from_user.id)


@dp.callback_query(F.data.startswith("guide:"))
async def guide_cb(c: CallbackQuery):
    await c.answer()
    await send_guide(c.from_user.id, c.data.split(":", 1)[1])


@dp.message()
async def fallback(m: Message):
    await m.answer(texts.WELCOME, reply_markup=main_kb())


async def send_guide(user_id: int, guide_id: str) -> bool:
    g = next((g for g in texts.GUIDES if g["id"] == guide_id), None)
    if not g:
        return False
    path = BASE / "guides" / g["file"]
    if path.exists():
        await bot.send_document(user_id, FSInputFile(path), caption=texts.GUIDE_SENT)
    else:
        await bot.send_message(user_id, texts.GUIDE_MISSING)
    await notify_admin(f"📘 Гайд «{g['title']}» взял пользователь {user_id}")
    return True


async def notify_admin(text: str):
    if not ADMIN_CHAT_IDS:
        log.warning("ADMIN_CHAT_ID не задан, уведомление не отправлено: %s", text)
    for cid in ADMIN_CHAT_IDS:
        try:
            await bot.send_message(int(cid), text)
        except Exception as e:  # не роняем приём формы из-за уведомления
            log.error("Не удалось уведомить %s: %s", cid, e)


# ---------- API для мини-приложения ----------

recent = defaultdict(deque)  # user_id -> времена запросов


def too_many(user_id: int, limit=8, window=60) -> bool:
    q, now = recent[user_id], time.time()
    while q and now - q[0] > window:
        q.popleft()
    q.append(now)
    return len(q) > limit


def clean(v, n=500) -> str:
    return str(v or "").strip()[:n]


def save_row(row: dict):
    DATA_FILE.parent.mkdir(exist_ok=True)
    new = not DATA_FILE.exists()
    with DATA_FILE.open("a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["time", "type", "user_id", "username", "data"])
        w.writerow([row["time"], row["type"], row["user_id"], row["username"],
                    json.dumps(row["data"], ensure_ascii=False)])


def check_user(body: dict):
    try:
        data = safe_parse_webapp_init_data(BOT_TOKEN, body.get("initData", ""))
    except ValueError:
        raise web.HTTPUnauthorized(text="Откройте приложение из Telegram")
    if not data.user:
        raise web.HTTPUnauthorized(text="Нет пользователя")
    if too_many(data.user.id):
        raise web.HTTPTooManyRequests(text="Слишком часто")
    return data.user


async def api_submit(req: web.Request):
    body = await req.json()
    user = check_user(body)
    kind = body.get("type")
    if kind not in texts.THANKS:
        raise web.HTTPBadRequest(text="Неизвестная форма")
    fields = body.get("fields") or {}
    if kind == "survey":
        data = {clean(k, 200): clean(v, 200) for k, v in list(fields.items())[:15]}
    else:
        data = {k: clean(fields.get(k)) for k in texts.FIELD_NAMES if fields.get(k)}
        if not fields.get("consent"):
            raise web.HTTPBadRequest(text="Нужно согласие")

    username = f"@{user.username}" if user.username else "—"
    save_row({"time": datetime.now().isoformat(timespec="seconds"), "type": kind,
              "user_id": user.id, "username": username, "data": data})

    lines = [texts.ADMIN_TITLES[kind]]
    for k, v in data.items():
        lines.append(f"{texts.FIELD_NAMES.get(k, k)}: {v}")
    name = " ".join(x for x in [user.first_name, user.last_name] if x)
    lines.append(f"Telegram: {username} ({name}, id {user.id})")
    await notify_admin("\n".join(lines))

    try:
        await bot.send_message(user.id, texts.THANKS[kind], reply_markup=main_kb())
    except Exception as e:
        log.info("Не смогли написать пользователю %s: %s", user.id, e)
    return web.json_response({"ok": True})


async def api_guide(req: web.Request):
    body = await req.json()
    user = check_user(body)
    try:
        ok = await send_guide(user.id, str(body.get("id")))
    except Exception as e:
        log.info("Гайд не отправлен %s: %s", user.id, e)
        raise web.HTTPBadRequest(text="Сначала нажмите /start в боте")
    if not ok:
        raise web.HTTPNotFound(text="Нет такого гайда")
    return web.json_response({"ok": True})


async def health(_):
    return web.json_response({"ok": True})


@web.middleware
async def cors(req, handler):
    if req.method == "OPTIONS":
        resp = web.Response()
    else:
        try:
            resp = await handler(req)
        except web.HTTPException as e:
            resp = e
    resp.headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN
    resp.headers["Access-Control-Allow-Methods"] = "POST, GET, OPTIONS"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return resp


async def main():
    app = web.Application(middlewares=[cors], client_max_size=64 * 1024)
    app.router.add_post("/api/submit", api_submit)
    app.router.add_post("/api/guide", api_guide)
    app.router.add_get("/api/health", health)
    app.router.add_route("OPTIONS", "/{tail:.*}", lambda r: web.Response())
    runner = web.AppRunner(app)
    await runner.setup()
    await web.TCPSite(runner, "127.0.0.1", PORT).start()
    log.info("API слушает 127.0.0.1:%s", PORT)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
