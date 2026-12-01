# Alternatif: image mandiri berisi game (cocok untuk registry / Kubernetes).
# Build dari ROOT repo:
#   docker build -f deploy/docker/Dockerfile -t rukun-islam-iman-game .
#   docker run -d -p 8080:8080 rukun-islam-iman-game
ARG NGINX_VERSION=1.27-alpine
FROM nginx:${NGINX_VERSION}

ARG BUILD_DIR=web
LABEL org.opencontainers.image.title="Petualangan Rukun Islam & Rukun Iman" \
      org.opencontainers.image.description="Game 3D edukasi Rukun Islam dan Rukun Iman (web)" \
      org.opencontainers.image.vendor="SentraOps"

RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/default.conf
COPY deploy/docker/nginx.conf /etc/nginx/conf.d/game.conf
COPY ${BUILD_DIR}/ /usr/share/nginx/html/

RUN chown -R nginx:nginx /usr/share/nginx/html && \
    find /usr/share/nginx/html -type d -exec chmod 555 {} + && \
    find /usr/share/nginx/html -type f -exec chmod 444 {} +

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
