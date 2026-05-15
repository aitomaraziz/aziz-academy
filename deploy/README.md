# ============================================
# Aziz Academy - Production Deployment Guide
# ============================================
# دليل نشر أكاديمية عزيز الذكية على الإنترنت
# ============================================

## المتطلبات

1. **خادم VPS** (أقل مواصفات مقترحة):
   - 2 CPU, 4GB RAM, 80GB SSD
   - Ubuntu 22.04 / Debian 12
   - النطاق: من 50$ إلى 100$ سنوياً

2. **نطاق (Domain)**:
   -可以从 Namecheap, GoDaddy, Cloudflare
   - السعر: حوالي 10$-15$ سنوياً

3. **خدمات اختيارية**:
   - Cloudflare CDN (مجاني) - لتسريع الموقع وحمايته
   - تخزين سحابي (AWS S3 أو Google Drive) - للملفات

## النشر السريع (دقيقة واحدة)

```bash
# اتصل بالخادم عبر SSH
ssh root@your-server-ip

# انسخ ملفات المشروع إلى الخادم
# ثم شغّل:
bash deploy/scripts/setup.sh azizacademy.com your@email.com
```

## النشر اليدوي

### 1. إعداد النطاق (DNS)

| النوع | الاسم | القيمة |
|-------|------|--------|
| A | @ | IP الخادم |
| A | api | IP الخادم |
| A | turn | IP الخادم |
| A | www | IP الخادم |

### 2. تثبيت المتطلبات

```bash
ssh root@your-server-ip
apt-get update && apt-get upgrade -y
apt-get install -y nginx certbot docker.io docker-compose coturn
```

### 3. تثبيت TURN Server

```bash
# انسخ ملف الإعدادات
cp deploy/coturn/turnserver.conf /etc/turnserver.conf

# عدّل الإعدادات (النطاق والمفتاح السري)
nano /etc/turnserver.conf

# فعّل الخدمة
systemctl enable coturn
systemctl restart coturn
```

### 4. إعداد Nginx

```bash
cp deploy/nginx/aziz-academy.conf /etc/nginx/sites-available/
ln -s /etc/nginx/sites-available/aziz-academy.conf /etc/nginx/sites-enabled/
nginx -t && systemctl restart nginx
```

### بيئة الإنتاج (Production)

```bash
export JWT_SECRET=$(openssl rand -hex 32)
export TURN_SECRET=$(openssl rand -hex 32)

docker-compose -f deploy/docker/docker-compose.yml up -d
```

### 6. الحصول على SSL

```bash
certbot --nginx -d azizacademy.com -d api.azizacademy.com -d turn.azizacademy.com
```

### 7. جدولة تجديد SSL

```bash
crontab -e
# أضف السطر:
0 3 1 */2 * /root/scripts/renew-ssl.sh
```

## بنية الخادم النهائية

```
الإنترنت
    │
    ▼
  Cloudflare (CDN - اختياري)
    │
    ▼
  Nginx (عكس الوكيل + SSL)
    ├── / → واجهة React (SPA)
    ├── /api/* → Express.js (port 5000)
    ├── /socket.io/* → WebSocket (port 5000)
    └── /uploads/* → ملفات ثابتة
    │
    ▼
  خادم التطبيق (Docker)
    ├── Node.js (Express + Socket.io)
    ├── SQLite (قاعدة البيانات)
    └── TURN/STUN (coturn على port 3478/5349)
```

## اختبار جودة البث

بعد النشر، اختبر جودة البث المباشر:

```bash
# اختبار STUN
curl https://api.azizacademy.com/api/webrtc/config

# الحصول على بيانات TURN
curl -X POST https://api.azizacademy.com/api/webrtc/turn-credentials \
  -H "Authorization: Bearer YOUR_TOKEN"

# التحقق من صحة الخادم
curl https://api.azizacademy.com/api/webrtc/health \
  -H "Authorization: Bearer ADMIN_TOKEN"
```

## الأسعار التقريبية

| الخدمة | السعر التقريبي |
|--------|----------------|
| VPS (2 CPU, 4GB) | ~50-100$ / سنة |
| النطاق (Domain) | ~10-15$ / سنة |
| SSL (Let's Encrypt) | مجاني |
| TURN Server | مدمج مع VPS |
| CDN (Cloudflare) | مجاني |
| **المجموع** | **~60-115$ / سنة** |

## دعم المتصفحات

| المتصفح | STUN | TURN |
|----------|------|------|
| Google Chrome | ✅ | ✅ |
| Firefox | ✅ | ✅ |
| Safari | ✅ | ✅ |
| Edge | ✅ | ✅ |
| Opera | ✅ | ✅ |

ملاحظة: TURN مطلوب فقط عندما لا يستطيع المستخدمون الاتصال مباشرة
(في حالة الجدران النارية أو NAT الصارم)
