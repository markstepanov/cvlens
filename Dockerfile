FROM node:24-bookworm-slim
WORKDIR /app
RUN npm install --omit=optional --ignore-scripts --no-audit --no-fund pdfjs-dist@5.4.624 exceljs@4.4.0 && mkdir -p public/pdf && cp node_modules/pdfjs-dist/build/pdf*.mjs public/pdf/
COPY . .
USER node
CMD ["node","server.js"]
