#!/bin/sh
set -eu

cd /var/www/html
: "${APP_KEY:?Set a stable Laravel APP_KEY in Render environment variables}"
: "${APP_URL:?Set APP_URL to the public HTTPS origin}"

# Render passes PORT; keep Apache bound to that port without shell interpolation in config.
case "${PORT:-8080}" in
    ''|*[!0-9]*) echo 'PORT must be numeric' >&2; exit 1 ;;
esac
sed -i "s/8080/${PORT:-8080}/g" /etc/apache2/sites-available/000-default.conf

php artisan config:cache --no-interaction
if [ "${RUN_MIGRATIONS:-false}" = 'true' ]; then
    php artisan migrate --force --no-interaction
fi
if [ "${SEED_FACILITY_CATALOG:-false}" = 'true' ]; then
    php artisan db:seed --class=FacilityCatalogSeeder --force --no-interaction
fi

# Config/view caches written at startup must remain writable by Apache and the scheduler.
chown -R www-data:www-data storage bootstrap/cache
exec /usr/bin/supervisord -c /etc/supervisor/conf.d/petak.conf
