#!/bin/bash
# ============================================
# TURN Server Installation Script
# ============================================
# install_turn.sh - يُثبت خادم TURN/STUN
# ============================================

set -e

# الألوان
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  نصب خادم TURN/STUN لأكاديمية عزيز${NC}"
echo -e "${GREEN}============================================${NC}"

# التحقق من صلاحيات الجذر
if [[ $EUID -ne 0 ]]; then
   echo -e "${RED}يرجى تشغيل السكريبت بصلاحيات الجذر (sudo)$NC"
   exit 1
fi

# إدخال معلومات النطاق
read -p "أدخل اسم النطاق (مثال: turn.azizacademy.com): " DOMAIN
read -p "أدخل كلمة سر TURN (مفتاح سري): " TURN_SECRET

if [[ -z "$DOMAIN" || -z "$TURN_SECRET" ]]; then
    echo -e "${RED}يرجى إدخال جميع المعلومات المطلوبة${NC}"
    exit 1
fi

echo -e "${YELLOW}[1/5] تحديث النظام...${NC}"
apt-get update -y && apt-get upgrade -y

echo -e "${YELLOW}[2/5] تثبيت coturn...${NC}"
apt-get install -y coturn

echo -e "${YELLOW}[3/5] إعداد ملف الإعدادات...${NC}"
cat > /etc/turnserver.conf <<EOF
listening-port=3478
tls-listening-port=5349
relay-port-range=49152-65535
server-name=$DOMAIN
realm=$DOMAIN
cert=/etc/letsencrypt/live/$DOMAIN/fullchain.pem
pkey=/etc/letsencrypt/live/$DOMAIN/privkey.pem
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
EOF

echo -e "${YELLOW}[4/5] تفعيل coturn...${NC}"
sed -i 's/#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/g' /etc/default/coturn
systemctl enable coturn
systemctl restart coturn

echo -e "${YELLOW}[5/5] فتح المنافذ في جدار الحماية...${NC}"
ufw allow 3478/tcp
ufw allow 3478/udp
ufw allow 5349/tcp
ufw allow 5349/udp
ufw allow 49152:65535/udp

echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}  تم تثبيت خادم TURN بنجاح!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo "معلومات الخادم:"
echo "  STUN: stun:$DOMAIN:3478"
echo "  TURN: turn:$DOMAIN:3478"
echo "  TURN TLS: turns:$DOMAIN:5349"
echo "  المفتاح السري: $TURN_SECRET"
echo ""
echo "تذكر تحديث ملف /etc/turnserver.conf بعد حصولك على SSL"
echo "---"
