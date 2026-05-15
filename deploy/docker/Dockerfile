FROM node:18-alpine

# تثبيت أدوات إضافية
RUN apk add --no-cache wget curl

WORKDIR /app

# نسخ ملفات الاعتماديات
COPY backend/package*.json ./
RUN npm install --production --no-optional

# نسخ باقي الملفات
COPY backend/ ./
COPY frontend/build/ ./frontend/build/

# إنشاء المجلدات اللازمة
RUN mkdir -p /data /uploads

# متغيرات البيئة
ENV PORT=5000
ENV NODE_ENV=production
ENV DB_PATH=/data/aziz_academy.db
ENV UPLOAD_DIR=/uploads

# فتح المنفذ
EXPOSE 5000

# التحقق من صحة الخادم
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5000/api/auth/me || exit 1

# تشغيل التطبيق
CMD ["node", "src/server.js"]
