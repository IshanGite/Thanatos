FROM node:24-slim AS ui
WORKDIR /ui
COPY lab-ui/package*.json ./
RUN npm ci
COPY lab-ui/ ./
RUN npm run build

FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends libpango-1.0-0 libpangoft2-1.0-0 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY packages/ packages/
COPY results/ results/
COPY --from=ui /ui/dist lab-ui/dist
EXPOSE 8008
CMD ["uvicorn", "packages.stack.server:app", "--host", "0.0.0.0", "--port", "8008"]
