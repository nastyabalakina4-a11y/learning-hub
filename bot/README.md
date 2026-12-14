# Бот Viver-lab — установка на сервер

Бот отвечает на /start, отдаёт гайды и принимает заявки, предзаписи и опрос из мини-приложения.
Всё, что приходит, бот пересылает Яне в Telegram и сохраняет копией в `bot/data/submissions.csv`.

## 0. До начала

1. **Новый токен.** Старый засветился в переписке: @BotFather → /mybots → Viver-lab → API Token → Revoke.
2. **Поддомен.** В DNS домена viver-lab.com добавьте A-запись `bot` → `157.22.200.6`.

## 1. Код и окружение

```bash
cd ~
git clone https://github.com/nastyabalakina4-a11y/learning-hub.git   # или git pull, если уже есть
cd learning-hub/bot
python3 -m venv venv
venv/bin/pip install -r requirements.txt
cp .env.example .env
nano .env        # вставить BOT_TOKEN, остальное можно оставить
```

## 2. Пробный запуск

```bash
venv/bin/python bot.py
```

Напишите боту `/id` — он пришлёт chat id. Впишите его в `.env` как `ADMIN_CHAT_ID`, затем остановите бота (Ctrl+C).

## 3. Автозапуск

```bash
sudo cp viver-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now viver-bot
sudo systemctl status viver-bot      # должно быть active (running)
```

Если пользователь или папка другие, поправьте пути в `viver-bot.service`.

## 4. HTTPS для форм

Сначала проверьте, занят ли 80/443 порт:

```bash
sudo ss -ltnp | grep -E ':80 |:443 '
```

**Порты свободны → Caddy** (сертификат получит сам):

```bash
sudo apt install -y caddy
sudo cp Caddyfile /etc/caddy/Caddyfile     # если там уже есть сайты — дописать блок, а не заменять
sudo systemctl reload caddy
```

**Уже работает nginx:**

```bash
sudo cp nginx-bot.conf /etc/nginx/sites-available/viver-bot
sudo ln -s /etc/nginx/sites-available/viver-bot /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d bot.viver-lab.com
```

Проверка: https://bot.viver-lab.com/api/health должна ответить `{"ok": true}`.

## 5. Гайды

Положите PDF в `bot/guides/` (на сервере, не обязательно в git) и пропишите названия и имена файлов в `texts.py` → `GUIDES`.
Те же id и названия — в `index.html` в блоке «Гайды».

## Тексты

Все тексты бота — в `texts.py`. После правок: `sudo systemctl restart viver-bot`.

## Обновление

```bash
cd ~/learning-hub && git pull && sudo systemctl restart viver-bot
```

## Если что-то не так

```bash
journalctl -u viver-bot -n 50 --no-pager
```
