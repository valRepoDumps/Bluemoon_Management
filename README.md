## 1. Yêu cầu

- Node.js 24 hoặc cao hơn (`node -v`)
- pnpm (`npm install -g pnpm`)
- Docker và Docker Compose
- Git

## 2. Setup

```bash
git clone <https://github.com/valRepoDumps/Bluemoon_Management>
cd <folder>
pnpm install --frozen-lockfile
cp .env.example .env    # điền environment mới nếu chạy production
pnpm db:start           # bật database
pnpm db:seed            # seed database
```

## 3. Chạy local

```bash
pnpm dev
```

## 4. Chạy production

```bash
pnpm build
node --env-file=.env .output/server/index.mjs
```

## 5. Database commands

| Command           | What it does            |
| ----------------- | ----------------------- |
| `pnpm db:start`   | Bật database            |
| `pnpm db:stop`    | Dừng database           |
| `pnpm db:restart` | Tắt và bật lại database |
| `pnpm db:delete`  | **Xóa hết dữ liệu**     |

## 6. Lỗi có thể gặp

| Problem                    | Fix                                           |
| -------------------------- | --------------------------------------------- |
| Port already in use        | Đổi port trong .env                           |
| Cannot connect to database | Kiểm tra `DATABASE_URL` và database đang chạy |
