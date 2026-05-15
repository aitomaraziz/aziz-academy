#!/bin/bash
# ============================================
# VPS Deployment Script - Aziz Academy
# ============================================
# deploy.sh - ينشر المنصة على خادم VPS
# ============================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  نشر أكاديمية عزيز الذكية على VPS${NC}"
echo -e "${GREEN}============================================${NC}"

# التحقق من الصلاحيات
if [[ $EUID -ne 0 ]]; then
   echo -e "${RED}يرجى التشغيل بصلاحيات الجذر (sudo)$NC"
   exit 1
fi

# إدخال المعلومات
read -p "اسم النطاق (مثال: azizacademy.com): " DOMAIN
read -p "البريد الإلكتروني لـ Let's Encrypt: " EMAIL
read -p "مفتاح TURN السري: " TURN_SECRET

if [[ -z "$DOMAIN" || -z "$EMAIL" || -z "$TURN_SECRET" ]]; then
    echo -e "${RED}جميع الحقول مطلوبة${NC}"
    exit 1
fi

echo -e "${YELLOW}[1/8] تحديث النظام...${NC}"
apt-get update -y && apt-get upgrade -y

echo -e "${YELLOW}[2/8] تثبيت المتطلبات الأساسية...${NC}"
apt-get install -y nginx certbot python3-certbot-nginx docker.io docker-compose coturn git ufw

echo -e "${YELLOW}[3/8] تفعيل Docker...${NC}"
systemctl enable docker
systemctl start docker

echo -e "${YELLOW}[4/8] إعداد SSL...${NC}"
certbot --nginx -d "$DOMAIN" -d "api.$DOMAIN" -d "turn.$DOMAIN" --non-interactive --agree-tos --email "$EMAIL"

echo -e "${YELLOW}[5/8] إعداد TURN Server...${NC}"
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

echo -e "${YELLOW}[6/8] إعداد Nginx...${NC}"
cat > /etc/nginx/sites-available/aziz-academy.conf <<NGINXEOF
server {
    listen 80;
    server_name $DOMAIN;
    return 301 https://\$server_name\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $DOMAIN;

    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;

    root /var/www/aziz-academy;
    index index.html;

    # واجهة المستخدم (SPA)
    location / {
        try_files \$uri \$uri/ /index.html;
    }

    # API
    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # WebSocket للبث المباشر
    location /socket.io/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }

    # رفع الملفات
    location /uploads/ {
        alias /var/www/aziz-academy-uploads/;
        expires 30d;
        add_header Cache-Control "public, no-transform";
    }

    client_max_body_size 500M;
}
NGINXEOF

# API subdomain
cat > /etc/nginx/sites-available/api.conf <<APINFX
server {
    listen 443 ssl http2;
    server_name api.$DOMAIN;

    ssl_certificate /etc/letsencrypt/live/api.$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.$DOMAIN/privkey.pem;

    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 86400s;

        # CORS
        add_header Access-Control-Allow-Origin *;
        add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
        add_header Access-Control-Allow-Headers 'DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization';
    }
}
APINFX

ln -sf /etc/nginx/sites-available/aziz-academy.conf /etc/nginx/sites-enabled/
ln -sf /etc/nginx/sites-available/api.conf /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl restart nginx

echo -e "${YELLOW}[7/8] بناء ونشر تطبيق Docker...${NC}"
mkdir -p /var/www/aziz-academy
mkdir -p /var/www/aziz-academy-uploads
mkdir -p /opt/aziz-academy

# إنشاء Dockerfile للخادم الخلفي
cat > /opt/aziz-academy/Dockerfile <<DOCKER
FROM node:18-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm install --production
COPY backend/ ./
COPY frontend/build/ ./frontend/build/
EXPOSE 5000
ENV PORT=5000
ENV NODE_ENV=production
CMD ["node", "src/server.js"]
DOCKER

# إنشاء docker-compose.yml
cat > /opt/aziz-academy/docker-compose.yml <<COMPOSE
version: '3.8'

services:
  app:
    build: .
    ports:
      - "127.0.0.1:5000:5000"
    environment:
      - PORT=5000
      - NODE_ENV=production
      - JWT_SECRET=$(openssl rand -hex 32)
      - TURN_SERVER=turns:$DOMAIN:5349
      - TURN_SECRET=$TURN_SECRET
      - DB_PATH=/data/aziz_academy.db
    volumes:
      - ./data:/data
      - ./uploads:/app/uploads
    restart: always
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
COMPOSE

echo -e "${YELLOW}[8/8] فتح المنافذ في جدار الحماية...${NC}"
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 3478/tcp
ufw allow 3478/udp
ufw allow 5349/tcp
ufw allow 5349/udp
ufw allow 49152:65535/udp
ufw --force enable

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  تم نشر أكاديمية عزيز بنجاح!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "رابط المنصة: https://$DOMAIN"
echo "رابط API: https://api.$DOMAIN"
echo "TURN Server: turns:$DOMAIN:5349"
echo ""
echo "الخطوات التالية:"
echo "1. انسخ ملفات المشروع إلى /opt/aziz-academy/"
echo "2. شغّل: cd /opt/aziz-academy && docker-compose up -d"
echo "3. استخدم Let's Encrypt للتجديد التلقائي"
echo "---"
