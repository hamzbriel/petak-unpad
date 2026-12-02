FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/package.json
RUN npm ci --no-audit --no-fund
COPY frontend/ ./frontend/
RUN npm run build --workspace frontend

FROM php:8.3-apache-bookworm AS runtime
ENV APACHE_DOCUMENT_ROOT=/var/www/html/public \
    PORT=8080
RUN apt-get update && apt-get install -y --no-install-recommends \
        libpq-dev libzip-dev libonig-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev \
        unzip supervisor \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" pdo_pgsql mbstring zip gd opcache \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html
COPY backend/ ./
RUN mkdir -p storage/app/private storage/framework/cache/data storage/framework/sessions \
        storage/framework/views storage/logs bootstrap/cache \
    && composer install --no-dev --prefer-dist --no-interaction --no-progress --optimize-autoloader \
    && chown -R www-data:www-data storage bootstrap/cache
COPY --from=frontend /build/frontend/dist/ ./public/
COPY deploy/apache.conf /etc/apache2/sites-available/000-default.conf
COPY deploy/spa.htaccess ./public/.htaccess
COPY deploy/php.ini /usr/local/etc/php/conf.d/petak.ini
COPY deploy/supervisord.conf /etc/supervisor/conf.d/petak.conf
COPY deploy/start.sh /usr/local/bin/petak-start
RUN sed -i 's/\r$//' /usr/local/bin/petak-start \
    && chmod +x /usr/local/bin/petak-start
EXPOSE 8080
CMD ["petak-start"]
