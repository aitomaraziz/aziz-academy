#!/bin/bash
# ============================================
# Aziz Academy - VPS One-Click Deploy
# ============================================
# الاستخدام:
#   bash setup.sh yourdomain.com your@email.com
# ============================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

if [ $# -lt 2 ]; then
    echo -e "${RED}الاستخدام: bash setup.sh <domain> <email>${NC}"
    echo "  مثال: bash setup.sh azizacademy.com admin@azizacademy.com"
    exit 1
fi

DOMAIN=$1
EMAIL=$2
TURN_SECRET=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 32)

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  نشر أكاديمية عزيز الذكية${NC}"
echo -e "${GREEN}  النطاق: $DOMAIN${NC}"
echo -e "${GREEN}============================================${NC}"

# 1. تثبيت المتطلبات
echo -e "${YELLOW}[1/7] تثبيت المتطلبات...${NC}"
apt-get update -y
apt-get install -y nginx certbot python3-certbot-nginx docker.io docker-compose coturn git ufw

# 2. تشغيل Docker
echo -e "${YELLOW}[2/7] تشغيل Docker...${NC}"
systemctl enable docker
systemctl start docker

# 3. الحصول على SSL
echo -e "${YELLOW}[3/7] الحصول على شهادة SSL...${NC}"
certbot --nginx -d "$DOMAIN" -d "api.$DOMAIN" -d "turn.$DOMAIN" --non-interactive --agree-tos --email "$EMAIL" || true

# 4. إعداد TURN
echo -e "${YELLOW}[4/7] إعداد TURN Server...${NC}"
cat > /etc/turnserver.conf <<TURNEOF
listening-port=3478
tls-listening-port=5349
relay-port-range=49152-65535
server-name=turn.$DOMAIN
realm=turn.$DOMAIN
cert=/etc/letsencrypt/live/turn.$DOMAIN/fullchain.pem
pkey=/etc/letsencrypt/live/turn.$DOMAIN/privkey.pem
use-auth-secret
static-auth-secret=$TURN_SECRET
stale-nonce=600
fingerprint
lt-cred-mech
no-tcp-relay
verbose
no-multicast-peers
allowed-peer-ip=0.0.0.0/0
user-quota=100
total-quota=1000
mobility
TURNEOF

sed -i 's/#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/g' /etc/default/coturn
systemctl enable coturn
systemctl restart coturn

# 5. إعداد Nginx
echo -e "${YELLOW}[5/7] إعداد Nginx...${NC}"
cat > /etc/nginx/sites-available/aziz-academy.conf <<NGINXEOF
server {
    listen 80;
    server_name $DOMAIN api.$DOMAIN turn.$DOMAIN;
    return 301 https://\$server_name\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $DOMAIN;

    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;

    root /var/www/aziz-academy;
    index index.html;

    location / { try_files \$uri \$uri/ /index.html; }

    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }

    location /socket.io/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_read_timeout 86400s;
    }

    location /uploads/ { alias /var/www/uploads/; }

    client_max_body_size 500M;
}
NGINXEOF

ln -sf /etc/nginx/sites-available/aziz-academy.conf /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl restart nginx

# 6. تشغيل تطبيق Docker
echo -e "${YELLOW}[6/7] بناء وتشغيل Docker...${NC}"
mkdir -p /opt/aziz-academy/{data,uploads}
mkdir -p /var/www/aziz-academy
mkdir -p /var/www/uploads

# نسخ ملفات المشروع (نفترض أن الملفات موجودة في المجلد الحالي)
if [ -d "app" ]; then
    cp -r app/backend /opt/aziz-academy/
    cp -r app/frontend/build /opt/aziz-academy/frontend/
fi

# إنشاء Dockerfile
cat > /opt/aziz-academy/Dockerfile <<DOCKER
FROM node:18-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm install --production
COPY backend/ ./
COPY frontend/build/ ./frontend/build/
ENV PORT=5000 NODE_ENV=production
CMD ["node", "src/server.js"]
DOCKER

# تشغيل
cd /opt/aziz-academy
docker build -t aziz-academy .
docker rm -f aziz-academy 2>/dev/null || true
docker run -d \
    --name aziz-academy \
    -p 127.0.0.1:5000:5000 \
    -e PORT=5000 \
    -e NODE_ENV=production \
    -e JWT_SECRET="$JWT_SECRET" \
    -e TURN_SERVER="turns:turn.$DOMAIN:5349" \
    -e TURN_SECRET="$TURN_SECRET" \
    -e STUN_SERVER="stun:stun.l.google.com:19302" \
    -v /opt/aziz-academy/data:/data \
    -v /opt/aziz-academy/uploads:/app/uploads \
    --restart always \
    aziz-academy

# 7. إعداد جدار الحماية
echo -e "${YELLOW}[7/7] إعداد جدار الحماية...${NC}"
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 3478/tcp
ufw allow 3478/udp
ufw allow 5349/tcp
ufw allow 5349/udp
ufw allow 49152:65535/udp
ufw --force enable

# إضافة مهمة cron لتجديد SSL
(crontab -l 2>/dev/null || true; echo "0 3 * * * certbot renew --quiet && systemctl restart coturn && systemctl restart nginx && docker restart aziz-academy") | crontab -

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  تم النشر بنجاح!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "🔗 رابط المنصة: https://$DOMAIN"
echo "🔗 API: https://api.$DOMAIN"
echo "🎯 TURN: turns:turn.$DOMAIN:5349"
echo ""
echo "📝 معلومات تسجيل الدخول:"
echo "   مدير: admin / admin123"
echo "   أستاذ: teacher1 / teacher123"
echo "   طالب: student1 / student123"
echo ""
echo "⚠️  غير كلمة المرور فوراً!"
echo "---"
