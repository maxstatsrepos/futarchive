# Librerías necesarias – Buscador de Fútbol

## 0. Qué hay en ESTE proyecto (versión web ejecutable)
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Drizzle ORM · PostgreSQL (`pg`) · `lucide-react`.
Misma pantalla de 3 columnas, mismos filtros y resumen; los datos de demostración se generan en `src/lib/seed.ts`.

## 1. Programas que debes instalar (stack de escritorio pedido)
| Programa | Versión | Para qué |
|---|---|---|
| Python | 3.11+ | backend FastAPI + scripts de ingesta |
| MySQL Community Server | 8.x | base `futbol_db` (utf8mb4, InnoDB) |
| Node.js | 20 LTS | Vite, React, Electron |
| Git | cualquiera | repo + GitHub Actions |

## 2. Python (`pip install -r docs/requirements.txt`)
fastapi · uvicorn · sqlalchemy 2 · pymysql (+cryptography) · pydantic v2 · pydantic-settings · python-dotenv ·
httpx · tenacity · pandas (opcional) · pillow (logos).

## 3. Node – raíz (Electron)
`npm i -D electron electron-builder concurrently wait-on cross-env`

## 4. Node – frontend/ (React + Vite)
`npm i react react-dom lucide-react recharts`
`npm i -D vite @vitejs/plugin-react tailwindcss @tailwindcss/vite`

## 5. Claves/APIs gratuitas (solo se usan en scripts/ingesta_*.py)
- API-Football (RapidAPI / api-sports.io): plan free ~100 req/día → `API_FOOTBALL_KEY`
- Football-Data.org: free 10 req/min → `FOOTBALL_DATA_TOKEN`
- Logos: Wikimedia Commons (respetar licencia y atribución)

## 6. Persistencia local
`data/raw/*.json` (JSON crudo) · `data/logos/*.png` · MySQL `futbol_db`.
Backup: `mysqldump futbol_db > backup.sql` + copiar `data/raw` y `data/logos`.
