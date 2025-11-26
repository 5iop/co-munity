# Multi-stage build for Co-munity

# Stage 1: Build stage
FROM node:20-alpine AS builder

# Install build dependencies for native modules (better-sqlite3)
RUN apk add --no-cache python3 make g++ py3-pip

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Stage 2: Production stage
FROM node:20-alpine

# Install runtime dependencies for native modules and tools
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    sqlite \
    vim \
    bash

# Set bash as default shell
SHELL ["/bin/bash", "-c"]
ENV SHELL=/bin/bash

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy built application from builder
COPY --from=builder /app/.output ./.output
COPY --from=builder /app/server ./server
COPY --from=builder /app/config ./config

# Create data directory for SQLite database
RUN mkdir -p /app/data

# Set environment variables
ENV NODE_ENV=production
ENV DB_PATH=/app/data/comunity.db
ENV HOST=0.0.0.0
ENV PORT=3000

# Expose port
EXPOSE 3000

# Default command (can be overridden in docker-compose)
CMD ["node", ".output/server/index.mjs"]
