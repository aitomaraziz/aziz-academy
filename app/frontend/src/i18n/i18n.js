import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  ar: {
    translation: {
      app: { title: 'أكاديمية عزيز الذكية', subtitle: 'منصة التعليم عن بعد' },
      nav: {
        dashboard: 'لوحة التحكم',
        classes: 'الفصول الدراسية',
        classroom: 'الفصل الافتراضي',
        lessons: 'الدروس',
        exams: 'الامتحانات',
        attendance: 'الحضور',
        messages: 'الرسائل',
        assignments: 'الواجبات',
        payments: 'المدفوعات',
        users: 'المستخدمون',
        quran: 'القرآن الكريم',
        settings: 'الإعدادات',
        whiteboard: 'السبورة',
      },
      actions: {
        create: 'إنشاء',
        edit: 'تعديل',
        delete: 'حذف',
        save: 'حفظ',
        cancel: 'إلغاء',
        search: 'بحث',
        filter: 'تصفية',
        upload: 'رفع',
        download: 'تحميل',
        start: 'بدء',
        end: 'إنهاء',
        join: 'انضمام',
        leave: 'مغادرة',
        submit: 'تقديم',
      },
      roles: {
        admin: 'مدير',
        teacher: 'أستاذ',
        student: 'طالب',
        parent: 'ولي أمر',
      },
      status: {
        active: 'نشط',
        inactive: 'غير نشط',
        present: 'حاضر',
        absent: 'غائب',
        late: 'متأخر',
        excused: 'معذور',
        pending: 'قيد الانتظار',
        completed: 'مكتمل',
        failed: 'فشل',
      },
      classroom: {
        mute: 'كتم الصوت',
        unmute: 'تشغيل الصوت',
        camera_on: 'تشغيل الكاميرا',
        camera_off: 'إيقاف الكاميرا',
        share_screen: 'مشاركة الشاشة',
        stop_share: 'إيقاف المشاركة',
        raise_hand: 'رفع اليد',
        lower_hand: 'خفض اليد',
        recording: 'تسجيل',
        whiteboard: 'السبورة',
        chat: 'الدردشة',
        participants: 'المشاركون',
        settings: 'الإعدادات',
      },
      quran: {
        memorization: 'متابعة الحفظ',
        surah: 'السورة',
        juz: 'الجزء',
        evaluation: 'التقييم',
        sanad: 'الإسناد',
        recitation: 'التلاوة',
        progress: 'التقدم',
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'ar',
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
});

export default i18n;
