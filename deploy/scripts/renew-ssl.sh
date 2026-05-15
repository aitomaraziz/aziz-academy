#!/bin/bash
# ============================================
# SSL Auto-Renewal Cron Script
# ============================================
# يُجدد شهادات SSL تلقائياً كل شهرين
# ============================================

LOG_FILE="/var/log/aziz-ssl-renew.log"

echo "[$(date)] بدء تجديد SSL..." >> "$LOG_FILE"

# تجديد الشهادات
certbot renew --quiet --non-interactive >> "$LOG_FILE" 2>&1

if [ $? -eq 0 ]; then
    echo "[$(date)] تم تجديد الشهادات بنجاح" >> "$LOG_FILE"

    # إعادة تشغيل الخدمات
    systemctl restart coturn
    systemctl restart nginx
    docker restart aziz-academy 2>/dev/null || true

    echo "[$(date)] تم إعادة تشغيل الخدمات" >> "$LOG_FILE"
else
    echo "[$(date)] فشل تجديد الشهادات" >> "$LOG_FILE"
fi

echo "---" >> "$LOG_FILE"

# تثبيت هذا السكريبت في cron:
# 0 3 1 */2 * /root/scripts/renew-ssl.sh
