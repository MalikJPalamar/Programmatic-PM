# Stage 1: build
FROM node:20-slim AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --silent
COPY . .
RUN npm run build

# Stage 2: serve with nginx
FROM nginx:1.27-alpine

# Remove default nginx page
RUN rm -rf /usr/share/nginx/html/*

# Copy built app
COPY --from=builder /app/dist /usr/share/nginx/html

# Custom nginx config (injected by docker-compose via volume)
COPY nginx-frontend.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
