# Ticketing Frontend

React + Vite + Tailwind، يتصل بباك اند Django: https://github.com/anasyaghi9/ticketing

## التشغيل
1. شغّل الباك اند: `docker compose up -d --build` (يعمل على :8000)
2. `npm install && npm run dev` ثم افتح http://localhost:5173
   (Vite يمرّر `/api` إلى الباك اند، لأن الباك اند ما فيه CORS)
3. لباك اند آخر: `VITE_API_TARGET=http://host:port npm run dev`

## الإنتاج
`npm run build` ثم قدّم مجلد `dist` من نفس Nginx وحوّل `/api` للباك اند (نفس الدومين = بدون CORS).

## المنظّم (لوحة التحكم)
الباك اند ما فيه endpoint لإحصائيات أو كل الحجوزات، فاللوحة تدير الفعاليات والمقاعد فقط.
لجعل مستخدم منظّماً: من Django admin غيّر `role` إلى `organizer`.
