#!/bin/bash
cd ~/tweet-dashboard

# اگه سرور از قبل روشنه
if curl -s -o /dev/null http://localhost:3000; then
  zenity --info --title="داشبورد توییتر" \
    --text="سرور از قبل روشنه! 🟢\n\nhttp://localhost:3000" --width=300
  xdg-open http://localhost:3000
  exit 0
fi

# شروع سرور در پس‌زمینه
(npm run dev > /tmp/tweet-server.log 2>&1) &
SERVER_PID=$!

# منتظر آماده شدن سرور
for i in {1..30}; do
  if curl -s -o /dev/null http://localhost:3000; then
    break
  fi
  sleep 1
done

if ! curl -s -o /dev/null http://localhost:3000; then
  zenity --error --title="خطا" --text="سرور راه نیفتاد!" --width=300
  exit 1
fi

# ساخت لینک در پس‌زمینه
(npx localtunnel --port 3000 > /tmp/tweet-tunnel.log 2>&1) &
TUNNEL_PID=$!

# منتظر لینک
sleep 5
TUNNEL_URL=""
for i in {1..20}; do
  if [ -f /tmp/tweet-tunnel.log ]; then
    TUNNEL_URL=$(grep -oE 'https://[^ ]+' /tmp/tweet-tunnel.log | head -1)
    if [ -n "$TUNNEL_URL" ]; then
      break
    fi
  fi
  sleep 1
done

if [ -n "$TUNNEL_URL" ]; then
  # کپی کردن لینک در کلیپ‌بورد
  echo -n "$TUNNEL_URL" | xclip -selection clipboard
  # نمایش لینک
  zenity --info --title="✅ آماده است!" \
    --text="سرور روشنه 🟢\n\n🌐 لینک برای اشتراک:\n$TUNNEL_URL\n\n📋 لینک توی کلیپ‌بورد کپی شد!\nفقط Ctrl+V بزن توی پیام.\n\n(پنجره ترمینال رو نبند!)" \
    --width=420
  xdg-open http://localhost:3000
else
  zenity --warning --title="سرور راه افتاد" \
    --text="سرور محلی راه افتاد ✅\n\nhttp://localhost:3000\n\nولی لینک تونل ساخته نشد 😕" --width=320
  xdg-open http://localhost:3000
fi
