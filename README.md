# Dự án Vue.js + Node.js

Cấu trúc dự án full-stack gồm:
- `client/`: Frontend Vue 3 + Vite (chạy ở cổng `5173`, proxy `/api` sang backend)
- `server/`: Backend Node.js + Express (chạy ở cổng `3000`)

## Hướng dẫn chạy

Cài đặt toàn bộ gói phụ thuộc (root, server và client):

```bash
npm run install:all
```

Chạy đồng thời cả backend và frontend ở chế độ development:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000/api/health và http://localhost:3000/api/hello

Build frontend cho production:

```bash
npm run build
```
