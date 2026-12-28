FROM node:20-alpine
LABEL org.opencontainers.image.source="https://github.com/blureshot/photo-print-crop-megapixel-calc" \
      org.opencontainers.image.description="Photo print calculator: crop, effective PPI, largest print size, scan DPI for old prints. Offline CLI." \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json LICENSE ./
COPY bin ./bin
COPY src ./src
USER node
ENTRYPOINT ["node", "/app/bin/photo-calc.js"]
CMD ["--help"]
