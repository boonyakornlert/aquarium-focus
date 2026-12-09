// ตั้งค่า Firebase ของคุณที่นี่ (ดูขั้นตอนใน README.md)
// ค่าพวกนี้เป็นค่าสาธารณะของเว็บแอป ใส่ไว้ใน GitHub ได้ ความปลอดภัยมาจาก Security Rules และ App Check
//
// ถ้าปล่อย FIREBASE_CONFIG เป็น null แอปยังใช้ได้ แต่ข้อมูลจะเก็บแค่ในเบราว์เซอร์เครื่องนั้น
// และฟีเจอร์ AI กับเยี่ยมชมเพื่อนจะปิดไว้

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyAepKUrYvpmXaji8_wcxbfe6JlOpDUVU2s",
  authDomain: "aquarium-focus.firebaseapp.com",
  projectId: "aquarium-focus",
  storageBucket: "aquarium-focus.firebasestorage.app",
  messagingSenderId: "334172031031",
  appId: "1:334172031031:web:5d4ce333d60c28b7cd97b2",
  measurementId: "G-Z8H6J1JN7S"
};
/* ตัวอย่าง:
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/

// reCAPTCHA Enterprise site key สำหรับ App Check (Firebase บังคับใช้กับ AI Logic)
window.RECAPTCHA_ENTERPRISE_SITE_KEY = "6Ldmg0MuAAAAANRZeidhVy4ryLNRYUY4Xp1WagI1";

// โมเดล Gemini ที่ใช้สรุปชีทและจัดตาราง
window.GEMINI_MODEL = "gemini-3.8-flash";

// เวอร์ชัน Firebase JS SDK ที่โหลดจาก CDN
window.FIREBASE_SDK_VERSION = "13.2.0";
