# Stage 1: Frontend Build (Vite)
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Backend Install (Production Dependencies Only)
FROM node:20-alpine AS backend-builder
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --production
COPY server/ .

# Stage 3: Final Runtime
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Copy frontend build output
COPY --from=frontend-builder /app/dist ./dist

# Copy backend (production deps + source)
COPY --from=backend-builder /app/server ./server

EXPOSE 8080
CMD ["node", "server/src/index.js"]