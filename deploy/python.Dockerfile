FROM node:24-slim AS frontend
WORKDIR /ftsm/desktop
COPY desktop/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY desktop/index.html desktop/tsconfig*.json desktop/vite.config.ts ./
COPY desktop/public public
COPY desktop/src src
COPY web/static/assets/stickers /ftsm/web/static/assets/stickers
RUN npm run build

FROM python:3.13-slim
WORKDIR /ftsm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 ANONYMIZED_TELEMETRY=False
COPY deploy/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY agent agent
COPY config config
COPY model model
COPY prompts prompts
COPY rag rag
COPY services services
COPY utils utils
COPY scripts scripts
COPY web web
COPY web_app.py .
COPY --from=frontend /ftsm/desktop/dist desktop/dist
CMD ["python","-m","uvicorn","web_app:app","--host","0.0.0.0","--port","8104"]
