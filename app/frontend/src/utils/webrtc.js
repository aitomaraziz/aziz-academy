// ============================================
// WebRTC Configuration Utility
// ============================================
// يدير إعدادات البث المباشر (TURN/STUN)
// ويحصل على بيانات الاعتماد من الخادم
// ============================================

import axios from 'axios';
import { store } from '../store/store';

// إعدادات STUN/TURN الافتراضية
const DEFAULT_ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 10,
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
  iceTransportPolicy: 'all',
};

/**
 * الحصول على بيانات اعتماد TURN من الخادم
 * تُستخدم للبث المباشر عبر الإنترنت
 */
export async function getIceServers() {
  try {
    const token = store.getState().auth.token;
    if (!token) return DEFAULT_ICE_SERVERS;

    const response = await axios.post(
      'http://localhost:5000/api/webrtc/turn-credentials',
      {},
      {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 5000,
      }
    );

    if (response.data?.iceServers) {
      return {
        iceServers: response.data.iceServers,
        iceCandidatePoolSize: 10,
        bundlePolicy: 'max-bundle',
        rtcpMuxPolicy: 'require',
        iceTransportPolicy: 'all',
      };
    }
  } catch (err) {
    console.warn('Failed to get TURN credentials, using STUN only:', err.message);
  }

  return DEFAULT_ICE_SERVERS;
}

/**
 * إنشاء اتصال WebRTC مع خادم TURN
 */
export async function createPeerConnection() {
  const config = await getIceServers();

  try {
    const pc = new RTCPeerConnection(config);

    // تسجيل أحداث الاتصال
    pc.oniceconnectionstatechange = () => {
      console.log('ICE State:', pc.iceConnectionState);
    };

    pc.onconnectionstatechange = () => {
      console.log('Connection State:', pc.connectionState);
    };

    // تسجيل المرشحين الجدد (للتشخيص)
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('New ICE candidate:', event.candidate.type, event.candidate.protocol);
      }
    };

    return pc;
  } catch (err) {
    console.error('Failed to create RTCPeerConnection:', err);
    // محاولة بدون TURN
    const fallbackPc = new RTCPeerConnection(DEFAULT_ICE_SERVERS);
    return fallbackPc;
  }
}

/**
 * الحصول على وسائط البث (كاميرا + ميكروفون)
 */
export async function getMediaStream(video = true, audio = true) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video, audio });
    return stream;
  } catch (err) {
    console.error('Failed to get media stream:', err);

    if (err.name === 'NotAllowedError') {
      throw new Error('يرجى السماح بالوصول إلى الكاميرا والميكروفون');
    } else if (err.name === 'NotFoundError') {
      throw new Error('لم يتم العثور على كاميرا أو ميكروفون');
    } else {
      throw new Error('فشل الاتصال بالكاميرا والميكروفون');
    }
  }
}

/**
 * مشاركة الشاشة
 */
export async function getDisplayStream() {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        cursor: 'always',
        displaySurface: 'monitor',
      },
      audio: false,
    });
    return stream;
  } catch (err) {
    throw new Error('فشلت مشاركة الشاشة: ' + err.message);
  }
}

/**
 * التحقق من جودة الاتصال
 */
export function checkConnectionQuality(pc) {
  return new Promise((resolve) => {
    if (!pc || pc.connectionState === 'closed') {
      resolve({ quality: 'unknown', rtt: -1 });
      return;
    }

    // جمع إحصائيات الاتصال
    pc.getStats(null).then((stats) => {
      let rtt = -1;
      let quality = 'unknown';

      stats.forEach((report) => {
        if (report.type === 'candidate-pair' && report.state === 'succeeded') {
          rtt = report.currentRoundTripTime * 1000; // تحويل إلى مللي ثانية

          if (rtt < 50) quality = 'excellent';
          else if (rtt < 100) quality = 'good';
          else if (rtt < 200) quality = 'fair';
          else quality = 'poor';
        }
      });

      resolve({ quality, rtt: Math.round(rtt) });
    }).catch(() => {
      resolve({ quality: 'unknown', rtt: -1 });
    });
  });
}

export default { getIceServers, createPeerConnection, getMediaStream, getDisplayStream, checkConnectionQuality };
