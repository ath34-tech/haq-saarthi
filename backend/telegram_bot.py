"""
Haq Saathi — Telegram bot (Phase 5 of BUILD-PLAN.md).

Deliberately thin: it does NOT duplicate any prompt or matching logic. Every
message is forwarded to this same backend's POST /chat endpoint (app/main.py
-> app/llm_chat.py), which already does fact-extraction + tool-calling +
reply generation against the real rules engine. That's the whole point of
/chat existing as a separate endpoint from the frontend's direct-to-Gemini
calls — one brain, reusable by PWA and Telegram alike.

A worker is identified by phone number (same key worker_store.py uses), so
someone who already has a Day 2 memory profile from the PWA gets the exact
same memory continuing here, and vice versa.

Setup:
  1. Talk to @BotFather on Telegram, create a bot, copy the token.
  2. pip install -r requirements.txt  (adds python-telegram-bot)
  3. export TELEGRAM_BOT_TOKEN=...    (or put it in backend/.env)
  4. Make sure the FastAPI backend is running: uvicorn app.main:app --port 8000
  5. python telegram_bot.py
"""
import logging
import os

import httpx
from dotenv import load_dotenv
from telegram import KeyboardButton, ReplyKeyboardMarkup, ReplyKeyboardRemove, Update
from telegram.ext import (
    Application,
    CommandHandler,
    ContactHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("haq-saathi-telegram")

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")

# chat_id -> phone. In-memory is fine for a hackathon demo (one process, one
# run); swap for a small sqlite table (same pattern as worker_store.py) if
# this needs to survive restarts in production.
chat_phone: dict[int, str] = {}


def normalise_phone(raw: str) -> str:
    digits = "".join(ch for ch in raw if ch.isdigit())
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    return digits[-10:] if len(digits) >= 10 else digits


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = update.effective_chat.id
    if chat_id in chat_phone:
        await update.message.reply_text("नमस्ते! फिर से स्वागत है। अपना सवाल हिंदी में लिखें।")
        return
    button = KeyboardButton("अपना मोबाइल नंबर भेजें 📱", request_contact=True)
    await update.message.reply_text(
        "नमस्ते! हक़ साथी में आपका स्वागत है — उत्तर प्रदेश के निर्माण श्रमिकों के लिए "
        "योजना सहायक। शुरू करने के लिए नीचे बटन दबाकर अपना मोबाइल नंबर भेजें।",
        reply_markup=ReplyKeyboardMarkup([[button]], one_time_keyboard=True, resize_keyboard=True),
    )


async def contact(update: Update, context: ContextTypes.DEFAULT_TYPE):
    phone = normalise_phone(update.message.contact.phone_number)
    chat_phone[update.effective_chat.id] = phone
    log.info("Linked chat %s to phone %s", update.effective_chat.id, phone)
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            await client.post(
                f"{BACKEND_URL}/worker/{phone}/telegram-link",
                json={"chat_id": update.effective_chat.id},
            )
    except Exception:
        # Not fatal — worker can still chat normally, they just won't get
        # Feature 3's "new scheme matched you" pings until this links.
        log.exception("telegram-link failed for phone %s", phone)
    await update.message.reply_text(
        "धन्यवाद! अब आप किसी भी योजना के बारे में हिंदी में पूछ सकते हैं — "
        "जैसे 'मेरी बेटी की शादी के लिए कौन-सी योजना है?' जब भी आपके लिए कोई "
        "नई योजना बनेगी, हम आपको यहीं बता देंगे।",
        reply_markup=ReplyKeyboardRemove(),
    )


async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = update.effective_chat.id
    phone = chat_phone.get(chat_id)
    if not phone:
        await start(update, context)
        return
    text = (update.message.text or "").strip()
    if not text:
        return
    await context.bot.send_chat_action(chat_id=chat_id, action="typing")
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            res = await client.post(f"{BACKEND_URL}/chat", json={"phone": phone, "message": text})
            res.raise_for_status()
            data = res.json()
        await update.message.reply_text(data["reply"])
    except Exception:
        log.exception("chat forward failed")
        await update.message.reply_text(
            "सर्वर से जवाब नहीं मिल पाया। बैकएंड सर्वर (uvicorn) चालू है या नहीं जाँच लें, फिर कोशिश करें।"
        )


def main():
    if not TELEGRAM_BOT_TOKEN:
        raise SystemExit(
            "TELEGRAM_BOT_TOKEN set nahi hai. @BotFather se token banaye, phir:\n"
            "  export TELEGRAM_BOT_TOKEN=xxxx  (ya backend/.env me daalein)"
        )
    app = Application.builder().token(TELEGRAM_BOT_TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    app.add_handler(ContactHandler(contact))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message))
    log.info("Haq Saathi Telegram bot starting (long polling). Backend: %s", BACKEND_URL)
    app.run_polling()


if __name__ == "__main__":
    main()
