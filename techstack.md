# 💻 PhotoTime Technology Stack

สรุปเทคโนโลยีที่ใช้ในโปรเจกต์และหน้าที่ของแต่ละส่วน เพื่อความเข้าใจในการพัฒนาและดูแลระบบต่อ

---

## 🏗️ 1. Backend (เซิร์ฟเวอร์หลัก)
*   **Language:** [Zig (0.15.0)](https://ziglang.org/)
    *   **หน้าที่:** เป็นหัวใจหลักของระบบ จัดการคำขอ HTTP, เชื่อมต่อฐานข้อมูล, และประมวลผลไฟล์ภาพ
    *   **ทำไมถึงใช้:** มีความเร็วสูงมาก (Native Speed), ขนาดไฟล์ Binary เล็ก (Standalone), และไม่ต้องติดตั้ง Runtime (เช่น Node.js) ในเครื่องที่นำไปรัน
*   **Web Framework:** [httpz](https://github.com/vrischmann/httpz)
    *   **หน้าที่:** จัดการ Routing (เส้นทาง) ของ API ต่างๆ และรับส่งข้อมูลระหว่าง Frontend และ Backend

---

## 🖥️ 2. Frontend (ส่วนติดต่อผู้ใช้)
*   **Library:** [React](https://react.dev/)
    *   **หน้าที่:** สร้าง Interface ที่โต้ตอบได้รวดเร็ว (SPA - Single Page Application) ทั้งหน้า Admin และหน้ามือถือ
*   **Build Tool:** [Vite](https://vitejs.dev/)
    *   **หน้าที่:** เป็นตัวรันระบบพัฒนาและตัวรวมไฟล์ (Bundler) ให้มีขนาดเล็กและโหลดไวที่สุด
*   **Language:** JavaScript (JSX)

---

## 🎨 3. UI & Styling (การดีไซน์)
*   **Framework:** [Tailwind CSS](https://tailwindcss.com/)
    *   **หน้าที่:** จัดการเลย์เอาต์และความสวยงามทั้งหมด (รวมถึงระบบ Glassmorphism) ทำให้เขียน CSS ได้รวดเร็วและรองรับ Responsive ได้ดีเยี่ยม
*   **Icons:** [Lucide React](https://lucide.dev/)
    *   **หน้าที่:** ชุดไอคอนแบบ Vector ที่ดูสะอาดและทันสมัย ใช้สื่อความหมายในปุ่มและเมนูต่างๆ
*   **Animation:** [Tailwind Merge & Animate](https://github.com/dcastil/tailwind-merge)
    *   **หน้าที่:** ใช้สร้างแอนิเมชันการเปิด-ปิด Modal และการแสดงผลข้อมูลที่นุ่มนวล

---

## 🗄️ 4. Database & Storage (การเก็บข้อมูล)
*   **Database:** [SQLite](https://www.sqlite.org/)
    *   **หน้าที่:** เก็บข้อมูลพนักงาน, ประวัติการลงเวลา, และการตั้งค่าระบบ ทั้งหมดไว้ในไฟล์เดียว (`phototime.db`)
    *   **ทำไมถึงใช้:** ไม่ต้องติดตั้ง Server ฐานข้อมูลแยก (Serverless DB) ย้ายเครื่องง่ายเพียงแค่ก๊อปปี้ไฟล์
*   **Image Handling:** HTML5 Canvas API
    *   **หน้าที่:** ประมวลผลรูปภาพจากกล้องพนักงาน ย่อขนาด และแปลงเป็นไฟล์ **.webp** ก่อนส่งขึ้นเซิร์ฟเวอร์

---

## 📡 5. Communication (การรับส่งข้อมูล)
*   **Protocol:** [SSE (Server-Sent Events)](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)
    *   **หน้าที่:** ส่งสัญญาณจากเซิร์ฟเวอร์ไปหาหน้าจอ Admin ทันทีที่มีเหตุการณ์เกิดขึ้น (เช่น พนักงานลงเวลา) เพื่อให้หน้าจออัปเดตแบบ Real-time
*   **Format:** JSON (JavaScript Object Notation)
    *   **หน้าที่:** มาตรฐานการรับส่งข้อมูลระหว่าง API

---

## 🛠️ 6. Tools & Deployment (เครื่องมือเสริม)
*   **Runtime:** [Bun](https://bun.sh/)
    *   **หน้าที่:** ใช้จัดการ Package ของ Frontend (แทน npm) และใช้ Build หน้าเว็บให้มีความรวดเร็วสูง
*   **Binary Embedding:** Zig Build System
    *   **หน้าที่:** นำไฟล์ HTML/JS/CSS ที่ Build เสร็จแล้ว ฝังเข้าไปในไฟล์ `.exe` ตัวเดียว ทำให้ไม่ต้องก๊อปปี้โฟลเดอร์เว็บแยกไปใช้งาน
