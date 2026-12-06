FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY dist/ /srv/stemgame/
RUN test -s /srv/stemgame/index.html && test -d /srv/stemgame/assets \
    && chmod -R a+rX /srv/stemgame \
    && printf 'stemgame-ready\n' > /srv/stemgame/healthz
EXPOSE 80
